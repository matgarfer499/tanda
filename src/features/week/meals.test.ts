import { describe, expect, it, vi } from "vitest";

// The data layer reads localStorage as it loads, so the stand-in has to exist before the imports.
vi.hoisted(() => {
	const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} };
	Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
});

import { sampleWeek } from "../../contract/fixtures/sample-week.ts";
import { Week } from "../../contract/week.ts";
import { applySwaps } from "../../shared/data/week.ts";
import {
	cookedOn,
	dayName,
	describeMeal,
	mealToCook,
	originOf,
	plain,
	routineMeals,
	swapOptions,
	weekLabel,
	weekRange,
} from "./meals.ts";

const week = Week.parse(sampleWeek);
const wednesday = week.days[2];
if (!wednesday) throw new Error("no Wednesday");
const lines = (day = wednesday) => day.meals.map((meal) => describeMeal(meal, week.recipes));

describe("describeMeal", () => {
	it("reads a dish made today as cook, one that needs no heat as assemble", () => {
		const [breakfast, , dinner] = lines();
		expect(dinner?.kind).toBe("cook");
		expect(breakfast?.kind).toBe("assemble");
	});

	it("reads a batch dish as batch, with the day it was cooked", () => {
		const lunch = lines()[1];
		expect(lunch?.kind).toBe("batch");
		expect(lunch?.cookedOn && cookedOn(lunch.cookedOn)).toBe("del dom 4");
	});

	it("reads an eat-out meal as out", () => {
		const saturday = week.days[5];
		expect(saturday && lines(saturday)[1]?.kind).toBe("out");
	});
});

describe("mealToCook", () => {
	it("is the lentils dinner on Wednesday and nothing on a day of batch dishes", () => {
		expect(mealToCook(lines())?.title).toBe("Lentejas estofadas con verduras");
		const thursday = week.days[3];
		expect(thursday && mealToCook(lines(thursday))).toBeUndefined();
	});
});

describe("routineMeals", () => {
	it("finds the meal that is the same all week", () => {
		expect([...routineMeals(week.days, week.recipes)]).toEqual(["Desayuno"]);
	});
});

describe("swapOptions", () => {
	const dinner = wednesday.meals[2]?.id ?? "";

	it("offers the same slot on the other days from today on", () => {
		const options = swapOptions(week.days, dinner, wednesday.date);
		expect(options.map((option) => option.day.date)).toEqual([
			"2026-01-08",
			"2026-01-09",
			"2026-01-10",
			"2026-01-11",
		]);
		expect(options.every((option) => option.meal.meal === "Cena")).toBe(true);
	});

	it("does not offer past days", () => {
		const options = swapOptions(week.days, dinner, "2026-01-10");
		expect(options.map((option) => option.day.date)).toEqual(["2026-01-10", "2026-01-11"]);
	});
});

describe("originOf", () => {
	it("tells where a swapped slot's dishes came from", () => {
		const dinner = wednesday.meals[2];
		const other = week.days[3]?.meals[2];
		if (!dinner || !other) throw new Error("no dinners");
		const swapped = applySwaps(week.days, [
			{ week_id: week.week_id, meal: dinner.id, shows: other.id, at: "2026-01-07T19:00:00Z" },
			{ week_id: week.week_id, meal: other.id, shows: dinner.id, at: "2026-01-07T19:00:00Z" },
		]);
		const slot = swapped[2]?.meals[2];
		const elsewhere = swapped[3]?.meals[2];
		expect(slot && originOf(slot, week.days)).toBe(other.id);
		expect(elsewhere && originOf(elsewhere, week.days)).toBe(dinner.id);
		expect(originOf(wednesday.meals[1] ?? dinner, week.days)).toBe(wednesday.meals[1]?.id);
	});
});

describe("words", () => {
	it("names the day and the week in Spanish", () => {
		expect(dayName("2026-01-07")).toBe("Miércoles");
		expect(weekRange(week.days)).toBe("Del 5 al 11 de enero");
	});

	it("names a published week by its id alone, with the year only when it is not this one", () => {
		expect(weekLabel("2026-01-05", "2026-01-07")).toBe("Del 5 al 11 de enero");
		expect(weekLabel("2035-12-24", "2026-12-14")).toBe("Del 24 al 30 de diciembre de 2035");
	});

	it("does not group four-digit numbers", () => {
		expect(plain(2395)).toBe("2395");
		expect(plain(12400)).toBe("12400");
	});
});
