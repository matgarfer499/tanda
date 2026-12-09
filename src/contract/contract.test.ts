import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleWeek } from "./fixtures/sample-week.ts";
import { jsonSchemas, serialise } from "./json-schema.ts";
import { Week } from "./week.ts";
import { Rating } from "./write-back.ts";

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
		const dish = week.days[0]?.meals[0]?.dishes[0];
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
			amount: { value: 30, unit: "g" },
		});
		expect(messages(week)).toContain(
			'recipe "tortilla-de-calabacin" method "sarten" uses 0 of ingredient "queso", expected 1',
		);
	});

	it("rejects two meals with the same id, which write-backs key on", () => {
		const week = structuredClone(sampleWeek);
		const [first, second] = week.days[0]?.meals ?? [];
		if (first && second) second.id = first.id;
		expect(messages(week)).toContain('meal id "2026-01-05-comida" is used more than once');
	});
});

describe("Rating", () => {
	it("uses the coach's rating scale", () => {
		const rating = {
			week_id: "2026-01-05",
			recipe: "pollo-al-limon",
			date: "2026-01-05",
			at: "2026-01-05T14:00:00Z",
		};
		expect(Rating.safeParse({ ...rating, rating: "loved" }).success).toBe(true);
		expect(Rating.safeParse({ ...rating, rating: "5" }).success).toBe(false);
	});
});

describe("emitted JSON Schema", () => {
	it.each(Object.entries(jsonSchemas()))("schema/%s matches the contract", (name, schema) => {
		const onDisk = readFileSync(new URL(`../../schema/${name}`, import.meta.url), "utf8");
		expect(onDisk, "run `pnpm schema` and commit the result").toBe(serialise(schema));
	});
});
