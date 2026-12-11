/**
 * The Tanda API. The publisher puts weeks and reads what the phone wrote; the phone reads weeks
 * and writes ticks, "cooked", ratings, swaps, the pantry and photos. Static files never reach
 * this code: `run_worker_first` in wrangler.jsonc sends only /api/* here.
 */
import type { z } from "zod";
import { id, isoDate, Week } from "../src/contract/week.ts";
import { type Pantry, type WriteBacks, WriteBatch } from "../src/contract/write-back.ts";
import { authorised } from "./auth.ts";
import { catalogues } from "./catalogue.ts";
import { images } from "./images.ts";
import { push } from "./push.ts";
import { type Api, receiptAliases, receipts } from "./receipts.ts";

export { PushTimers } from "./push.ts";
export { ReceiptScans } from "./scans.ts";

/** A week of recipes is around 100 KB; a D1 row holds 2 MB. */
const MAX_JSON_BYTES = 1_500_000;
/**
 * The phone resizes to 1280 px, some 200 KB. D1 would hold 2 MB, but it hands a BLOB back as an
 * array of numbers, and turning a large one into bytes costs CPU time the free plan does not give.
 */
const MAX_PHOTO_BYTES = 500_000;
/** D1 takes 100 bound parameters per statement, and a state row is 5. */
const ROWS_PER_STATEMENT = 20;

const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
const fail = (status: number, error: string, issues?: string[]) =>
	json({ error, ...(issues ? { issues } : {}) }, status);
const done = () => new Response(null, { status: 204, headers });

class Refused extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly issues?: string[],
	) {
		super(message);
	}
}

/** The body, or a refusal when it is larger than this route takes. */
async function body(request: Request, max: number): Promise<ArrayBuffer> {
	if (Number(request.headers.get("content-length")) > max) throw new Refused(413, "too large");
	const bytes = await request.arrayBuffer();
	if (bytes.byteLength > max) throw new Refused(413, "too large");
	return bytes;
}

async function parsed<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
	let input: unknown;
	try {
		input = JSON.parse(new TextDecoder().decode(await body(request, MAX_JSON_BYTES)));
	} catch (error) {
		if (error instanceof Refused) throw error;
		throw new Refused(400, "not JSON");
	}
	const result = schema.safeParse(input);
	if (result.success) return result.data;
	const issues = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
	throw new Refused(400, "does not match the contract", issues.slice(0, 50));
}

function param<T extends z.ZodType>(schema: T, value: string | undefined): z.output<T> {
	const result = schema.safeParse(value);
	if (!result.success) throw new Refused(404, "not found");
	return result.data;
}

/** Offsets differ between writers; one form makes text order the time order. */
const utc = (at: string) => new Date(at).toISOString();
/**
 * When a write happened. Never later than now: a phone with its clock ahead would otherwise
 * own the key until real time caught up, and every later write would be dropped in silence.
 */
const moment = (at: string) => new Date(Math.min(Date.parse(at), Date.now())).toISOString();

export type StateRow = [kind: string, scope: string, key: string, at: string, body: string];

function stateRows(batch: z.output<typeof WriteBatch>): StateRow[] {
	const row = <W extends { at: string }>(kind: string, scope: string, key: string, write: W) =>
		[
			kind,
			scope,
			key,
			moment(write.at),
			JSON.stringify({ ...write, at: moment(write.at) }),
		] as StateRow;
	return [
		...batch.ticks.map((w) => row("tick", w.week_id, w.item, w)),
		...batch.cooked.map((w) => row("cooked", w.week_id, `${w.meal}/${w.recipe}`, w)),
		...batch.ratings.map((w) => row("rating", w.week_id, w.recipe, w)),
		...batch.swaps.map((w) => row("swap", w.week_id, w.meal, w)),
		...batch.pantry.map((w) => row("pantry", "", `${w.food_id}/${w.amount.unit}`, w)),
	];
}

/** Sets each state unless a later write is already stored, so replays and stale queues are harmless. */
async function write(db: D1Database, rows: StateRow[]): Promise<void> {
	const statements = [];
	for (let i = 0; i < rows.length; i += ROWS_PER_STATEMENT) {
		const chunk = rows.slice(i, i + ROWS_PER_STATEMENT);
		statements.push(
			db
				.prepare(
					`INSERT INTO state (kind, scope, key, at, body) VALUES ${chunk.map(() => "(?, ?, ?, ?, ?)").join(", ")}
					ON CONFLICT (kind, scope, key) DO UPDATE SET at = excluded.at, body = excluded.body
					WHERE excluded.at > state.at`,
				)
				.bind(...chunk.flat()),
		);
	}
	if (statements.length) await db.batch(statements);
}

/** The stored writes of one scope (a week, or "" for the pantry), by kind. */
async function state(db: D1Database, scope: string): Promise<Record<string, unknown[]>> {
	const { results } = await db
		.prepare("SELECT kind, body FROM state WHERE scope = ? ORDER BY kind, key")
		.bind(scope)
		.all<{ kind: string; body: string }>();
	const found: Record<string, unknown[]> = {};
	for (const row of results) {
		found[row.kind] = [...(found[row.kind] ?? []), JSON.parse(row.body)];
	}
	return found;
}

async function weeks(request: Request, db: D1Database, weekId?: string, sub?: string) {
	if (weekId === undefined) {
		if (request.method !== "GET") return fail(405, "method not allowed");
		const { results } = await db
			.prepare("SELECT week_id, generated_at FROM weeks ORDER BY week_id DESC LIMIT 60")
			.all();
		return json({ weeks: results });
	}
	const week_id = param(isoDate, weekId);
	if (sub === "write-backs" && request.method === "GET") {
		const found = await state(db, week_id);
		return json({
			week_id,
			ticks: found.tick ?? [],
			cooked: found.cooked ?? [],
			ratings: found.rating ?? [],
			swaps: found.swap ?? [],
		} as WriteBacks);
	}
	if (sub !== undefined) return fail(404, "not found");
	if (request.method === "PUT") {
		const week = await parsed(request, Week);
		if (week.week_id !== week_id) throw new Refused(400, "week_id differs from the URL");
		// Only the document changes: ticks, marks and ratings of this week stay as they are.
		await db
			.prepare(
				`INSERT INTO weeks (week_id, generated_at, doc) VALUES (?, ?, ?)
				ON CONFLICT (week_id) DO UPDATE SET generated_at = excluded.generated_at, doc = excluded.doc`,
			)
			.bind(week_id, utc(week.generated_at), JSON.stringify(week))
			.run();
		return json({ week_id });
	}
	if (request.method === "GET") {
		const doc = await db
			.prepare("SELECT doc FROM weeks WHERE week_id = ?")
			.bind(week_id)
			.first<string>("doc");
		return doc === null
			? fail(404, "not found")
			: new Response(doc, { headers: { ...headers, "content-type": "application/json" } });
	}
	if (request.method === "DELETE") {
		// A week withdrawn takes what was written about it: nothing is left pointing at no week.
		await db.batch([
			db.prepare("DELETE FROM weeks WHERE week_id = ?").bind(week_id),
			db.prepare("DELETE FROM state WHERE scope = ?").bind(week_id),
		]);
		return new Response(null, { status: 204, headers });
	}
	return fail(405, "method not allowed");
}

async function photos(request: Request, db: D1Database, recipeId?: string) {
	if (recipeId === undefined) {
		if (request.method !== "GET") return fail(405, "method not allowed");
		const { results } = await db.prepare("SELECT recipe, at FROM photos ORDER BY recipe").all();
		return json({ photos: results });
	}
	const recipe = param(id, recipeId);
	switch (request.method) {
		case "PUT": {
			const bytes = new Uint8Array(await body(request, MAX_PHOTO_BYTES));
			// Looks at the bytes, not at the header the sender chose: only a JPEG is stored and served.
			if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
				throw new Refused(415, "not a JPEG");
			}
			const at = new Date().toISOString();
			await db
				.prepare(
					`INSERT INTO photos (recipe, at, jpeg) VALUES (?, ?, ?)
					ON CONFLICT (recipe) DO UPDATE SET at = excluded.at, jpeg = excluded.jpeg`,
				)
				.bind(recipe, at, bytes)
				.run();
			return json({ recipe, at });
		}
		case "GET": {
			const row = await db
				.prepare("SELECT jpeg FROM photos WHERE recipe = ?")
				.bind(recipe)
				.first<{ jpeg: number[] }>();
			if (!row) return fail(404, "not found");
			return new Response(new Uint8Array(row.jpeg), {
				headers: { ...headers, "content-type": "image/jpeg" },
			});
		}
		case "DELETE":
			await db.prepare("DELETE FROM photos WHERE recipe = ?").bind(recipe).run();
			return done();
		default:
			return fail(405, "method not allowed");
	}
}

/** What the handlers in other files borrow. */
const tools: Api = { body, parsed, write, state, moment, json, fail, done };

async function route(request: Request, env: Env): Promise<Response> {
	const [, api, resource, first, second, ...rest] = new URL(request.url).pathname.split("/");
	// Before any look at the path: without the token every path answers the same.
	if (!(await authorised(request, env.API_TOKEN))) {
		return fail(401, "unauthorised");
	}
	if (api !== "api" || rest.length) return fail(404, "not found");
	switch (resource) {
		case "weeks":
			return weeks(request, env.DB, first, second);
		case "photos":
			return second === undefined ? photos(request, env.DB, first) : fail(404, "not found");
		case "images":
			return second === undefined || second === "generate"
				? images(request, env, first, second)
				: fail(404, "not found");
		case "writes": {
			if (first !== undefined) return fail(404, "not found");
			if (request.method !== "POST") return fail(405, "method not allowed");
			await write(env.DB, stateRows(await parsed(request, WriteBatch)));
			return done();
		}
		case "pantry": {
			if (first !== undefined) return fail(404, "not found");
			if (request.method !== "GET") return fail(405, "method not allowed");
			return json({ items: (await state(env.DB, "")).pantry ?? [] } as Pantry);
		}
		case "receipts":
			return second === undefined ? receipts(request, env, tools, first) : fail(404, "not found");
		case "catalogues":
			return second === undefined
				? catalogues(request, env.DB, tools, first)
				: fail(404, "not found");
		case "receipt-aliases":
			return receiptAliases(request, env.DB, tools, first);
		case "push":
			return second === undefined
				? push(request, env, { parsed, json, fail, done }, first)
				: fail(404, "not found");
		default:
			return fail(404, "not found");
	}
}

export default {
	async fetch(request, env) {
		try {
			return await route(request, env);
		} catch (error) {
			if (error instanceof Refused) return fail(error.status, error.message, error.issues);
			// The path only: no headers, no body, so the token and the cook's data stay out of the logs.
			console.error(
				JSON.stringify({
					message: "request failed",
					method: request.method,
					path: new URL(request.url).pathname,
					error: error instanceof Error ? error.message : String(error),
				}),
			);
			return fail(500, "internal error");
		}
	},
} satisfies ExportedHandler<Env>;
