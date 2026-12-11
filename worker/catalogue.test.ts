/** Ticket lines to amounts, against made-up ranges in each chain's style (no real catalogue data). */
import { describe, expect, it } from "vitest";
import type { CatalogueProduct, Receipt } from "../src/contract/receipt.ts";
import { withPacks, words } from "./catalogue-match.ts";

const product = (key: string, name: string, pack_size: number, pack_unit: "g" | "ml") =>
	({ key, name, pack_size, pack_unit }) satisfies CatalogueProduct;

/** Synthetic, in the style of Open Food Facts rows tagged with the chain. */
const MERCADONA = [
	product("off:1", "Tomate frito Hacendado", 400, "g"),
	product("off:2", "Tomate triturado Hacendado", 800, "g"),
	product("off:3", "Pechuga de pollo fileteada", 500, "g"),
	product("off:4", "Queso fresco de Burgos desnatado", 250, "g"),
	product("off:5", "Leche semidesnatada Hacendado", 1000, "ml"),
	product("off:6", "Yogur natural pack 6", 750, "g"),
	product("off:7", "Yogur natural azucarado pack 6", 750, "g"),
];
const LIDL = [
	product("web:10000001", "Milbona Leche entera", 1000, "ml"),
	product("off:20", "Garbanzos cocidos", 400, "g"),
	product("off:21", "Atún claro en aceite de oliva pack 3", 240, "g"),
];

const line = (raw: string, extra: Partial<Receipt["lines"][number]> = {}) => ({
	raw,
	name: "",
	quantity: 1,
	amount: null,
	food: true,
	...extra,
});
const receipt = (...lines: Receipt["lines"]): Receipt => ({ chain: "", date: null, lines });

describe("ticket lines to amounts", () => {
	it("gives each Mercadona line the pack of the product it abbreviates", () => {
		const read = withPacks(
			receipt(
				line("TOMATE FRITO"),
				line("PCHG POLLO FILET", { quantity: 2 }),
				line("Q FRESCO BURGOS DESN"),
				line("LECHE SEMI DESN"),
			),
			"Mercadona",
			MERCADONA,
		);
		expect(read.chain).toBe("Mercadona");
		expect(read.lines.map((one) => one.amount)).toEqual([
			{ value: 400, unit: "g" },
			{ value: 500, unit: "g" },
			{ value: 250, unit: "g" },
			{ value: 1000, unit: "ml" },
		]);
		// The count stays the ticket's: two packs of 500 g.
		expect(read.lines[1]?.quantity).toBe(2);
	});

	it("gives each Lidl line its pack, by the ticket's words or the reader's plain name", () => {
		const read = withPacks(
			receipt(line("LECHE ENTERA"), line("GARBANZ COC"), line("XK-221", { name: "Atún claro" })),
			"Lidl",
			LIDL,
		);
		expect(read.lines.map((one) => one.amount)).toEqual([
			{ value: 1000, unit: "ml" },
			{ value: 400, unit: "g" },
			{ value: 240, unit: "g" },
		]);
	});

	it("keeps what the ticket prints, and leaves out what is not food or not clear", () => {
		const read = withPacks(
			receipt(
				line("TOMATE FRITO", { amount: { value: 350, unit: "g" } }),
				line("LAVAVAJILLAS", { food: false }),
				line("TOMATE"),
				line("CHORIZO PICANTE"),
			),
			"Mercadona",
			MERCADONA,
		);
		expect(read.lines.map((one) => one.amount)).toEqual([
			{ value: 350, unit: "g" },
			null,
			// "Frito" or "triturado": two packs, so none is guessed.
			null,
			null,
		]);
	});

	it("takes a pack two equally likely products share", () => {
		const [yogur] = withPacks(receipt(line("YOGUR NAT")), "Mercadona", MERCADONA).lines;
		expect(yogur?.amount).toEqual({ value: 750, unit: "g" });
	});

	it("matches nothing against a chain with no range uploaded", () => {
		const [one] = withPacks(receipt(line("TOMATE FRITO")), "Lidl", []).lines;
		expect(one?.amount).toBeNull();
	});

	it("folds accents and splits letters from digits", () => {
		expect(words("Atún TRIGO50% de la huerta")).toEqual(["atun", "trigo", "50", "huerta"]);
	});
});
