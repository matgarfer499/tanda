import { describe, expect, it } from "vitest";
import { sampleWeek } from "@/contract/fixtures/sample-week";
import { Week } from "@/contract/week";
import {
	addTo,
	foodId,
	groupStock,
	type Known,
	knownProducts,
	missingFor,
	parseAmount,
	resolveProduct,
	type Stock,
	stepAmount,
	suggest,
} from "./stock";

const week = Week.parse(sampleWeek);
const stock = (
	food_id: string,
	name: string,
	value: number,
	unit: Stock["amount"]["unit"],
	section = "",
) => ({ food_id, name, section, amount: { value, unit } }) satisfies Stock;

describe("foodId", () => {
	it("makes a slug without accents or symbols", () => {
		expect(foodId("Pimentón dulce")).toBe("pimenton-dulce");
		expect(foodId("  Piña & coco!  ")).toBe("pina-coco");
		expect(foodId("Ñoquis (500 g)")).toBe("noquis-500-g");
	});
	it("is at most 64 characters and never ends in a dash", () => {
		const id = foodId(`${"a".repeat(63)} bbbb`);
		expect(id.length).toBeLessThanOrEqual(64);
		expect(id.endsWith("-")).toBe(false);
	});
	it("is empty for a name with nothing to keep", () => {
		expect(foodId(" ¿? ")).toBe("");
	});
	it("matches the contract's id rule", () => {
		expect(foodId("Crema de cacahuete 100% natural")).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
	});
});

describe("stepAmount", () => {
	it("steps grams and millilitres by 50 and units by 1", () => {
		expect(stepAmount({ value: 100, unit: "g" }, 1).value).toBe(150);
		expect(stepAmount({ value: 100, unit: "ml" }, -1).value).toBe(50);
		expect(stepAmount({ value: 3, unit: "unit" }, 1).value).toBe(4);
		expect(stepAmount({ value: 3, unit: "unit" }, -1).value).toBe(2);
	});
	it("sets zero at or below one step", () => {
		expect(stepAmount({ value: 50, unit: "g" }, -1).value).toBe(0);
		expect(stepAmount({ value: 30, unit: "g" }, -1).value).toBe(0);
		expect(stepAmount({ value: 1, unit: "unit" }, -1).value).toBe(0);
	});
});

describe("groupStock", () => {
	it("groups by section, in order, with unnamed ones last", () => {
		const groups = groupStock([
			stock("b", "Pan", 1, "unit", "Panadería"),
			stock("x", "Sal", 1, "unit"),
			stock("a", "Aceite", 1, "unit", "Básicos"),
			stock("c", "Agua", 1, "unit", "Básicos"),
		]);
		expect(groups.map((g) => g.section)).toEqual(["Básicos", "Panadería", "Otros"]);
		expect(groups[0]?.items.map((i) => i.name)).toEqual(["Aceite", "Agua"]);
	});
});

describe("missingFor", () => {
	const ingredients = week.recipes["lentejas-con-verduras"]?.methods[0]?.ingredients ?? [];
	it("lists the foods with an amount that are not at home", () => {
		const { missing, total } = missingFor(ingredients, (id) => id === "cebolla");
		expect(total).toBe(10);
		expect(missing.map((i) => i.food_id)).toEqual([
			"lentejas-pardinas",
			"zanahoria",
			"pimiento-verde",
			"ajo",
			"aceite-de-oliva",
			"laurel",
		]);
	});
	it("never misses free seasoning", () => {
		const { missing } = missingFor(ingredients, () => false);
		expect(missing.map((i) => i.food_id)).not.toContain("sal");
		expect(missing.map((i) => i.food_id)).not.toContain("pimenton-dulce");
	});
	it("is empty when everything is there", () => {
		expect(missingFor(ingredients, () => true).missing).toEqual([]);
	});
});

describe("known products", () => {
	const known = knownProducts(week, [stock("garbanzos", "Garbanzos", 2, "unit", "Despensa")]);
	it("has each food once, from the pantry, the ingredients and the list", () => {
		const ids = known.map((k) => k.food_id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toEqual(
			expect.arrayContaining(["garbanzos", "cebolla", "huevo", "lomo-de-salmon"]),
		);
	});
	it("names a food without how it is sold", () => {
		expect(known.find((k) => k.food_id === "huevo")?.name).toBe("Huevos");
	});
	it("carries the unit it comes in", () => {
		expect(known.find((k) => k.food_id === "cebolla")?.unit).toBe("g");
	});

	it("suggests by name without accents, starts first", () => {
		const found = suggest(known, "pimien").map((k) => k.food_id);
		expect(found[0]).toBe("pimiento-verde");
		expect(suggest(known, "limon").length).toBeGreaterThan(0);
		expect(suggest(known, "")).toEqual([]);
	});

	it("resolves a typed name to a known product or to a new slug", () => {
		expect(resolveProduct(known, "  cebolla ")).toEqual({ food_id: "cebolla", name: "Cebolla" });
		expect(resolveProduct(known, "Jamón serrano")).toEqual({
			food_id: "jamon-serrano",
			name: "Jamón serrano",
		});
		expect(resolveProduct(known, "???")).toBeNull();
	});
});

describe("parseAmount", () => {
	it("takes a comma or a dot and refuses what is not a positive number", () => {
		expect(parseAmount("1,5")).toBe(1.5);
		expect(parseAmount(" 250 ")).toBe(250);
		expect(parseAmount("0")).toBeNull();
		expect(parseAmount("-3")).toBeNull();
		expect(parseAmount("")).toBeNull();
		expect(parseAmount("abc")).toBeNull();
	});
});

describe("addTo", () => {
	const known: Known[] = [
		{ food_id: "cebolla", name: "Cebolla", section: "Fruta y verdura", unit: "g" },
	];
	it("adds on top of what is there for the same food and unit", () => {
		const there = [stock("cebolla", "Cebolla", 150, "g", "Fruta y verdura")];
		expect(
			addTo(there, known, { food_id: "cebolla", name: "cebolla" }, { value: 100, unit: "g" }),
		).toEqual(stock("cebolla", "Cebolla", 250, "g", "Fruta y verdura"));
	});
	it("starts a line for another unit, in the same section", () => {
		const there = [stock("cebolla", "Cebolla", 150, "g", "Fruta y verdura")];
		expect(
			addTo(there, known, { food_id: "cebolla", name: "cebolla" }, { value: 2, unit: "unit" }),
		).toEqual(stock("cebolla", "Cebolla", 2, "unit", "Fruta y verdura"));
	});
	it("puts a new product under the by-hand section", () => {
		expect(
			addTo([], known, { food_id: "jamon", name: "Jamón" }, { value: 80, unit: "g" }).section,
		).toBe("Añadido a mano");
	});
});
