import { describe, expect, it, vi } from "vitest";

// week.ts (imported by photos.ts) reads localStorage as its modules load.
vi.hoisted(() => {
	const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} };
	Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
});

import { sampleWeek } from "../../contract/fixtures/sample-week.ts";
import { Week } from "../../contract/week.ts";
import { imageKey, imagePlan } from "./photos.ts";

const week = Week.parse(sampleWeek);
const recipesOf = (date: string) =>
	week.days
		.find((day) => day.date === date)
		?.meals.flatMap((meal) => meal.dishes.map((dish) => dish.recipe)) ?? [];
const every = [
	...new Set(week.days.flatMap((d) => d.meals.flatMap((m) => m.dishes.map((x) => x.recipe)))),
];
const upload = (recipe: string) => ({ recipe, at: "2026-01-01T00:00:00.000Z" });

describe("imagePlan", () => {
	const wednesday = week.days[2]?.date ?? "";

	it("fetches today's dishes first, then the days after, then the days gone by", () => {
		const { fetch } = imagePlan({
			weeks: [week],
			today: wednesday,
			uploads: every.map(upload),
			own: [],
		});
		const order = fetch.map((job) => job.recipe);
		expect(new Set(order).size).toBe(order.length);
		expect(order.slice(0, recipesOf(wednesday).length)).toEqual(recipesOf(wednesday));
		const onlyBefore = every.filter(
			(recipe) =>
				week.days
					.slice(0, 2)
					.some((d) => d.meals.some((m) => m.dishes.some((x) => x.recipe === recipe))) &&
				!week.days
					.slice(2)
					.some((d) => d.meals.some((m) => m.dishes.some((x) => x.recipe === recipe))),
		);
		for (const recipe of onlyBefore) {
			const lastAhead = Math.max(
				...week.days
					.slice(2)
					.flatMap((d) => d.meals.flatMap((m) => m.dishes.map((x) => order.indexOf(x.recipe)))),
			);
			expect(order.indexOf(recipe)).toBeGreaterThan(lastAhead);
		}
	});

	it("asks only for recipes that have an upload, and not for those with the cook's own photo", () => {
		const [first, second] = every;
		if (!first || !second) throw new Error("the sample week has dishes");
		const { fetch, keep } = imagePlan({
			weeks: [week],
			today: wednesday,
			uploads: [upload(first), upload(second), upload("not-in-the-week")],
			own: [second],
		});
		expect(fetch.map((job) => job.recipe)).toEqual([first]);
		// The own photo's upload stays kept (it is of this week); the other week's is dropped.
		expect(keep).toEqual(
			new Set([imageKey(first, upload(first).at), imageKey(second, upload(second).at)]),
		);
	});

	it("keeps only the upload that is current: a replaced one is not wanted", () => {
		const [first] = every;
		if (!first) throw new Error("the sample week has dishes");
		const { keep } = imagePlan({
			weeks: [week],
			today: wednesday,
			uploads: [{ recipe: first, at: "2026-02-02T00:00:00.000Z" }],
			own: [],
		});
		expect(keep.has(imageKey(first, "2026-01-01T00:00:00.000Z"))).toBe(false);
		expect(keep.has(imageKey(first, "2026-02-02T00:00:00.000Z"))).toBe(true);
	});
});
