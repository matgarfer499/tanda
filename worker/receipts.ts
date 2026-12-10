/**
 * Receipts: a photo of one is read by a vision model on Workers AI and answered as suggestions
 * (`Receipt`); what the cook corrects is kept as aliases, so the same line comes right next time.
 * The photo is never stored and nothing of it is logged. The model's answer is untrusted input:
 * it only leaves this file through `readAnswer`.
 */
import type { z } from "zod";
import { ReceiptAliases } from "../src/contract/receipt.ts";
import type { StateRow } from "./index.ts";
import { readAnswer, SAMPLE_ANSWER } from "./receipt-answer.ts";

/**
 * Reads images, takes a JSON schema to guide its answer (`guided_json`), and is billed in
 * neurons, so it runs on the free daily allocation. Apache 2.0: no terms to accept first.
 */
export const MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";
/** The phone resizes to 1600 px and JPEG 0.8: a receipt is some 300 KB. */
const MAX_RECEIPT_BYTES = 1_000_000;
/** A long receipt is 60 lines of about 45 tokens each; the model's default would cut it at 256. */
const MAX_TOKENS = 4096;
/** The `state` rows aliases live in: kind "alias", this scope, key chain/raw. */
const SCOPE = "receipts";

/** What `index.ts` lends: its body limits, validation, the state table and its answers. */
export type Api = {
	body(request: Request, max: number): Promise<ArrayBuffer>;
	parsed<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>>;
	write(db: D1Database, rows: StateRow[]): Promise<void>;
	state(db: D1Database, scope: string): Promise<Record<string, unknown[]>>;
	moment(at: string): string;
	json(body: unknown, status?: number): Response;
	fail(status: number, error: string): Response;
	done(): Response;
};

const PROMPT = `You read a photo of a Spanish supermarket receipt and answer with one JSON object, nothing else.
- chain: the shop's commercial name from the header (Mercadona, Lidl, Carrefour, Aldi, Dia, Consum, Alcampo, Eroski...), "" if you cannot read it.
- date: the purchase date as YYYY-MM-DD, or null.
- lines: one per product line, in the receipt's order. Leave out totals, taxes, payment, change, discounts and loyalty lines. Never invent a line. Never include a price.
  - raw: the product description exactly as printed, without its price, count or weight columns.
  - name: the product in plain Spanish with abbreviations written out and no brand ("TOM TRITURADO" is "Tomate triturado"), "" if unsure.
  - quantity: how many were bought (the count column), or null when not printed.
  - amount and unit: what ONE of them holds, only when the line prints it ("400G" is 400 "g", "1L" is 1000 "ml"), or the weight of a product sold by weight ("0,485 kg" is 485 "g"). unit is "g", "ml" or "unit". Both null when not printed: never guess a size.
  - food: false for what is not food or drink (bags, cleaning, hygiene, pets), true otherwise.`;

const nullable = (type: object) => ({ anyOf: [type, { type: "null" }] });
const SCHEMA = {
	type: "object",
	properties: {
		chain: { type: "string" },
		date: nullable({ type: "string" }),
		lines: {
			type: "array",
			items: {
				type: "object",
				properties: {
					raw: { type: "string" },
					name: { type: "string" },
					quantity: nullable({ type: "number" }),
					amount: nullable({ type: "number" }),
					unit: nullable({ type: "string", enum: ["g", "ml", "unit"] }),
					food: { type: "boolean" },
				},
				required: ["raw", "name", "quantity", "amount", "unit", "food"],
			},
		},
	},
	required: ["chain", "date", "lines"],
};

function base64(bytes: Uint8Array): string {
	// Native where the runtime has it: a megabyte through a JS loop would eat the CPU time.
	const native = (bytes as Uint8Array & { toBase64?: () => string }).toBase64;
	if (native) return native.call(bytes);
	let binary = "";
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary);
}

async function readWithModel(ai: Ai, jpeg: Uint8Array): Promise<unknown> {
	const answer = await ai.run(MODEL, {
		messages: [
			{ role: "system", content: PROMPT },
			{
				role: "user",
				content: [
					{ type: "text", text: "Read this receipt." },
					{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64(jpeg)}` } },
				],
			},
		],
		guided_json: SCHEMA,
		max_tokens: MAX_TOKENS,
		temperature: 0,
	});
	return (answer as { response?: unknown }).response;
}

/** `POST /api/receipts`: a JPEG in, what it says out. */
export async function receipts(
	request: Request,
	env: Env & { RECEIPT_READER?: string },
	api: Api,
	rest?: string,
): Promise<Response> {
	if (rest !== undefined) return api.fail(404, "not found");
	if (request.method !== "POST") return api.fail(405, "method not allowed");
	const bytes = new Uint8Array(await api.body(request, MAX_RECEIPT_BYTES));
	if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
		return api.fail(415, "not a JPEG");
	}
	// Under `wrangler dev` the AI binding is the real one and an undeclared var in .dev.vars is
	// not read: a local run that forgot the var must still spend nothing of the allocation.
	const local = ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
	let answer: unknown;
	try {
		answer =
			local || env.RECEIPT_READER === "sample" ? SAMPLE_ANSWER : await readWithModel(env.AI, bytes);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		// 3036: the day's free neurons are spent. 5035: the model asks for the paid plan.
		if (/\b(3036|5035)\b|daily free allocation/i.test(message)) {
			return api.fail(429, "allocation exhausted");
		}
		// Workers AI's error code only: its message could quote what was sent.
		const code = /\b\d{4}\b/.exec(message)?.[0] ?? null;
		console.error(JSON.stringify({ message: "receipt reader failed", code }));
		return api.fail(502, "reader failed");
	}
	const receipt = readAnswer(answer);
	return receipt ? api.json(receipt) : api.fail(422, "unreadable receipt");
}

/** `GET`, `POST`, `DELETE /api/receipt-aliases`: what the cook taught the app about receipt lines. */
export async function receiptAliases(
	request: Request,
	db: D1Database,
	api: Api,
	rest?: string,
): Promise<Response> {
	if (rest !== undefined) return api.fail(404, "not found");
	switch (request.method) {
		case "GET":
			return api.json({ aliases: (await api.state(db, SCOPE)).alias ?? [] } as ReceiptAliases);
		case "POST": {
			const { aliases } = await api.parsed(request, ReceiptAliases);
			await api.write(
				db,
				aliases.map((alias) => {
					const at = api.moment(alias.at);
					const key = `${alias.chain.toLowerCase()}/${alias.raw}`;
					return ["alias", SCOPE, key, at, JSON.stringify({ ...alias, at })];
				}),
			);
			return api.done();
		}
		case "DELETE":
			// Forgets everything learnt: the next receipts are matched from scratch.
			await db.prepare("DELETE FROM state WHERE kind = 'alias' AND scope = ?").bind(SCOPE).run();
			return api.done();
		default:
			return api.fail(405, "method not allowed");
	}
}
