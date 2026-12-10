import { expect, it } from "vitest";
import { sampleWeek } from "@/contract/fixtures/sample-week";
import { Week } from "@/contract/week";
import { tonightsDish } from "./tonight";

const week = Week.parse(sampleWeek);
const wednesday = week.days[2]?.date ?? "";

it("picks the first dish cooked today, not the assembled breakfast or the batch lunch", () => {
	const tonight = tonightsDish(week.days, week.recipes, wednesday);
	expect(tonight?.meal.meal).toBe("Cena");
	expect(tonight?.dish.recipe).toBe("lentejas-con-verduras");
});

it("is null on a date outside the week", () => {
	expect(tonightsDish(week.days, week.recipes, "1999-01-01")).toBeNull();
});
