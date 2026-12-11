import { describe, expect, it } from "vitest";
import { sampleWeek } from "@/contract/fixtures/sample-week";
import { Receipt, ReceiptAlias } from "@/contract/receipt";
import { Week } from "@/contract/week";
import {
	aliasFor,
	chainOf,
	chainOptions,
	complete,
	confirm,
	draft,
	lineKey,
	MATCH_MIN,
	matchProduct,
	type Product,
	products,
	type Row,
	score,
} from "./receipt";

const week = Week.parse(sampleWeek);
const product = (name: string, unit: Product["unit"] = "g", chain?: string): Product => ({
	food_id: lineKey(name).replaceAll(" ", "-"),
	name,
	section: "",
	unit,
	...(chain ? { chain } : {}),
});
const AT = "2026-01-07T10:00:00.000Z";
const alias = (
	chain: string,
	raw: string,
	name: string | null,
	amount: number | null = null,
	at = AT,
): ReceiptAlias => ({
	chain,
	raw,
	product: name === null ? null : { ...product(name), amount },
	at,
});

describe("lineKey", () => {
	it("is the text without case, accents, punctuation or extra spaces", () => {
		expect(lineKey("  JAMÓN  CURADO, LONCH. ")).toBe("jamon curado lonch");
		expect(lineKey("LECHE 1L")).toBe("leche 1l");
		expect(lineKey("***")).toBe("");
	});
});

describe("chains", () => {
	it("finds the chain in what the receipt prints at its top", () => {
		const chains = chainOptions(week, []);
		expect(chainOf("MERCADONA, S.A.", chains)).toBe("Mercadona");
		expect(chainOf("Lidl Supermercados S.A.U.", chains)).toBe("Lidl");
		expect(chainOf("EL CORTE INGLES", chains)).toBe("El Corte Inglés");
		// "dia" inside another word is not the shop.
		expect(chainOf("MERIDIANA ALIMENTACION", chains)).toBe("");
		expect(chainOf("", chains)).toBe("");
	});

	it("offers the usual chains, the week's, the aliases' and the one just read, each once", () => {
		const options = chainOptions(week, [alias("Ahorramas", "x", null)], "FRUTERIA PACO");
		expect(options.slice(0, 2)).toEqual(["Mercadona", "Lidl"]);
		expect(options).toContain("Supermercado");
		expect(options).toContain("Ahorramas");
		expect(options).toContain("FRUTERIA PACO");
		expect(chainOptions(week, [alias("MERCADONA", "x", null)], "Mercadona S.A.")).toEqual(
			chainOptions(week, []),
		);
	});
});

describe("score", () => {
	it("takes abbreviations by prefix: TOM TRITURADO is tomate triturado", () => {
		expect(score("TOM TRITURADO", "Tomate triturado")).toBeGreaterThan(0.9);
		expect(score("TOM TRITURADO", "Tomate")).toBeLessThan(MATCH_MIN);
	});

	it("ignores case, accents, plurals, numbers and pack words", () => {
		expect(score("LIMONES MALLA 1KG", "Limón")).toBeGreaterThanOrEqual(1);
		expect(score("HUEVOS L DOCENA", "Huevo")).toBeGreaterThanOrEqual(1);
		expect(score("YOGUR NATURAL X6", "Yogur natural")).toBeGreaterThanOrEqual(1);
	});

	it("takes an abbreviation that keeps the first letter and the order", () => {
		expect(score("PCHG POLLO", "Pechuga de pollo")).toBeGreaterThan(0.8);
		expect(score("PCHG POLLO", "Pollo entero")).toBeLessThan(
			score("PCHG POLLO", "Pechuga de pollo"),
		);
	});

	it("gives nothing to what shares no word, and little to half a match", () => {
		expect(score("LAVAVAJILLAS", "Limón")).toBe(0);
		expect(score("LAVAVAJILLAS LIMON", "Limón")).toBeLessThan(MATCH_MIN);
		expect(score("123", "Limón")).toBe(0);
		expect(score("LIMON", "")).toBe(0);
	});

	it("prefers the plainest product", () => {
		expect(score("ARROZ", "Arroz blanco")).toBeGreaterThan(
			score("ARROZ", "Arroz blanco de grano largo"),
		);
	});
});

describe("matchProduct", () => {
	const known = [product("Tomate"), product("Tomate triturado"), product("Lentejas pardinas")];

	it("suggests the best product above the threshold, by the printed text or the reader's name", () => {
		expect(matchProduct(["TOM TRITURADO"], known, "")?.name).toBe("Tomate triturado");
		expect(matchProduct(["LENTEJA PARD"], known, "")?.name).toBe("Lentejas pardinas");
		expect(matchProduct(["LNTJ PARD", "Lenteja pardina"], known, "")?.name).toBe(
			"Lentejas pardinas",
		);
	});

	it("suggests nothing rather than a wrong product", () => {
		expect(matchProduct(["JAMON CURADO LONCH"], known, "")).toBeNull();
		expect(matchProduct(["BOLSA PLASTICO", "Bolsa"], known, "")).toBeNull();
		expect(matchProduct([""], known, "")).toBeNull();
	});

	it("does not choose between two products that fit the same", () => {
		const twins = [product("Leche entera"), product("Leche desnatada")];
		expect(matchProduct(["LECHE"], twins, "")).toBeNull();
	});

	it("puts the products of the receipt's chain first", () => {
		const twins = [
			product("Leche entera", "ml", "Lidl"),
			product("Leche desnatada", "ml", "Mercadona"),
		];
		expect(matchProduct(["LECHE"], twins, "MERCADONA")?.name).toBe("Leche desnatada");
		expect(matchProduct(["LECHE"], twins, "Lidl")?.name).toBe("Leche entera");
		expect(matchProduct(["LECHE"], twins, "Aldi")).toBeNull();
	});
});

describe("products", () => {
	it("knows the week's foods with their chain, and the ones aliases taught", () => {
		const known = products(week, [], [alias("Lidl", "jamon curado", "Jamón serrano", 120)]);
		expect(known.find((item) => item.food_id === "cebolla")).toMatchObject({
			name: "Cebolla",
			chain: "Supermercado",
		});
		expect(known.find((item) => item.name === "Jamón serrano")).toMatchObject({
			unit: "g",
			chain: "Lidl",
		});
		// A skipped line teaches no product.
		expect(products(week, [], [alias("Lidl", "bolsa", null)])).toHaveLength(
			products(week, [], []).length,
		);
	});
});

describe("aliasFor", () => {
	const aliases = [
		alias("Lidl", "leche", "Leche entera", null, "2026-01-09T10:00:00Z"),
		alias("Mercadona", "leche", "Leche desnatada", null, "2026-01-08T10:00:00Z"),
		alias("Aldi", "leche", "Leche sin lactosa", null, "2026-01-07T10:00:00Z"),
	];

	it("takes this chain's alias first, and the latest of any chain otherwise", () => {
		expect(aliasFor(aliases, "MERCADONA", "leche")?.product?.name).toBe("Leche desnatada");
		expect(aliasFor(aliases, "Consum", "leche")?.product?.name).toBe("Leche entera");
		expect(aliasFor(aliases, "", "leche")?.product?.name).toBe("Leche entera");
		expect(aliasFor(aliases, "Lidl", "pan")).toBeUndefined();
	});
});

const receipt = Receipt.parse({
	chain: "MERCADONA, S.A.",
	lines: [
		{ raw: "CEBOLLA MALLA", name: "Cebolla", quantity: 1, amount: { value: 1000, unit: "g" } },
		{ raw: "LENTEJA PARD", quantity: 2, amount: { value: 500, unit: "g" } },
		{ raw: "HUEVOS L DOCENA", name: "Huevos", quantity: 1 },
		{
			raw: "JAMON CURADO LONCH",
			name: "Jamón curado en lonchas",
			amount: { value: 120, unit: "g" },
		},
		{ raw: "CEBOLLA", amount: { value: 350, unit: "g" } },
		{ raw: "LAVAVAJILLAS LIMON", name: "Lavavajillas", food: false },
		{ raw: "QQQ ZZZ" },
	],
});

describe("draft", () => {
	const known = products(week, [], []);
	const rows = draft(receipt, [], known, "Mercadona");
	const row = (raw: string) => rows.find((r) => r.raw === raw) as Row;

	it("fills what the receipt gives: the product by match, the amount times how many", () => {
		expect(row("CEBOLLA MALLA")).toMatchObject({ name: "Cebolla", amount: "1000", unit: "g" });
		expect(row("LENTEJA PARD")).toMatchObject({
			name: "Lentejas pardinas",
			amount: "1000",
			unit: "g",
			quantity: 2,
			include: true,
			remembered: false,
		});
	});

	it("counts units when the product comes in units, and leaves other amounts empty", () => {
		expect(row("HUEVOS L DOCENA")).toMatchObject({ name: "Huevos", amount: "1", unit: "unit" });
		expect(row("QQQ ZZZ")).toMatchObject({ name: "", amount: "", unit: "g", include: true });
		expect(complete(row("QQQ ZZZ"))).toBe(false);
	});

	it("offers the reader's own name for a product nobody knows", () => {
		expect(row("JAMON CURADO LONCH")).toMatchObject({
			name: "Jamón curado en lonchas",
			amount: "120",
		});
	});

	it("leaves what is not food unticked, without guessing a product from one word", () => {
		expect(row("LAVAVAJILLAS LIMON")).toMatchObject({ name: "Lavavajillas", include: false });
	});

	it("fills a line from what the cook taught, this chain first", () => {
		const taught = draft(
			receipt,
			[
				alias("Mercadona", "jamon curado lonch", "Jamón serrano", 100),
				alias("Lidl", "jamon curado lonch", "Jamón york", 200),
				alias("Lidl", "huevos l docena", "Huevos camperos", 12),
				alias("Mercadona", "cebolla", null),
			],
			known,
			"Mercadona",
		);
		const taughtRow = (raw: string) => taught.find((r) => r.raw === raw) as Row;
		// The receipt printed 120 g: what is printed wins over what one held last time.
		expect(taughtRow("JAMON CURADO LONCH")).toMatchObject({
			name: "Jamón serrano",
			amount: "120",
			remembered: true,
		});
		// Another chain's alias, for want of this one's; nothing printed, so its amount per item.
		expect(taughtRow("HUEVOS L DOCENA")).toMatchObject({
			name: "Huevos camperos",
			amount: "12",
			unit: "g",
			remembered: true,
		});
		expect(taughtRow("CEBOLLA")).toMatchObject({
			name: "Cebolla",
			include: false,
			remembered: true,
		});
		expect(taughtRow("CEBOLLA MALLA")).toMatchObject({ include: true, remembered: false });
	});
});

describe("confirm", () => {
	const known = products(week, [], []);
	const pantry = [
		{
			food_id: "cebolla",
			name: "Cebolla",
			section: "Fruta y verdura",
			amount: { value: 150, unit: "g" as const },
		},
	];

	it("adds up the rows of one product onto what is at home", () => {
		const rows = draft(receipt, [], known, "Mercadona");
		const { items } = confirm(rows, known, pantry, "Mercadona", AT);
		expect(items.find((item) => item.food_id === "cebolla")?.amount).toEqual({
			value: 1500,
			unit: "g",
		});
		expect(items.find((item) => item.food_id === "lentejas-pardinas")?.amount.value).toBe(1000);
		// Unticked, or without a product or an amount: not added.
		expect(items.map((item) => item.name).sort()).toEqual([
			"Cebolla",
			"Huevos",
			"Jamón curado en lonchas",
			"Lentejas pardinas",
		]);
		expect(items.find((item) => item.name === "Jamón curado en lonchas")).toMatchObject({
			food_id: "jamon-curado-en-lonchas",
			section: "Añadido a mano",
		});
	});

	it("remembers every line: its product and what one holds, or that it was left out", () => {
		const rows = draft(receipt, [], known, "Mercadona").map((row) =>
			row.raw === "HUEVOS L DOCENA"
				? { ...row, amount: "12" }
				: row.raw === "CEBOLLA"
					? { ...row, include: false }
					: row,
		);
		const { aliases } = confirm(rows, known, pantry, "Mercadona", AT);
		const of = (raw: string) => aliases.find((a) => a.raw === raw);
		expect(of("lenteja pard")).toEqual({
			chain: "Mercadona",
			raw: "lenteja pard",
			product: {
				food_id: "lentejas-pardinas",
				name: "Lentejas pardinas",
				section: "Despensa",
				unit: "g",
				amount: 500,
			},
			at: AT,
		});
		expect(of("huevos l docena")?.product).toMatchObject({ unit: "unit", amount: 12 });
		expect(of("cebolla")?.product).toBeNull();
		expect(of("lavavajillas limon")?.product).toBeNull();
		// Ticked but never given a product: nothing learnt.
		expect(of("qqq zzz")).toBeUndefined();
	});

	it("keeps what it remembers within the contract's limits", () => {
		const long = [{ ...product("Cebolla"), section: "s".repeat(200) }];
		const rows = draft(receipt, [], long, "Mercadona");
		const { aliases } = confirm(rows, long, [], "c".repeat(100), AT);
		expect(aliases.length).toBeGreaterThan(0);
		for (const alias of aliases) expect(ReceiptAlias.safeParse(alias).success).toBe(true);
	});

	it("a draft from its own aliases confirms to the same pantry lines", () => {
		const first = draft(receipt, [], known, "Mercadona");
		const { aliases, items } = confirm(first, known, [], "Mercadona", AT);
		const again = draft(receipt, aliases, products(week, [], aliases), "Mercadona");
		expect(again.filter((row) => row.remembered)).toHaveLength(6);
		expect(confirm(again, products(week, [], aliases), [], "Mercadona", AT).items).toEqual(items);
	});
});
