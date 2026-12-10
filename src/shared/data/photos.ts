/**
 * The pictures of the dishes: the cook's own photos and the ones the publisher uploads. Both
 * need the token, so they are fetched (an `<img src>` could only carry it in the URL) and kept
 * in the Cache API to show without a connection.
 */
import { type QueryClient, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Week } from "../../contract/week.ts";
import { api, read } from "./api.ts";
import { localDate, pickWeeks } from "./week.ts";

const CACHE = "tanda-photos";
/** Long side in px. About 200 KB as JPEG, under the API's 500 KB. */
const MAX_SIDE = 1280;

const photosQuery = queryOptions({
	queryKey: ["photos"],
	queryFn: () => read<{ photos: { recipe: string; at: string }[] }>("/photos"),
});

async function load(recipe: string, at: string): Promise<Blob> {
	// `at` changes with every upload, so a new photo never shows the old copy.
	const path = `/api/photos/${encodeURIComponent(recipe)}`;
	const key = `${path}?at=${encodeURIComponent(at)}`;
	const cache = await caches.open(CACHE);
	const kept = await cache.match(key);
	if (kept) return kept.blob();
	const response = await api(`/photos/${encodeURIComponent(recipe)}`);
	// The photo this one replaces goes, or every upload would stay on the phone for good.
	for (const old of await cache.keys()) {
		if (new URL(old.url).pathname === path) await cache.delete(old);
	}
	await cache.put(key, response.clone());
	return response.blob();
}

/** An object URL of the cook's photo of the dish, or null when there is none (yet). */
export function usePhoto(recipe: string): string | null {
	const { data } = useQuery(photosQuery);
	const at = data?.photos.find((photo) => photo.recipe === recipe)?.at;
	const [url, setUrl] = useState<string | null>(null);
	useEffect(() => {
		if (!at) return setUrl(null);
		let made: string | undefined;
		let gone = false;
		load(recipe, at).then(
			(blob) => {
				if (gone) return;
				made = URL.createObjectURL(blob);
				setUrl(made);
			},
			() => setUrl(null),
		);
		return () => {
			gone = true;
			if (made) URL.revokeObjectURL(made);
		};
	}, [recipe, at]);
	return url;
}

type Uploaded = { recipe: string; at: string; preview?: string };
export const imagesQuery = queryOptions({
	queryKey: ["images"],
	queryFn: () => read<{ images: Uploaded[] }>("/images"),
});

const IMAGES = "tanda-images";
const imagePath = (recipe: string) => `/api/images/${encodeURIComponent(recipe)}`;
/** The URL of one upload: `at` is in it, so a new upload never meets the old copy. */
export const imageKey = (recipe: string, at: string) =>
	`${imagePath(recipe)}?at=${encodeURIComponent(at)}`;

/** One request per picture, whoever asks (a row, the prefetch). */
const fetching = new Map<string, Promise<Blob>>();

function imageBlob(recipe: string, at: string): Promise<Blob> {
	const key = imageKey(recipe, at);
	const running = fetching.get(key);
	if (running) return running;
	const job = (async () => {
		const cache = await caches.open(IMAGES);
		const kept = await cache.match(key);
		if (kept) return kept.blob();
		const response = await api(
			`/images/${encodeURIComponent(recipe)}?at=${encodeURIComponent(at)}`,
		);
		// The picture this one replaces goes, or every upload would stay on the phone for good.
		for (const old of await cache.keys()) {
			if (new URL(old.url).pathname === imagePath(recipe)) await cache.delete(old);
		}
		await cache.put(key, response.clone());
		return response.blob();
	})();
	fetching.set(key, job);
	// A refusal is not remembered: the next ask goes to the network again.
	const forget = () => void fetching.delete(key);
	job.then(forget, forget);
	return job;
}

/** Object URLs by upload, shared by every row that shows the picture. */
const urls = new Map<string, string>();
/** Uploads already on screen once: they appear at once afterwards, with no cross-fade. */
export const shown = new Set<string>();

async function imageUrl(recipe: string, at: string): Promise<string> {
	const key = imageKey(recipe, at);
	const known = urls.get(key);
	if (known) return known;
	const made = URL.createObjectURL(await imageBlob(recipe, at));
	// Two rows asked at once: the first URL stays, so both show the same object.
	const winner = urls.get(key);
	if (winner) {
		URL.revokeObjectURL(made);
		return winner;
	}
	urls.set(key, made);
	for (const [old, url] of urls) {
		if (old !== key && old.startsWith(`${imagePath(recipe)}?`)) {
			urls.delete(old);
			shown.delete(old);
			// Late: a row may still be drawing it until it switches to the new one.
			setTimeout(() => URL.revokeObjectURL(url), 5000);
		}
	}
	return made;
}

export type UploadedImage = {
	/** The tiny blurred stand-in from the list, there from the first paint. */
	preview: string | null;
	/** The object URL of the whole picture, once it has arrived. */
	src: string | null;
	/** The picture could not be fetched (offline and never kept): show something else. */
	failed: boolean;
	/** Identifies this upload. */
	key: string;
};

/**
 * The picture the publisher uploaded for the dish, or null when it uploaded none. It is not
 * fetched while the cook's own photo (`own`, an object URL) is there to win over it.
 */
export function useUploadedImage(recipe: string, own: string | null): UploadedImage | null {
	const client = useQueryClient();
	const { data } = useQuery(imagesQuery);
	const entry = data?.images.find((image) => image.recipe === recipe);
	const at = entry?.at;
	const key = at ? imageKey(recipe, at) : null;
	const [state, setState] = useState<{ key: string; src: string | null } | null>(null);
	useEffect(() => startPrefetch(client), [client]);
	useEffect(() => {
		if (!key || !at || own) return;
		let gone = false;
		imageUrl(recipe, at).then(
			(src) => !gone && setState({ key, src }),
			() => !gone && setState({ key, src: null }),
		);
		return () => {
			gone = true;
		};
	}, [recipe, at, key, own]);
	if (!entry || !key) return null;
	const mine = state?.key === key ? state : null;
	return {
		preview: entry.preview ?? null,
		src: urls.get(key) ?? mine?.src ?? null,
		failed: mine !== null && mine.src === null,
		key,
	};
}

/** The dishes of the days, in the order their pictures are wanted: today's first. */
function recipesInOrder(weeks: Week[], today: string): string[] {
	const days = weeks.flatMap((week) => week.days).sort((a, b) => a.date.localeCompare(b.date));
	// Today and what follows, then what has passed: the cook looks ahead more than back.
	const ordered = [...days.filter((d) => d.date >= today), ...days.filter((d) => d.date < today)];
	return [
		...new Set(ordered.flatMap((d) => d.meals.flatMap((m) => m.dishes.map((x) => x.recipe)))),
	];
}

/**
 * Which uploaded pictures to fetch ahead, in order, and which kept ones stay. Pictures of
 * recipes outside `weeks` (the current and the next) and replaced uploads are not wanted; a
 * recipe with an own photo does not need the publisher's picture fetched.
 */
export function imagePlan(input: {
	weeks: Week[];
	today: string;
	uploads: { recipe: string; at: string }[];
	own: string[];
}): { fetch: { recipe: string; at: string }[]; keep: Set<string> } {
	const upload = new Map(input.uploads.map((u) => [u.recipe, u]));
	const own = new Set(input.own);
	const wanted = recipesInOrder(input.weeks, input.today).flatMap((recipe) => {
		const found = upload.get(recipe);
		return found ? [{ recipe, at: found.at }] : [];
	});
	return {
		fetch: wanted.filter((u) => !own.has(u.recipe)),
		keep: new Set(wanted.map((u) => imageKey(u.recipe, u.at))),
	};
}

const AT_A_TIME = 3;
let started = false;
let running: AbortController | undefined;
let last = "";

/** Fetches the week's pictures in the background, a few at a time, unless data saving is on. */
async function prefetch(client: QueryClient): Promise<void> {
	const uploads = client.getQueryData(imagesQuery.queryKey)?.images;
	// The keys week.ts reads under; nothing is planned until what they hold is known.
	const list = client.getQueryData<{ weeks: { week_id: string }[] }>(["weeks"]);
	if (!uploads || !list) return;
	const today = localDate();
	const { current, next } = pickWeeks(
		list.weeks.map((week) => week.week_id),
		today,
	);
	const ids = [current, next].filter((id) => id !== undefined);
	const weeks = ids.flatMap((id) => client.getQueryData<Week>(["week", id]) ?? []);
	if (!ids.length || weeks.length < ids.length) return;
	const own = client.getQueryData<{ photos: { recipe: string }[] }>(photosQuery.queryKey);
	const plan = imagePlan({
		weeks,
		today,
		uploads,
		own: own?.photos.map((photo) => photo.recipe) ?? [],
	});
	const signature = JSON.stringify([plan.fetch, [...plan.keep]]);
	if (signature === last) return;
	last = signature;
	running?.abort();
	const stop = new AbortController();
	running = stop;

	const cache = await caches.open(IMAGES);
	for (const old of await cache.keys()) {
		const { pathname, search } = new URL(old.url);
		if (!plan.keep.has(pathname + search)) await cache.delete(old);
	}
	const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
	if (connection?.saveData) return;
	const queue = [...plan.fetch];
	const worker = async () => {
		for (let job = queue.shift(); job && !stop.signal.aborted; job = queue.shift()) {
			// A picture that fails is asked for again when its row shows it.
			await imageBlob(job.recipe, job.at).catch(() => undefined);
		}
	};
	await Promise.all(Array.from({ length: AT_A_TIME }, worker));
}

/** Plans the prefetch once the first picture is drawn, and again whenever a query changes. */
function startPrefetch(client: QueryClient): void {
	if (started) return;
	started = true;
	const plan = () => void prefetch(client).catch(() => undefined);
	plan();
	client.getQueryCache().subscribe(plan);
}

/** Scales the picture down on the phone: the free plan has nothing to do it on the server. */
export async function resize(file: Blob, maxSide = MAX_SIDE, quality = 0.82): Promise<Blob> {
	const image = await createImageBitmap(file);
	const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(image.width * scale);
	canvas.height = Math.round(image.height * scale);
	canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
	image.close();
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error("no JPEG"))),
			"image/jpeg",
			quality,
		),
	);
}

/**
 * Returns `upload(recipe, file)`. It rejects without a connection: a photo is not queued.
 * shortcut: photos need to be online, the offline queue holds JSON writes only; queue blobs in
 * IndexedDB if the cook photographs dishes where there is no signal.
 */
export function useUploadPhoto() {
	const client = useQueryClient();
	return async (recipe: string, file: Blob): Promise<void> => {
		await api(`/photos/${encodeURIComponent(recipe)}`, { method: "PUT", body: await resize(file) });
		await client.invalidateQueries({ queryKey: photosQuery.queryKey });
	};
}
