import { expect, it } from "vitest";
import { dishSearch } from "./search.ts";

it("keeps what is of the right kind and drops the rest", () => {
	expect(dishSearch({ week: "2035-12-24", meal: "wed-dinner", servings: "6", step: 0 })).toEqual({
		week: "2035-12-24",
		meal: "wed-dinner",
		servings: 6,
		step: 0,
	});
	// The week goes into an API path.
	expect(dishSearch({ week: "../pantry", servings: 0, step: -1, method: "" })).toEqual({});
});
