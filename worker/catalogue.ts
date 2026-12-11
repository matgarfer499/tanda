/**
 * Chain catalogues: what one pack of each product holds, so a ticket line becomes an amount
 * (`catalogue-match.ts`). The publisher uploads a chain's range (`PUT /api/catalogues/<chain>`);
 * it is kept in D1 and a scan reads it from there, so a scan keeps working when the chain's site
 * or Open Food Facts is down. No catalogue data is in this repo: Lidl's terms forbid reproducing
 * its content.
 */
import type { z } from "zod";
import { Catalogue, type CatalogueProduct, CHAINS, type Chain } from "../src/contract/receipt.ts";
import type { Api } from "./receipts.ts";

export { withPacks } from "./catalogue-match.ts";

/** The `state` rows catalogues live in: kind "catalogue", this scope, key the chain. */
const SCOPE = "catalogue";

/** The chain's range as last uploaded, or none. */
export async function products(db: D1Database, chain: Chain): Promise<CatalogueProduct[]> {
	const body = await db
		.prepare("SELECT body FROM state WHERE kind = 'catalogue' AND scope = ? AND key = ?")
		.bind(SCOPE, chain)
		.first<string>("body");
	return body ? (JSON.parse(body) as z.output<typeof Catalogue>).products : [];
}

/** `GET /api/catalogues`, `PUT /api/catalogues/<chain>`: see docs/api.md. */
export async function catalogues(
	request: Request,
	db: D1Database,
	api: Api,
	chain?: string,
): Promise<Response> {
	if (chain === undefined) {
		if (request.method !== "GET") return api.fail(405, "method not allowed");
		const { results } = await db
			.prepare(
				`SELECT key AS chain, at AS generated_at, json_array_length(body, '$.products') AS products
				FROM state WHERE kind = 'catalogue' AND scope = ? ORDER BY key`,
			)
			.bind(SCOPE)
			.all();
		return api.json({ catalogues: results });
	}
	const named = CHAINS.find((one) => one.toLowerCase() === chain.toLowerCase());
	if (!named) return api.fail(404, "not found");
	if (request.method !== "PUT") return api.fail(405, "method not allowed");
	const catalogue = await api.parsed(request, Catalogue);
	if (catalogue.chain !== named) return api.fail(400, "chain differs from the URL");
	const at = api.moment(catalogue.generated_at);
	// One row: a scan never sees half of an upload. Replaced whatever its date (not `api.write`,
	// which keeps the later `at`): a re-upload of the same or an older range must still land.
	await db
		.prepare(
			`INSERT INTO state (kind, scope, key, at, body) VALUES ('catalogue', ?, ?, ?, ?)
			ON CONFLICT (kind, scope, key) DO UPDATE SET at = excluded.at, body = excluded.body`,
		)
		.bind(SCOPE, named, at, JSON.stringify({ ...catalogue, generated_at: at }))
		.run();
	return api.json({ chain: named, generated_at: at, products: catalogue.products.length });
}
