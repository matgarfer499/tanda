import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleWeek } from "./fixtures/sample-week.ts";
import { jsonSchemas, serialise } from "./json-schema.ts";
import { MAX_RECEIPT_LINES, Receipt, ReceiptAlias } from "./receipt.ts";
import { Week } from "./week.ts";
import { CookedMark, PantryItem, Rating, WriteBatch } from "./write-back.ts";

const messages = (input: unknown) =>
	Week.safeParse(input).error?.issues.map((issue) => issue.message) ?? [];

describe("Week", () => {
	it("accepts the sample week and fills defaults", () => {
		const week = Week.parse(sampleWeek);
		const step = week.recipes["pollo-al-limon"]?.methods[0]?.steps[0];
		expect(step?.uses[0]).toEqual({ ingredient: "arroz", fraction: 1 });
		expect(week.days[1]?.notes).toEqual([]);
	});

	it("rejects an unknown key, so a publisher typo is not silently dropped", () => {
		expect(Week.safeParse({ ...sampleWeek, target: {} }).success).toBe(false);
	});

	it("rejects a dish that points at a recipe that is not in the week", () => {
		const week = structuredClone(sampleWeek);
		const dish = week.days[0]?.meals[1]?.dishes[0];
		if (dish) dish.recipe = "no-existe";
		expect(messages(week)).toContain(
			'meal "2026-01-05-comida" points at unknown recipe "no-existe"',
		);
	});

	it("rejects a step that uses an ingredient the method does not list", () => {
		const week = structuredClone(sampleWeek);
		week.recipes["tortilla-de-calabacin"]?.methods[0]?.steps[0]?.uses?.push({
			ingredient: "queso",
		});
		expect(messages(week)).toContain(
			'recipe "tortilla-de-calabacin" method "sarten" step "cuajar" uses unknown ingredient "queso"',
		);
	});

	it("rejects a split ingredient whose shares do not add up to the whole", () => {
		const week = structuredClone(sampleWeek);
		const uses = week.recipes["pollo-al-limon"]?.methods[0]?.steps[3]?.uses;
		const oil = uses?.find((use) => use.ingredient === "aceite");
		if (oil) oil.fraction = 0.25;
		expect(messages(week)).toContain(
			'recipe "pollo-al-limon" method "sarten" uses 0.75 of ingredient "aceite", expected 1',
		);
	});

	it("rejects an ingredient with an amount that no step uses", () => {
		const week = structuredClone(sampleWeek);
		week.recipes["tortilla-de-calabacin"]?.methods[0]?.ingredients.push({
			id: "queso",
			food: "Queso",
			food_id: "queso",
			amount: { value: 30, unit: "g" },
		});
		expect(messages(week)).toContain(
			'recipe "tortilla-de-calabacin" method "sarten" uses 0 of ingredient "queso", expected 1',
		);
	});

	it("accepts three shares of 0.33 as a whole", () => {
		const week = structuredClone(sampleWeek);
		const method = week.recipes["tortilla-de-calabacin"]?.methods[0];
		method?.ingredients.push({
			id: "queso",
			food: "Queso",
			food_id: "queso",
			amount: { value: 30, unit: "g" },
		});
		const use = { ingredient: "queso", fraction: 0.33 };
		method?.steps[0]?.uses?.push(use, use, use);
		expect(messages(week)).toEqual([]);
	});

	it("rejects a repeated timer id and a timer range that runs backwards", () => {
		const week = structuredClone(sampleWeek);
		const step = week.recipes["tortilla-de-calabacin"]?.methods[0]?.steps[0];
		if (step) {
			step.timers = [
				{ id: "a", label: "A", seconds: 60, max_seconds: 30 },
				{ id: "a", label: "B", seconds: 60 },
			];
		}
		expect(messages(week)).toEqual([
			'recipe "tortilla-de-calabacin" method "sarten" repeats timer id "a"',
			'recipe "tortilla-de-calabacin" method "sarten" timer "a" has max_seconds below seconds',
		]);
	});

	it("rejects a repeated day and a meal that lists one recipe twice", () => {
		const week = structuredClone(sampleWeek);
		const day = week.days[0];
		const dish = day?.meals[1]?.dishes[0];
		if (day && dish) {
			day.meals[1]?.dishes.push(dish);
			week.days[1] = { ...day, meals: [] };
		}
		expect(messages(week)).toEqual([
			"days must be in ascending date order, each date once",
			'meal "2026-01-05-comida" lists recipe "pollo-al-limon" more than once',
		]);
	});

	it("rejects two meals with the same id, which write-backs key on", () => {
		const week = structuredClone(sampleWeek);
		const [, first, second] = week.days[0]?.meals ?? [];
		if (first && second) second.id = first.id;
		expect(messages(week)).toContain('meal id "2026-01-05-comida" is used more than once');
	});
});

describe("Methods", () => {
	const chicken = (week: typeof sampleWeek) => {
		const recipe = week.recipes["pollo-al-limon"];
		if (!recipe) throw new Error("the sample week lost its chicken");
		return recipe;
	};

	it("still reads a week published with one method per recipe", () => {
		const week = structuredClone(sampleWeek);
		for (const recipe of Object.values(week.recipes)) recipe.methods = recipe.methods.slice(0, 1);
		expect(messages(week)).toEqual([]);
	});

	it("rejects a step id or a timer id that two methods share, which timers and links key on", () => {
		const week = structuredClone(sampleWeek);
		const [pan, airFryer] = chicken(week).methods;
		const step = airFryer?.steps[0];
		if (step && pan?.steps[0]) {
			step.id = pan.steps[0].id;
			step.timers = [{ id: "sarten-hervor", label: "Hervor", seconds: 240 }];
		}
		expect(messages(week)).toEqual([
			'recipe "pollo-al-limon" uses step id "sarten-hervir-arroz" in more than one method',
			'recipe "pollo-al-limon" uses timer id "sarten-hervor" in more than one method',
		]);
	});

	it("rejects two methods for one appliance", () => {
		const week = structuredClone(sampleWeek);
		const oven = chicken(week).methods[2];
		if (oven) oven.appliance = "stovetop";
		expect(messages(week)).toContain(
			'recipe "pollo-al-limon" has more than one method for appliance "stovetop"',
		);
	});

	it("a mise en place step names known ingredients and takes no share of them", () => {
		const week = structuredClone(sampleWeek);
		expect(Week.parse(week).recipes["pollo-al-limon"]?.methods[2]?.steps[0]?.prepares).toEqual([
			"pollo",
			"calabacin",
			"limon",
		]);
		chicken(week).methods[2]?.steps[0]?.prepares?.push("queso");
		expect(messages(week)).toEqual([
			'recipe "pollo-al-limon" method "horno" step "horno-preparar" prepares unknown ingredient "queso"',
		]);
	});

	it("a cooked mark may say which method, and an older one without it still parses", () => {
		const mark = {
			week_id: "2026-01-05",
			meal: "2026-01-05-comida",
			recipe: "pollo-al-limon",
			cooked: true,
			at: "2026-01-05T14:00:00Z",
		};
		expect(CookedMark.safeParse(mark).success).toBe(true);
		expect(CookedMark.parse({ ...mark, method: "horno" }).method).toBe("horno");
		expect(CookedMark.safeParse({ ...mark, method: "Horno" }).success).toBe(false);
	});
});

describe("Week dates and batches", () => {
	it("rejects a week_id that is not its first day", () => {
		expect(messages({ ...sampleWeek, week_id: "2026-01-04" })).toContain(
			'week_id must be the first day, "2026-01-05"',
		);
	});

	it("rejects days out of order", () => {
		const week = structuredClone(sampleWeek);
		week.days.reverse();
		expect(messages(week)).toContain("days must be in ascending date order, each date once");
	});

	it("rejects a dish from a batch that does not say when it was cooked", () => {
		const week = structuredClone(sampleWeek);
		delete week.days[0]?.meals[1]?.dishes[0]?.cooked_on;
		expect(messages(week)).toContain(
			'meal "2026-01-05-comida" dish "pollo-al-limon" is not cooked today and has no cooked_on',
		);
	});

	it("accepts the timestamp Python writes, with an offset", () => {
		expect(
			Week.safeParse({ ...sampleWeek, generated_at: "2026-01-03T18:00:00+00:00" }).success,
		).toBe(true);
	});
});

describe("Rating", () => {
	const rating = {
		week_id: "2026-01-05",
		recipe: "pollo-al-limon",
		date: "2026-01-05",
		at: "2026-01-05T14:00:00Z",
	};
	it("is one to five stars, whole", () => {
		for (const stars of [1, 3, 5])
			expect(Rating.safeParse({ ...rating, stars }).success).toBe(true);
		for (const stars of [0, 6, 3.5, "5", null]) {
			expect(Rating.safeParse({ ...rating, stars }).success).toBe(false);
		}
	});
	it("has no other scale: the old four-value `rating` is refused", () => {
		expect(Rating.safeParse({ ...rating, stars: 4, rating: "liked" }).success).toBe(false);
		expect(Rating.safeParse({ ...rating, rating: "liked" }).success).toBe(false);
	});
});

describe("write-backs", () => {
	it("a batch may carry only some kinds of write", () => {
		const swap = { week_id: "2026-01-05", meal: "a", shows: "b", at: "2026-01-05T14:00:00Z" };
		expect(WriteBatch.parse({ swaps: [swap] })).toMatchObject({ swaps: [swap], ticks: [] });
	});

	it("the pantry takes 0, which means it ran out, and no negative amount", () => {
		const item = { food_id: "arroz", name: "Arroz", at: "2026-01-05T14:00:00Z" };
		expect(PantryItem.safeParse({ ...item, amount: { value: 0, unit: "g" } }).success).toBe(true);
		expect(PantryItem.safeParse({ ...item, amount: { value: -1, unit: "g" } }).success).toBe(false);
	});
});

describe("receipts", () => {
	const line = { raw: "TOM TRITURADO" };

	it("a line needs only its text: the rest is unknown until read or corrected", () => {
		expect(Receipt.parse({ lines: [line] })).toEqual({
			chain: "",
			date: null,
			lines: [{ raw: "TOM TRITURADO", name: "", quantity: null, amount: null, food: true }],
		});
	});

	it("refuses a receipt with no lines, too many, or an amount that is not a quantity", () => {
		expect(Receipt.safeParse({ lines: [] }).success).toBe(false);
		const many = Array.from({ length: MAX_RECEIPT_LINES + 1 }, () => line);
		expect(Receipt.safeParse({ lines: many }).success).toBe(false);
		const priced = { ...line, amount: { value: 2, unit: "eur" } };
		expect(Receipt.safeParse({ lines: [priced] }).success).toBe(false);
		expect(Receipt.safeParse({ lines: [{ ...line, price: 1.2 }] }).success).toBe(false);
	});

	it("an alias names a product, or null for a line the cook leaves out", () => {
		const alias = { chain: "Mercadona", raw: "tom triturado", at: "2026-01-05T14:00:00Z" };
		const product = { food_id: "tomate-triturado", name: "Tomate triturado", unit: "g" };
		expect(ReceiptAlias.parse({ ...alias, product }).product).toEqual({
			...product,
			section: "",
			amount: null,
		});
		expect(ReceiptAlias.safeParse({ ...alias, product: null }).success).toBe(true);
		expect(ReceiptAlias.safeParse(alias).success).toBe(false);
		expect(ReceiptAlias.safeParse({ ...alias, raw: "", product: null }).success).toBe(false);
	});
});

describe("emitted JSON Schema", () => {
	it.each(Object.entries(jsonSchemas()))("schema/%s matches the contract", (name, schema) => {
		const onDisk = readFileSync(new URL(`../../schema/${name}`, import.meta.url), "utf8");
		expect(onDisk, "run `pnpm schema` and commit the result").toBe(serialise(schema));
	});
});
