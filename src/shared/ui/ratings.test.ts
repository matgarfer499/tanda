import { describe, expect, it } from "vitest";
import { starDelay, starName, starsLabel } from "./ratings.ts";

describe("stars", () => {
	it("names each value, and asks for one when there is none", () => {
		expect([1, 2, 3, 4, 5].map(starsLabel)).toEqual([
			"No repetir",
			"Flojo",
			"Correcto",
			"Bueno",
			"Excelente",
		]);
		expect(starsLabel(undefined)).toBe("Toca una estrella");
		expect(starName(3)).toBe("3 de 5 estrellas");
	});

	it("fills new stars in turn from the first new one, and empties from the top", () => {
		expect([1, 2, 3, 4, 5].map((s) => starDelay(s, 0, 3))).toEqual([0, 60, 120, 0, 0]);
		expect([1, 2, 3, 4, 5].map((s) => starDelay(s, 3, 5))).toEqual([0, 0, 0, 0, 60]);
		expect([1, 2, 3, 4, 5].map((s) => starDelay(s, 5, 2))).toEqual([0, 0, 80, 40, 0]);
	});
});
