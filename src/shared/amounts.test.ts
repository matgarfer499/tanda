import { expect, it } from "vitest";
import { formatAmount, scaleAmount } from "./amounts.ts";

it("scales a split ingredient by servings", () => {
	// Half of 200 g, cooking 2 of the 4 servings the recipe is written for.
	expect(scaleAmount({ value: 200, unit: "g" }, 0.5, 2, 4)).toEqual({ value: 50, unit: "g" });
});

it.each([
	[{ value: 148, unit: "g" }, "150 g"],
	[{ value: 12.4, unit: "g" }, "12 g"],
	[{ value: 0.2, unit: "g" }, "1 g"],
	[{ value: 1250, unit: "g" }, "1,3 kg"],
	[{ value: 1500, unit: "ml" }, "1,5 l"],
	[{ value: 2, unit: "unit" }, "2"],
	[{ value: 1.5, unit: "unit" }, "1½"],
	[{ value: 0.5, unit: "unit" }, "½"],
	[{ value: 0.1, unit: "unit" }, "½"],
] as const)("formats %o as %s", (amount, text) => {
	expect(formatAmount(amount)).toBe(text);
});
