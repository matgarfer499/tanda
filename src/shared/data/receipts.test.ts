import { expect, it } from "vitest";
import { mergeAliases } from "./receipts";

const alias = (chain: string, raw: string, name: string | null, at: string) => ({
	chain,
	raw,
	product:
		name === null ? null : { food_id: name, name, section: "", unit: "g" as const, amount: null },
	at,
});

it("keeps the later alias of a chain and line, whichever list it came in", () => {
	const merged = mergeAliases(
		[
			alias("Mercadona", "jamon", "old", "2026-01-01T10:00:00Z"),
			alias("Lidl", "jamon", "lidl", "2026-01-01T10:00:00Z"),
		],
		[
			alias("mercadona", "jamon", null, "2026-01-02T10:00:00Z"),
			alias("Lidl", "jamon", "stale", "2025-12-01T10:00:00Z"),
		],
	);
	expect(merged.map((one) => [one.chain, one.product?.name ?? null])).toEqual([
		["mercadona", null],
		["Lidl", "lidl"],
	]);
});
