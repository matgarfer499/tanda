/**
 * The number on the icon counts the week's lines still to buy. A shop confirmed from a ticket
 * used to leave every line counted (the owner saw all 32 of his week): the lines its foods
 * cover are now ticked, so the count drops by them.
 */
import { describe, expect, it } from "vitest";
import { sampleWeek } from "@/contract/fixtures/sample-week";
import { Week } from "@/contract/week";
import { toBuy } from "@/shared/data/push";
import { boughtLines } from "./receipt";

const week = Week.parse(sampleWeek);
const ids = (food: string) =>
	week.shopping.filter((line) => line.food_id === food).map((l) => l.id);

describe("the pending count against the synthetic week", () => {
	it("counts every line before anything is ticked", () => {
		expect(toBuy(week.shopping, () => undefined)).toBe(week.shopping.length);
	});

	it("drops by the lines a confirmed ticket bought, and leaves the rest", () => {
		const ticks = new Map<string, { checked: boolean; bought?: boolean }>();
		// Already in the trolley before the ticket: not ticked twice.
		for (const id of ids("cebolla")) ticks.set(id, { checked: true });
		const tick = (item: string) => ticks.get(item);
		const before = toBuy(week.shopping, tick);

		// The ticket brought onions, lentils and something the week does not buy.
		const items = boughtLines(week.shopping, ["cebolla", "lentejas-pardinas", "chocolate"], tick);
		expect(items).toEqual(ids("lentejas-pardinas"));
		for (const id of items) ticks.set(id, { checked: true });

		expect(toBuy(week.shopping, tick)).toBe(before - ids("lentejas-pardinas").length);
	});

	it("ticks nothing for a ticket with none of the week's foods", () => {
		expect(boughtLines(week.shopping, ["chocolate"], () => undefined)).toEqual([]);
	});
});
