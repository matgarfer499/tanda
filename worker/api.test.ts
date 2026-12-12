/** The API in workerd with a local D1, through Wrangler's test harness. */
import { mkdirSync, mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestHarness, experimental_readRawConfig } from "wrangler";
import { sampleWeek } from "../src/contract/fixtures/sample-week.ts";
import { ReceiptScans } from "../src/contract/receipt.ts";
import { Week } from "../src/contract/week.ts";
import { describeInput, mainIngredients, picturePrompt } from "./picture-prompt.ts";
import { fromBase64Url, toBase64Url } from "./webpush.ts";

const TOKEN = "test-token";

/** A push service of our own: it keeps what the Worker posts and answers what the test says. */
const pushed: { path: string; headers: Record<string, unknown>; body: Buffer }[] = [];
let pushAnswer = 201;
const pushService = createServer((request, response) => {
	const chunks: Buffer[] = [];
	request.on("data", (chunk: Buffer) => chunks.push(chunk));
	request.on("end", () => {
		pushed.push({ path: request.url ?? "", headers: request.headers, body: Buffer.concat(chunks) });
		response.writeHead(pushAnswer).end();
	});
});
await new Promise<void>((resolve) => pushService.listen(0, "127.0.0.1", resolve));
const PUSH_HOST = `127.0.0.1:${(pushService.address() as AddressInfo).port}`;
/** A VAPID pair made for this run and thrown away with it. */
const vapidPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
	"sign",
	"verify",
]);

// The Worker as configured, minus the AI binding: a harness with one would open a session with
// Workers AI, which CI has no credentials for. The tests read receipts with the stand-in.
const { rawConfig } = experimental_readRawConfig({ config: "./wrangler.jsonc" });
const { ai: _ai, secrets: _secrets, env: _env, ...config } = rawConfig;
// The harness loads `.dev.vars` from its root, and a developer's real API_TOKEN there would beat
// the test token. An empty root keeps it out, so the config's paths are made absolute.
const server = createTestHarness({
	root: mkdtempSync(join(tmpdir(), "tanda-api-test-")),
	workers: [
		{
			config: {
				...config,
				main: resolve(config.main ?? ""),
				assets: config.assets && {
					...config.assets,
					directory: resolve(config.assets.directory ?? "dist"),
				},
				d1_databases:
					config.d1_databases?.map((db) => ({
						...db,
						migrations_dir: resolve(db.migrations_dir ?? "migrations"),
					})) ?? [],
				vars: {
					RECEIPT_READER: "sample",
					PUSH_TEST_HOST: PUSH_HOST,
					VAPID_PUBLIC_KEY: toBase64Url(await crypto.subtle.exportKey("raw", vapidPair.publicKey)),
					// Secrets when deployed; a secret is a text binding like any var.
					API_TOKEN: TOKEN,
					VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey("jwk", vapidPair.privateKey)).d ?? "",
				},
			},
		},
	],
});

type Init = Omit<NonNullable<Parameters<typeof server.fetch>[1]>, "headers"> & {
	headers?: Record<string, string>;
};
const api = (path: string, init: Init = {}, token: string | null = TOKEN) =>
	server.fetch(path, {
		...init,
		headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
	});
const send = (method: string, path: string, body: unknown) =>
	api(path, { method, body: JSON.stringify(body) });
const publish = (week: unknown = sampleWeek) => send("PUT", "/api/weeks/2026-01-05", week);
const writeBacks = async () => (await api("/api/weeks/2026-01-05/write-backs")).json();

const WEEK = "2026-01-05";
const tick = (checked: boolean, at: string) => ({
	week_id: WEEK,
	item: "super-cebolla",
	checked,
	at,
});

beforeAll(async () => {
	// wrangler.jsonc serves dist/, which the build writes only after the tests have run.
	mkdirSync("dist", { recursive: true });
	await server.listen();
});
beforeEach(async () => {
	await server.getWorker().applyD1Migrations("DB");
	pushed.length = 0;
	pushAnswer = 201;
});
afterEach(async () => {
	await server.reset();
});
afterAll(async () => {
	await server.close();
	pushService.close();
});

describe("the bearer token", () => {
	it.each([
		["GET", "/api/weeks"],
		["GET", "/api/weeks/2026-01-05"],
		["PUT", "/api/weeks/2026-01-05"],
		["DELETE", "/api/weeks/2026-01-05"],
		["GET", "/api/weeks/2026-01-05/write-backs"],
		["POST", "/api/writes"],
		["GET", "/api/pantry"],
		["GET", "/api/photos"],
		["PUT", "/api/photos/pollo-al-limon"],
		["GET", "/api/photos/pollo-al-limon"],
		["DELETE", "/api/photos/pollo-al-limon"],
		["POST", "/api/receipts?chain=Lidl"],
		["GET", "/api/receipts"],
		["GET", "/api/catalogues"],
		["PUT", "/api/catalogues/Lidl"],
		["POST", "/api/images/lentejas/generate"],
		["GET", "/api/receipt-aliases"],
		["POST", "/api/receipt-aliases"],
		["DELETE", "/api/receipt-aliases"],
		["GET", "/api/images"],
		["PUT", "/api/images/pollo-al-limon"],
		["GET", "/api/images/pollo-al-limon"],
		["DELETE", "/api/images/pollo-al-limon"],
		["GET", "/api/push"],
		["PUT", "/api/push/subscription"],
		["DELETE", "/api/push/subscription"],
		["PUT", "/api/push/timers"],
		["DELETE", "/api/push/timers"],
		["GET", "/api/nothing"],
		["GET", "/api/weeks/2026-01-05/write-backs/more"],
	])("%s %s answers 401 without it and with a wrong one", async (method, path) => {
		expect((await api(path, { method }, null)).status).toBe(401);
		expect((await api(path, { method }, "test-tokem")).status).toBe(401);
		expect((await api(path, { method }, `${TOKEN}x`)).status).toBe(401);
	});
});

describe("weeks", () => {
	it("publishes a week and reads it back with the contract's defaults filled", async () => {
		expect((await publish()).status).toBe(200);
		const week = (await (await api("/api/weeks/2026-01-05")).json()) as typeof sampleWeek;
		expect(week.days[1]?.notes).toEqual([]);
		expect(await (await api("/api/weeks")).json()).toEqual({
			weeks: [{ week_id: WEEK, generated_at: "2026-01-03T18:00:00.000Z" }],
		});
	});

	it("refuses a week the contract refuses, and says why", async () => {
		const response = await publish({ ...sampleWeek, week_id: "2026-01-04" });
		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({
			issues: [': week_id must be the first day, "2026-01-05"'],
		});
		expect((await api("/api/weeks/2026-01-05", { method: "PUT", body: "{" })).status).toBe(400);
		expect((await api("/api/weeks/2026-01-05")).status).toBe(404);
	});

	it("refuses a week published under another week's URL", async () => {
		expect((await send("PUT", "/api/weeks/2026-01-12", sampleWeek)).status).toBe(400);
	});

	it("keeps the write-backs when the week is published again", async () => {
		await publish();
		await send("POST", "/api/writes", { ticks: [tick(true, "2026-01-05T10:00:00Z")] });
		await publish({ ...sampleWeek, generated_at: "2026-01-06T08:00:00Z" });
		expect(await writeBacks()).toMatchObject({ ticks: [{ item: "super-cebolla", checked: true }] });
	});

	it("withdraws a week with what was written about it, and leaves the pantry", async () => {
		await publish();
		await send("POST", "/api/writes", { ticks: [tick(true, "2026-01-05T10:00:00Z")] });
		expect((await api(`/api/weeks/${sampleWeek.week_id}`, { method: "DELETE" })).status).toBe(204);
		expect((await api(`/api/weeks/${sampleWeek.week_id}`)).status).toBe(404);
		expect(await writeBacks()).toMatchObject({ ticks: [] });
	});
});

describe("writes", () => {
	it("stores every kind of write and gives them back by week", async () => {
		const at = "2026-01-05T14:00:00+01:00";
		const batch = {
			ticks: [{ ...tick(true, at), bought: true }],
			cooked: [
				{
					week_id: WEEK,
					meal: "2026-01-05-cena",
					recipe: "tortilla-de-calabacin",
					cooked: true,
					at,
				},
			],
			ratings: [
				{
					week_id: WEEK,
					recipe: "pollo-al-limon",
					stars: 5,
					note: "Más limón",
					date: WEEK,
					at,
				},
			],
			swaps: [
				{ week_id: WEEK, meal: "2026-01-05-cena", shows: "2026-01-06-cena", at },
				{ week_id: WEEK, meal: "2026-01-06-cena", shows: "2026-01-05-cena", at },
			],
		};
		expect((await send("POST", "/api/writes", batch)).status).toBe(204);
		const utc = "2026-01-05T13:00:00.000Z";
		expect(await writeBacks()).toEqual({
			week_id: WEEK,
			ticks: [{ ...batch.ticks[0], at: utc }],
			cooked: [{ ...batch.cooked[0], at: utc }],
			ratings: [{ ...batch.ratings[0], at: utc }],
			swaps: batch.swaps.map((swap) => ({ ...swap, at: utc })),
		});
		expect(await (await api("/api/weeks/2026-01-12/write-backs")).json()).toMatchObject({
			ticks: [],
		});
	});

	it("keeps the latest write, whatever order they arrive in", async () => {
		const late = tick(false, "2026-01-05T12:00:00Z");
		await send("POST", "/api/writes", { ticks: [late] });
		// A phone that was offline flushes an older tick afterwards, twice.
		const early = { ticks: [tick(true, "2026-01-05T11:00:00Z")] };
		await send("POST", "/api/writes", early);
		await send("POST", "/api/writes", early);
		expect(await writeBacks()).toMatchObject({ ticks: [{ checked: false }] });
		// 13:30 at +02:00 is 11:30 UTC: still older, though its text sorts later.
		await send("POST", "/api/writes", { ticks: [tick(true, "2026-01-05T13:30:00+02:00")] });
		expect(await writeBacks()).toMatchObject({ ticks: [{ checked: false }] });
		await send("POST", "/api/writes", { ticks: [tick(true, "2026-01-05T12:00:01Z")] });
		expect(await writeBacks()).toMatchObject({ ticks: [{ checked: true }] });
	});

	it("does not let a phone with its clock ahead own a line", async () => {
		await send("POST", "/api/writes", { ticks: [tick(true, "2099-01-01T00:00:00Z")] });
		await new Promise((resolve) => setTimeout(resolve, 5));
		await send("POST", "/api/writes", { ticks: [tick(false, new Date().toISOString())] });
		expect(await writeBacks()).toMatchObject({ ticks: [{ checked: false }] });
	});

	it("takes more writes than one statement holds", async () => {
		const ticks = Array.from({ length: 45 }, (_, n) => ({
			...tick(true, "2026-01-05T10:00:00Z"),
			item: `linea-${n}`,
		}));
		expect((await send("POST", "/api/writes", { ticks })).status).toBe(204);
		expect(((await writeBacks()) as { ticks: unknown[] }).ticks).toHaveLength(45);
	});

	it("refuses a write that is not in the contract", async () => {
		const response = await send("POST", "/api/writes", { ticks: [{ item: "x" }] });
		expect(response.status).toBe(400);
		expect((await send("POST", "/api/writes", { deletes: [] })).status).toBe(400);
	});

	it("refuses a rating that is not one to five whole stars", async () => {
		const rating = {
			week_id: WEEK,
			recipe: "pollo-al-limon",
			date: WEEK,
			at: "2026-01-05T14:00:00Z",
		};
		for (const bad of [{ stars: 0 }, { stars: 6 }, { stars: 2.5 }, { rating: "loved" }]) {
			const response = await send("POST", "/api/writes", { ratings: [{ ...rating, ...bad }] });
			expect(response.status).toBe(400);
		}
		expect((await send("POST", "/api/writes", { ratings: [{ ...rating, stars: 4 }] })).status).toBe(
			204,
		);
	});
});

describe("pantry", () => {
	const rice = (value: number, at: string) => ({
		food_id: "arroz-blanco",
		name: "Arroz blanco",
		section: "Despensa",
		amount: { value, unit: "g" },
		at,
	});

	it("holds one amount per food and unit, the latest written", async () => {
		await send("POST", "/api/writes", {
			pantry: [
				rice(1000, "2026-01-05T10:00:00Z"),
				{ ...rice(2, "2026-01-05T10:00:00Z"), amount: { value: 2, unit: "unit" } },
			],
		});
		await send("POST", "/api/writes", { pantry: [rice(720, "2026-01-06T10:00:00Z")] });
		await send("POST", "/api/writes", { pantry: [rice(1000, "2026-01-05T10:00:00Z")] });
		const pantry = (await (await api("/api/pantry")).json()) as { items: { amount: unknown }[] };
		expect(pantry.items.map((item) => item.amount)).toEqual([
			{ value: 720, unit: "g" },
			{ value: 2, unit: "unit" },
		]);
	});
});

describe("photos", () => {
	it("draws a stored recipe without a title, and again on request", async () => {
		expect((await send("POST", "/api/images/lentejas-con-verduras/generate", {})).status).toBe(400);
		await publish();
		for (const attempt of [1, 2]) {
			const made = await send("POST", "/api/images/lentejas-con-verduras/generate", {});
			expect(made.status, `attempt ${attempt}`).toBe(200);
		}
		const { images } = (await (await api("/api/images")).json()) as { images: object[] };
		expect(images).toHaveLength(1);
	});

	it("builds the picture prompt from the recipe: its main ingredients, not the title alone", () => {
		const lentils = Week.parse(sampleWeek).recipes["lentejas-con-verduras"];
		if (!lentils) throw new Error("fixture lost its lentils");
		const foods = mainIngredients(lentils);
		expect(foods.length).toBeGreaterThan(1);
		expect(foods.length).toBeLessThanOrEqual(5);
		// What the text model reads, and the prompt flux gets when that model gives nothing.
		const input = describeInput(lentils.title, lentils);
		const fallback = picturePrompt(lentils.title, foods, null);
		for (const food of foods) {
			expect(input).toContain(food);
			expect(fallback).toContain(food);
		}
		expect(picturePrompt(lentils.title, foods, "Lentil stew in a bowl")).toContain(
			"Lentil stew in a bowl",
		);
		expect(picturePrompt("Sopa", [], null)).toContain("Sopa");
	});

	const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
	const put = (bytes: Uint8Array<ArrayBuffer>) =>
		api("/api/photos/pollo-al-limon", { method: "PUT", body: bytes });

	it("stores a JPEG per recipe, serves it and deletes it", async () => {
		expect((await put(jpeg)).status).toBe(200);
		const response = await api("/api/photos/pollo-al-limon");
		expect(response.headers.get("content-type")).toBe("image/jpeg");
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(jpeg);
		expect(await (await api("/api/photos")).json()).toMatchObject({
			photos: [{ recipe: "pollo-al-limon" }],
		});
		expect((await api("/api/photos/pollo-al-limon", { method: "DELETE" })).status).toBe(204);
		expect((await api("/api/photos/pollo-al-limon")).status).toBe(404);
	});

	it("refuses what is not a JPEG, whatever its header says, and what is too large", async () => {
		const html = new TextEncoder().encode("<script>alert(1)</script>");
		const lying = await api("/api/photos/pollo-al-limon", {
			method: "PUT",
			body: html,
			headers: { "content-type": "image/jpeg" },
		});
		expect(lying.status).toBe(415);
		const huge = new Uint8Array(500_001);
		huge.set(jpeg);
		expect((await put(huge)).status).toBe(413);
		expect((await api("/api/photos/Not_An_Id", { method: "PUT", body: jpeg })).status).toBe(404);
	});
});

describe("receipts", () => {
	const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
	const scan = (bytes: Uint8Array<ArrayBuffer>, chain = "Mercadona") =>
		api(`/api/receipts?chain=${chain}`, { method: "POST", body: bytes });
	const scans = async () => ReceiptScans.parse(await (await api("/api/receipts")).json()).scans;
	/** The scan once the background reader is through with it. */
	const finished = async (id: string) => {
		for (let i = 0; i < 100; i++) {
			const found = (await scans()).find((one) => one.id === id);
			if (found && found.status !== "reading") return found;
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
		throw new Error("the scan was never read");
	};
	/** Made up, in the style of the rows the publisher uploads: no real range. */
	const catalogue = {
		chain: "Mercadona",
		generated_at: "2026-01-04T10:00:00Z",
		products: [
			{ key: "off:1", name: "Huevos camperos L docena", pack_size: 12, pack_unit: "g" },
			{ key: "off:2", name: "Yogur natural pack 6", pack_size: 750, pack_unit: "g" },
		],
	};

	it("takes the photo at once and reads it in the background, packs from the chain's range", async () => {
		expect((await send("PUT", "/api/catalogues/mercadona", catalogue)).status).toBe(200);
		const response = await scan(jpeg);
		expect(response.status).toBe(202);
		const { id } = (await response.json()) as { id: string };
		const done = await finished(id);
		expect(done).toMatchObject({ id, chain: "Mercadona", status: "done", reason: null });
		const receipt = done.receipt;
		// The chain he picked, whatever the header says ("MERCADONA, S.A.").
		expect(receipt?.chain).toBe("Mercadona");
		expect(receipt?.date).toBe("2026-01-07");
		expect(receipt?.lines[1]).toEqual({
			raw: "LENTEJA PARD",
			name: "Lenteja pardina",
			quantity: 2,
			amount: { value: 500, unit: "g" },
			food: true,
		});
		// No amount on the ticket: one pack of the range's product.
		expect(receipt?.lines.find((line) => line.raw === "YOGUR NATURAL X6")?.amount).toEqual({
			value: 750,
			unit: "g",
		});
		expect(receipt?.lines.filter((line) => !line.food).map((line) => line.raw)).toEqual([
			"LAVAVAJILLAS LIMON",
			"BOLSA PLASTICO",
		]);
	});

	it("tells the phone by push when a ticket is read", async () => {
		const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
			"deriveBits",
		]);
		const p256dh = toBase64Url(await crypto.subtle.exportKey("raw", pair.publicKey));
		const auth = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
		await send("PUT", "/api/push/subscription", {
			endpoint: `http://${PUSH_HOST}/sub/scan`,
			keys: { p256dh, auth },
		});
		const { id } = (await (await scan(jpeg, "Lidl")).json()) as { id: string };
		await finished(id);
		for (let i = 0; i < 40 && !pushed.length; i++) await new Promise((r) => setTimeout(r, 50));
		expect(pushed.map((one) => one.path)).toEqual(["/sub/scan"]);
	});

	it("forgets a scan when asked, and keeps nothing of the photo anywhere else", async () => {
		const { id } = (await (await scan(jpeg)).json()) as { id: string };
		await finished(id);
		expect((await api(`/api/receipts/${id}`, { method: "DELETE" })).status).toBe(204);
		expect((await api(`/api/receipts/${id}`, { method: "DELETE" })).status).toBe(204);
		expect(await scans()).toEqual([]);
		expect(await (await api("/api/photos")).json()).toEqual({ photos: [] });
		expect(await (await api("/api/pantry")).json()).toEqual({ items: [] });
	});

	it("refuses what is not a JPEG, too large, a chain it has no range for, other methods and paths", async () => {
		const html = new TextEncoder().encode("<script>alert(1)</script>");
		const lying = await api("/api/receipts?chain=Lidl", {
			method: "POST",
			body: html,
			headers: { "content-type": "image/jpeg" },
		});
		expect(lying.status).toBe(415);
		const huge = new Uint8Array(1_000_001);
		huge.set(jpeg);
		expect((await scan(huge)).status).toBe(413);
		expect((await scan(jpeg, "Carrefour")).status).toBe(400);
		expect((await api("/api/receipts", { method: "POST", body: jpeg })).status).toBe(400);
		expect((await api("/api/receipts", { method: "PUT", body: jpeg })).status).toBe(405);
		expect((await api("/api/receipts/1", { method: "DELETE" })).status).toBe(404);
		expect((await api(`/api/receipts/${crypto.randomUUID()}`)).status).toBe(405);
		expect((await api(`/api/receipts/${crypto.randomUUID()}/x`)).status).toBe(404);
	});

	it("keeps ten tickets at most", async () => {
		for (let i = 0; i < 10; i++) expect((await scan(jpeg)).status).toBe(202);
		expect((await scan(jpeg)).status).toBe(429);
	});
});

describe("catalogues", () => {
	const range = (chain = "Lidl", extra: object = {}) => ({
		chain,
		generated_at: "2026-01-04T10:00:00Z",
		products: [
			{ key: "off:9", name: "Garbanzos cocidos", pack_size: 400, pack_unit: "g", ...extra },
		],
	});

	it("keeps each chain's range and says how big and how fresh it is", async () => {
		expect(await (await api("/api/catalogues")).json()).toEqual({ catalogues: [] });
		const put = await send("PUT", "/api/catalogues/Lidl", range());
		expect(await put.json()).toEqual({
			chain: "Lidl",
			generated_at: "2026-01-04T10:00:00.000Z",
			products: 1,
		});
		expect(await (await api("/api/catalogues")).json()).toEqual({
			catalogues: [{ chain: "Lidl", generated_at: "2026-01-04T10:00:00.000Z", products: 1 }],
		});
	});

	it("refuses a price, another chain than the URL's, an unknown chain, other methods", async () => {
		expect((await send("PUT", "/api/catalogues/Lidl", range("Lidl", { price: 1.2 }))).status).toBe(
			400,
		);
		expect((await send("PUT", "/api/catalogues/Lidl", range("Mercadona"))).status).toBe(400);
		expect((await send("PUT", "/api/catalogues/Dia", range())).status).toBe(404);
		expect((await api("/api/catalogues/Lidl")).status).toBe(405);
		expect((await api("/api/catalogues", { method: "POST" })).status).toBe(405);
	});
});

describe("receipt aliases", () => {
	const alias = (name: string | null, at: string, chain = "Mercadona") => ({
		chain,
		raw: "jamon curado lonch",
		product: name && { food_id: "jamon", name, section: "Charcutería", unit: "g", amount: 120 },
		at,
	});
	const post = (...aliases: unknown[]) => send("POST", "/api/receipt-aliases", { aliases });
	const stored = async () =>
		((await (await api("/api/receipt-aliases")).json()) as { aliases: unknown[] }).aliases;

	it("keeps one meaning per shop and line, the latest written", async () => {
		expect(await stored()).toEqual([]);
		expect((await post(alias("Jamón serrano", "2026-01-06T10:00:00Z"))).status).toBe(204);
		// An older correction arriving late, and the shop's name in another case: the same key.
		await post(alias("Jamón york", "2026-01-05T10:00:00Z", "MERCADONA"));
		expect(await stored()).toMatchObject([{ product: { name: "Jamón serrano", amount: 120 } }]);
		// Later the cook leaves the line out: remembered as skipped.
		await post(alias(null, "2026-01-07T10:00:00Z"));
		expect(await stored()).toEqual([alias(null, "2026-01-07T10:00:00.000Z")]);
		// Another shop prints the same text: its own alias.
		await post(alias("Jamón serrano", "2026-01-07T10:00:00Z", "Lidl"));
		expect(await stored()).toHaveLength(2);
	});

	it("leaves the pantry and the weeks' state alone, and forgets on DELETE", async () => {
		await post(alias("Jamón serrano", "2026-01-06T10:00:00Z"));
		expect(await (await api("/api/pantry")).json()).toEqual({ items: [] });
		expect((await api("/api/receipt-aliases", { method: "DELETE" })).status).toBe(204);
		expect(await stored()).toEqual([]);
	});

	it("refuses an alias that is not in the contract", async () => {
		expect((await post({ chain: "Lidl", raw: "x" })).status).toBe(400);
		expect((await send("POST", "/api/receipt-aliases", {})).status).toBe(400);
		expect((await api("/api/receipt-aliases", { method: "PUT" })).status).toBe(405);
		expect((await api("/api/receipt-aliases/x")).status).toBe(404);
	});
});

describe("images", () => {
	it("draws a picture of a dish the publisher has none for, kept as an upload with no preview", async () => {
		const made = await send("POST", "/api/images/lentejas/generate", {
			title: "Lentejas estofadas",
		});
		expect(made.status).toBe(200);
		expect(await made.json()).toMatchObject({ recipe: "lentejas", generated: true });
		const { images } = (await (await api("/api/images")).json()) as { images: object[] };
		expect(images).toEqual([{ recipe: "lentejas", at: expect.any(String) }]);
		const picture = await api("/api/images/lentejas");
		expect(picture.headers.get("content-type")).toBe("image/jpeg");
		expect((await send("POST", "/api/images/lentejas/generate", {})).status).toBe(400);
		expect((await api("/api/images/lentejas/generate")).status).toBe(405);
		expect((await api("/api/images/lentejas/other")).status).toBe(404);
	});

	const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
	const preview = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 9, 9]);
	const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
	const put = (bytes: Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}) =>
		api("/api/images/pollo-al-limon", { method: "PUT", body: bytes, headers });
	const bytesOf = async (response: Awaited<ReturnType<typeof api>>) =>
		new Uint8Array(await response.arrayBuffer());

	it("stores a JPEG per recipe and gives it back, forever only for the upload asked for", async () => {
		const { at } = (await (await put(jpeg)).json()) as { recipe: string; at: string };
		expect(at).toMatch(/^\d{4}-\d\d-\d\dT.*Z$/);

		const exact = await api(`/api/images/pollo-al-limon?at=${encodeURIComponent(at)}`);
		expect(exact.headers.get("content-type")).toBe("image/jpeg");
		expect(exact.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
		expect(exact.headers.get("x-content-type-options")).toBe("nosniff");
		expect(await bytesOf(exact)).toEqual(jpeg);

		for (const path of [
			"/api/images/pollo-al-limon",
			"/api/images/pollo-al-limon?at=2020-01-01T00%3A00%3A00.000Z",
		]) {
			const loose = await api(path);
			expect(loose.headers.get("cache-control")).toBe("no-cache");
			expect(await bytesOf(loose)).toEqual(jpeg);
		}
	});

	it("gives a new upload a new `at`, and the old URL stops being immutable", async () => {
		const first = (await (await put(jpeg)).json()) as { at: string };
		await new Promise((resolve) => setTimeout(resolve, 5));
		const second = (await (await put(new Uint8Array([0xff, 0xd8, 0xff, 7]))).json()) as {
			at: string;
		};
		expect(second.at > first.at).toBe(true);
		const stale = await api(`/api/images/pollo-al-limon?at=${encodeURIComponent(first.at)}`);
		expect(stale.headers.get("cache-control")).toBe("no-cache");
		expect(await bytesOf(stale)).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 7]));
	});

	it("lists the pictures with their preview as a data URL, and without one when none was sent", async () => {
		await put(jpeg, { "x-preview": base64(preview) });
		await api("/api/images/arroz-con-leche", { method: "PUT", body: jpeg });
		const { images } = (await (await api("/api/images")).json()) as {
			images: { recipe: string; at: string; preview?: string }[];
		};
		expect(images.map((image) => image.recipe)).toEqual(["arroz-con-leche", "pollo-al-limon"]);
		expect(images[0]).not.toHaveProperty("preview");
		expect(images[1]?.preview).toBe(`data:image/jpeg;base64,${base64(preview)}`);
		// Replacing the picture without a preview must not keep the old preview.
		await put(jpeg);
		const again = (await (await api("/api/images")).json()) as { images: object[] };
		expect(again.images[1]).not.toHaveProperty("preview");
	});

	it("deletes a picture, and answers 404 for what is not there", async () => {
		await put(jpeg);
		expect((await api("/api/images/pollo-al-limon", { method: "DELETE" })).status).toBe(204);
		expect((await api("/api/images/pollo-al-limon")).status).toBe(404);
		expect(await (await api("/api/images")).json()).toEqual({ images: [] });
	});

	it("refuses what is not a JPEG, what is too large, a bad preview and a bad id", async () => {
		const html = new TextEncoder().encode("<script>alert(1)</script>");
		const lying = await put(html, { "content-type": "image/jpeg" });
		expect(lying.status).toBe(415);
		const huge = new Uint8Array(500_001);
		huge.set(jpeg);
		expect((await put(huge)).status).toBe(413);
		expect((await put(jpeg, { "x-preview": "***" })).status).toBe(400);
		expect((await put(jpeg, { "x-preview": base64(html) })).status).toBe(415);
		const bigPreview = new Uint8Array(2049);
		bigPreview.set(preview);
		expect((await put(jpeg, { "x-preview": base64(bigPreview) })).status).toBe(413);
		expect((await api("/api/images/Not_An_Id", { method: "PUT", body: jpeg })).status).toBe(404);
		expect((await api("/api/images/pollo-al-limon/more")).status).toBe(404);
		// Nothing was stored by the refusals.
		expect(await (await api("/api/images")).json()).toEqual({ images: [] });
	});
});

describe("push", () => {
	/** What a browser hands over when it subscribes, and the private key only it has. */
	async function subscriber(path = "/sub/1") {
		const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
			"deriveBits",
		]);
		const p256dh = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
		const auth = crypto.getRandomValues(new Uint8Array(16));
		const subscription = {
			endpoint: `http://${PUSH_HOST}${path}`,
			keys: { p256dh: toBase64Url(p256dh), auth: toBase64Url(auth) },
		};
		/** RFC 8291 from the receiving end: what the phone's browser does with a push. */
		async function read(sent: Buffer = Buffer.alloc(0)): Promise<unknown> {
			type Bytes = Uint8Array<ArrayBuffer>;
			const body = new Uint8Array(sent);
			const salt = body.slice(0, 16);
			const theirs = body.slice(21, 21 + (body[20] ?? 0));
			const hkdf = async (salt: Bytes, ikm: ArrayBuffer, info: Bytes, bytes: number) =>
				crypto.subtle.deriveBits(
					{ name: "HKDF", hash: "SHA-256", salt, info },
					await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]),
					bytes * 8,
				);
			const text = (value: string) => new TextEncoder().encode(value);
			const sender = await crypto.subtle.importKey(
				"raw",
				theirs,
				{ name: "ECDH", namedCurve: "P-256" },
				false,
				[],
			);
			const shared = await crypto.subtle.deriveBits(
				{ name: "ECDH", public: sender },
				pair.privateKey,
				256,
			);
			const ikm = await hkdf(
				auth,
				shared,
				new Uint8Array([...text("WebPush: info\0"), ...p256dh, ...theirs]),
				32,
			);
			const key = await crypto.subtle.importKey(
				"raw",
				await hkdf(salt, ikm, text("Content-Encoding: aes128gcm\0"), 16),
				"AES-GCM",
				false,
				["decrypt"],
			);
			const iv = await hkdf(salt, ikm, text("Content-Encoding: nonce\0"), 12);
			const plain = new Uint8Array(
				await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, body.slice(21 + theirs.length)),
			);
			expect(plain.at(-1)).toBe(2);
			return JSON.parse(new TextDecoder().decode(plain.subarray(0, -1)));
		}
		return { subscription, read };
	}
	const TIMER = "2026-01-05/lentejas/olla/hervir";
	/** A timer that ends `inMs` from now. The push leaves three seconds after the end. */
	const timer = (inMs: number, title = "Hervir las lentejas", id = TIMER) => ({
		id,
		ends_at: new Date(Date.now() + inMs).toISOString(),
		title,
		url: "/cocina/lentejas?step=2",
	});
	/** Already three seconds past its end: its push leaves at once. */
	const DUE = -3000;
	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
	const arrived = (count: number) =>
		expect.poll(() => pushed.length, { timeout: 5000 }).toBe(count);
	const scheduled = async () =>
		((await (await api("/api/push")).json()) as { timers: { id: string }[] }).timers;

	it("sends one push when the timer ends, which only the subscriber can read", async () => {
		const phone = await subscriber();
		expect((await send("PUT", "/api/push/subscription", phone.subscription)).status).toBe(204);
		expect((await send("PUT", "/api/push/timers", timer(DUE))).status).toBe(204);
		await arrived(1);
		const [request] = pushed;
		expect(request?.path).toBe("/sub/1");
		expect(request?.headers).toMatchObject({
			"content-encoding": "aes128gcm",
			ttl: "600",
			urgency: "high",
		});
		expect(await phone.read(request?.body)).toEqual({
			web_push: 8030,
			notification: {
				title: "Hervir las lentejas",
				body: "Temporizador terminado",
				tag: TIMER,
				navigate: expect.stringMatching(/^http:\/\/[^/]+\/cocina\/lentejas\?step=2$/),
			},
		});
		// Signed with the VAPID key for this push service, in the name of the app's own address.
		const [, token = "", key] =
			/^vapid t=(.+), k=(.+)$/.exec(String(request?.headers.authorization)) ?? [];
		expect(key).toBe(toBase64Url(await crypto.subtle.exportKey("raw", vapidPair.publicKey)));
		const [head = "", claims = "", signature = ""] = token.split(".");
		expect(
			await crypto.subtle.verify(
				{ name: "ECDSA", hash: "SHA-256" },
				vapidPair.publicKey,
				fromBase64Url(signature),
				new TextEncoder().encode(`${head}.${claims}`),
			),
		).toBe(true);
		const { aud, sub } = JSON.parse(new TextDecoder().decode(fromBase64Url(claims)));
		expect(aud).toBe(`http://${PUSH_HOST}`);
		expect(sub).toMatch(/^http:\/\/[^/@]+$/);
		// Once: the timer is gone and nothing else arrives.
		await wait(500);
		expect(pushed).toHaveLength(1);
		expect(await scheduled()).toEqual([]);
	});

	it("waits for the end, and sends nothing for a timer withdrawn before it", async () => {
		await send("PUT", "/api/push/subscription", (await subscriber()).subscription);
		await send("PUT", "/api/push/timers", timer(DUE + 2000));
		await send("PUT", "/api/push/timers", timer(DUE + 2000, "Reposar", "otro"));
		expect(await scheduled()).toHaveLength(2);
		expect(pushed).toHaveLength(0);
		expect((await send("DELETE", "/api/push/timers", { id: TIMER })).status).toBe(204);
		// Withdrawing again, or what was never scheduled, is harmless.
		expect((await send("DELETE", "/api/push/timers", { id: TIMER })).status).toBe(204);
		await arrived(1);
		await wait(500);
		expect(pushed).toHaveLength(1);
	});

	it("keeps the last schedule of a timer: one push, at the new end", async () => {
		const phone = await subscriber();
		await send("PUT", "/api/push/subscription", phone.subscription);
		await send("PUT", "/api/push/timers", timer(DUE + 500, "Antes"));
		await send("PUT", "/api/push/timers", timer(DUE + 4000, "Después"));
		expect(await scheduled()).toHaveLength(1);
		// Well past the first end and well before the second.
		await wait(2000);
		expect(pushed).toHaveLength(0);
		await arrived(1);
		await wait(500);
		expect(pushed).toHaveLength(1);
		expect(await phone.read(pushed[0]?.body)).toMatchObject({
			notification: { title: "Después" },
		});
	});

	it("tells every subscribed phone, and forgets one that unsubscribed", async () => {
		const [one, two] = [await subscriber("/sub/1"), await subscriber("/sub/2")];
		await send("PUT", "/api/push/subscription", one.subscription);
		await send("PUT", "/api/push/subscription", two.subscription);
		// The same phone subscribing again is still one subscription.
		await send("PUT", "/api/push/subscription", two.subscription);
		await send("PUT", "/api/push/timers", timer(DUE));
		await arrived(2);
		const gone = { endpoint: one.subscription.endpoint };
		expect((await send("DELETE", "/api/push/subscription", gone)).status).toBe(204);
		await send("PUT", "/api/push/timers", timer(DUE));
		await arrived(3);
		expect(pushed[2]?.path).toBe("/sub/2");
	});

	it("drops a subscription the push service says is over", async () => {
		await send("PUT", "/api/push/subscription", (await subscriber()).subscription);
		pushAnswer = 410;
		await send("PUT", "/api/push/timers", timer(DUE));
		await arrived(1);
		pushAnswer = 201;
		await send("PUT", "/api/push/timers", timer(DUE));
		await wait(800);
		expect(pushed).toHaveLength(1);
	});

	it("takes only the push services of the browsers as an address to post to", async () => {
		const { subscription } = await subscriber();
		const put = async (endpoint: string) =>
			(await send("PUT", "/api/push/subscription", { ...subscription, endpoint })).status;
		for (const endpoint of [
			"https://web.push.apple.com/QGk3",
			"https://fcm.googleapis.com/fcm/send/abc",
			"https://updates.push.services.mozilla.com/wpush/v2/abc",
		]) {
			expect(await put(endpoint), endpoint).toBe(204);
		}
		for (const endpoint of [
			"https://example.com/push",
			"http://web.push.apple.com/QGk3",
			"https://push.apple.com.example.com/QGk3",
			"https://notpush.apple.com/QGk3",
			"https://web.push.apple.com:8443/QGk3",
			"https://user:pass@web.push.apple.com/QGk3",
			"https://fcm.googleapis.com.example.com/",
			`https://${PUSH_HOST}/sub/1`,
			"http://127.0.0.1:1/sub/1",
			"http://localhost/sub/1",
			"http://169.254.169.254/latest",
			"file:///etc/passwd",
			"not a url",
			`https://web.push.apple.com/${"a".repeat(1000)}`,
		]) {
			expect(await put(endpoint), endpoint).toBe(400);
		}
		const keys = { ...subscription.keys, auth: "short" };
		expect((await send("PUT", "/api/push/subscription", { ...subscription, keys })).status).toBe(
			400,
		);
	});

	it("refuses a timer that would link outside cook mode or say too much", async () => {
		const put = async (change: object) =>
			(await send("PUT", "/api/push/timers", { ...timer(60_000), ...change })).status;
		expect(await put({ url: "https://example.com/cocina/x" })).toBe(400);
		expect(await put({ url: "//example.com/cocina/x" })).toBe(400);
		expect(await put({ url: "/ajustes" })).toBe(400);
		expect(await put({ url: "/cocina/../api/weeks" })).toBe(400);
		expect(await put({ title: "x".repeat(121) })).toBe(400);
		expect(await put({ ends_at: "mañana" })).toBe(400);
		expect(await put({ id: "" })).toBe(400);
		expect(await scheduled()).toEqual([]);
		expect((await api("/api/push/timers")).status).toBe(405);
		expect((await api("/api/push/other")).status).toBe(404);
		expect((await api("/api/push/timers/more")).status).toBe(404);
	});
});
