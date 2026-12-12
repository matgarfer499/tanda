/**
 * The dish pictures the publisher uploads. One PUT carries the picture and, in a header, its
 * tiny preview, so a picture never exists without the preview that belongs to it. The phone
 * fetches the picture with `?at=<stored at>`: a new upload has a new URL, so the answer can be
 * cached for good.
 */
import { z } from "zod";
import { id, Recipe } from "../src/contract/week.ts";
import {
	cleanDescription,
	DESCRIBE_SYSTEM,
	describeInput,
	mainIngredients,
	picturePrompt,
} from "./picture-prompt.ts";
import { MODEL as TEXT_MODEL } from "./receipts.ts";

const MAX_IMAGE_BYTES = 500_000;
// A drawn picture is not resized by a phone: flux answers a 1024 px JPEG (1.1 MB measured on
// 2026-12-11) and takes no size. D1 keeps a row up to 2 MB: the rest of the row is tiny.
const MAX_GENERATED_BYTES = 1_900_000;
/** A 24 px JPEG is some 600 bytes; this leaves room for an encoder that adds tables. */
const MAX_PREVIEW_BYTES = 2048;

const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
const fail = (status: number, error: string) => Response.json({ error }, { status, headers });
const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/** The body, or null when it is larger than `MAX_IMAGE_BYTES`. */
async function readBody(request: Request): Promise<Uint8Array | null> {
	if (Number(request.headers.get("content-length")) > MAX_IMAGE_BYTES) return null;
	const bytes = new Uint8Array(await request.arrayBuffer());
	return bytes.byteLength > MAX_IMAGE_BYTES ? null : bytes;
}

/** The preview header as base64 (checked to be a small JPEG), null when absent, or a refusal. */
function readPreview(request: Request): string | null | Response {
	const sent = request.headers.get("x-preview");
	if (sent === null || sent === "") return null;
	let bytes: Uint8Array;
	try {
		bytes = Uint8Array.from(atob(sent), (char) => char.charCodeAt(0));
	} catch {
		return fail(400, "x-preview is not base64");
	}
	if (bytes.byteLength > MAX_PREVIEW_BYTES) return fail(413, "preview too large");
	// Encoded again: whatever padding or spaces the sender used, the list holds clean base64.
	return isJpeg(bytes) ? btoa(String.fromCharCode(...bytes)) : fail(415, "preview is not a JPEG");
}

/** Draws the picture of a dish nobody photographed. Apache 2.0, billed in neurons (some 60 each). */
export const PICTURE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
/** The title is optional: the recipe the Worker holds names the dish, a title only overrides it. */
const Generate = z.strictObject({ title: z.string().trim().min(1).max(120).optional() });

/** The recipe in the newest stored week that has it, or null (or a recipe that no longer parses). */
async function findRecipe(db: D1Database, recipe: string): Promise<Recipe | null> {
	// `recipe` is an `id` (a slug), so quoting it as a JSON path key is safe.
	const path = `$.recipes."${recipe}"`;
	const row = await db
		.prepare(
			"SELECT json_extract(doc, ?1) AS recipe FROM weeks WHERE json_extract(doc, ?1) IS NOT NULL ORDER BY week_id DESC LIMIT 1",
		)
		.bind(path)
		.first<{ recipe: string }>();
	const parsed = Recipe.safeParse(row ? JSON.parse(row.recipe) : null);
	return parsed.success ? parsed.data : null;
}

/** One English sentence on what the dish looks like, or null: the picture is still drawn. */
async function describe(ai: Ai, title: string, recipe: Recipe | null): Promise<string | null> {
	try {
		const answer = await ai.run(TEXT_MODEL, {
			messages: [
				{ role: "system", content: DESCRIBE_SYSTEM },
				{ role: "user", content: describeInput(title, recipe) },
			],
			max_tokens: 120,
			temperature: 0.2,
		});
		return cleanDescription((answer as { response?: unknown }).response);
	} catch {
		return null;
	}
}

function fromBase64(text: string): Uint8Array {
	// Native where the runtime has it: a JS loop over 200 KB would eat the CPU time.
	const native = (Uint8Array as unknown as { fromBase64?: (text: string) => Uint8Array })
		.fromBase64;
	return native ? native(text) : Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}

/**
 * `POST /api/images/<recipe>/generate` `{ title? }`: a picture of a dish, drawn from the recipe in
 * the newest stored week (see `picture-prompt.ts`), stored as an upload with no preview. Posting
 * again draws it anew. Locally and in the tests no model is called: a tiny stand-in JPEG is
 * stored instead.
 */
async function generate(request: Request, env: Env & { RECEIPT_READER?: string }, recipe: string) {
	if (request.method !== "POST") return fail(405, "method not allowed");
	let sent: string | undefined;
	try {
		sent = Generate.parse(await request.json().catch(() => ({}))).title;
	} catch {
		return fail(400, "title must be a non-empty string");
	}
	const known = await findRecipe(env.DB, recipe);
	const title = sent ?? known?.title;
	if (!title) return fail(400, "title is required: no stored week has this recipe");
	const local = ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
	let bytes: Uint8Array;
	try {
		if (local || env.RECEIPT_READER === "sample") bytes = STAND_IN;
		else {
			const prompt = picturePrompt(
				title,
				known ? mainIngredients(known) : [],
				await describe(env.AI, title, known),
			);
			const drawn = (await env.AI.run(PICTURE_MODEL, { prompt, steps: 4 })) as { image?: string };
			bytes = fromBase64(drawn.image ?? "");
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		if (/\b(3036|5035)\b|daily free allocation/i.test(message))
			return fail(429, "allocation exhausted");
		console.error(
			JSON.stringify({ message: "picture failed", code: /\b\d{4}\b/.exec(message)?.[0] ?? null }),
		);
		return fail(502, "generator failed");
	}
	if (!isJpeg(bytes) || bytes.byteLength > MAX_GENERATED_BYTES)
		return fail(502, "generator failed");
	const at = new Date().toISOString();
	await env.DB.prepare(
		`INSERT INTO images (recipe, at, preview, jpeg) VALUES (?, ?, NULL, ?)
		ON CONFLICT (recipe) DO UPDATE SET at = excluded.at, preview = NULL, jpeg = excluded.jpeg`,
	)
		.bind(recipe, at, bytes)
		.run();
	return Response.json({ recipe, at, generated: true }, { headers });
}

/** A 1×1 grey JPEG: what a local run stores in place of a drawn picture. */
const STAND_IN = Uint8Array.from(
	atob(
		"/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
	),
	(char) => char.charCodeAt(0),
);

export async function images(
	request: Request,
	env: Env & { RECEIPT_READER?: string },
	recipeId?: string,
	sub?: string,
) {
	const db = env.DB;
	if (sub !== undefined) {
		const parsed = id.safeParse(recipeId);
		return parsed.success ? generate(request, env, parsed.data) : fail(404, "not found");
	}
	if (recipeId === undefined) {
		if (request.method !== "GET") return fail(405, "method not allowed");
		const { results } = await db
			.prepare("SELECT recipe, at, preview FROM images ORDER BY recipe")
			.all<{ recipe: string; at: string; preview: string | null }>();
		return Response.json(
			{
				images: results.map(({ recipe, at, preview }) => ({
					recipe,
					at,
					...(preview ? { preview: `data:image/jpeg;base64,${preview}` } : {}),
				})),
			},
			{ headers },
		);
	}
	const parsed = id.safeParse(recipeId);
	if (!parsed.success) return fail(404, "not found");
	const recipe = parsed.data;
	switch (request.method) {
		case "PUT": {
			const bytes = await readBody(request);
			if (!bytes) return fail(413, "too large");
			// Looks at the bytes, not at the header the sender chose: only a JPEG is stored and served.
			if (!isJpeg(bytes)) return fail(415, "not a JPEG");
			const preview = readPreview(request);
			if (preview instanceof Response) return preview;
			const at = new Date().toISOString();
			await db
				.prepare(
					`INSERT INTO images (recipe, at, preview, jpeg) VALUES (?, ?, ?, ?)
					ON CONFLICT (recipe) DO UPDATE SET at = excluded.at, preview = excluded.preview, jpeg = excluded.jpeg`,
				)
				.bind(recipe, at, preview, bytes)
				.run();
			return Response.json({ recipe, at }, { headers });
		}
		case "GET": {
			const row = await db
				.prepare("SELECT at, jpeg FROM images WHERE recipe = ?")
				.bind(recipe)
				.first<{ at: string; jpeg: number[] }>();
			if (!row) return fail(404, "not found");
			// Forever only for the exact upload asked for: a stale `at` must never pin new bytes.
			const forever = new URL(request.url).searchParams.get("at") === row.at;
			return new Response(new Uint8Array(row.jpeg), {
				headers: {
					...headers,
					"content-type": "image/jpeg",
					"cache-control": forever ? "private, max-age=31536000, immutable" : "no-cache",
				},
			});
		}
		case "DELETE":
			await db.prepare("DELETE FROM images WHERE recipe = ?").bind(recipe).run();
			return new Response(null, { status: 204, headers });
		default:
			return fail(405, "method not allowed");
	}
}
