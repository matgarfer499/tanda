import { describe, expect, it } from "vitest";
import { toBuy } from "./push.ts";

describe("toBuy", () => {
	const lines = ["cebolla", "arroz", "lentejas", "limon"].map((id) => ({ id }));
	const ticks: Record<string, { checked: boolean; bought?: boolean }> = {
		// In the trolley.
		cebolla: { checked: true },
		// Taken home by "Finalizar compra".
		arroz: { checked: true, bought: true },
		// Ticked and unticked again: still to buy.
		lentejas: { checked: false },
	};
	const tick = (item: string) => ticks[item];

	it("counts the lines neither ticked nor taken home", () => {
		expect(toBuy(lines, tick)).toBe(2);
	});

	it("is the whole list before anything is ticked, and 0 for no list", () => {
		expect(toBuy(lines, () => undefined)).toBe(4);
		expect(toBuy([], tick)).toBe(0);
	});
});
