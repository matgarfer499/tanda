/**
 * The cook's own photos of the dishes. They need the token, so they are fetched (an `<img src>`
 * could only carry it in the URL) and kept in the Cache API to show without a connection.
 */
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, read } from "./api.ts";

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
