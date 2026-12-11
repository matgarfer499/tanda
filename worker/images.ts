/**
 * The dish pictures the publisher uploads. One PUT carries the picture and, in a header, its
 * tiny preview, so a picture never exists without the preview that belongs to it. The phone
 * fetches the picture with `?at=<stored at>`: a new upload has a new URL, so the answer can be
 * cached for good.
 */
import { id } from "../src/contract/week.ts";

const MAX_IMAGE_BYTES = 500_000;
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

export async function images(request: Request, db: D1Database, recipeId?: string) {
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
