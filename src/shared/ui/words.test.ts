import { expect, it } from "vitest";
import { lowerFirst, plural, servingsLabel } from "./words.ts";

it("pluralises with a no-break space", () => {
	expect(plural(1, "producto", "productos")).toBe("1 producto");
	expect(plural(3, "producto", "productos")).toBe("3 productos");
});

it("counts servings with the right plural", () => {
	expect(servingsLabel(1)).toBe("1 ración");
	expect(servingsLabel(6)).toBe("6 raciones");
});

it("lowers only the first letter", () => {
	expect(lowerFirst("Lentejas de Ana")).toBe("lentejas de Ana");
});
