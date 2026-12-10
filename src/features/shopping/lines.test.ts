import { describe, expect, it } from "vitest";
import type { ShoppingItem } from "@/contract/week";
import { countLeft, groupShopping, lineAmount, plural } from "./lines";

const line = (id: string, chain: string, section: string, extra: Partial<ShoppingItem> = {}) =>
	({ id, chain, section, line: id, food_id: id, recipes: [], ...extra }) as ShoppingItem;

describe("groupShopping", () => {
	it("keeps the published order of chains, sections and lines", () => {
		const groups = groupShopping([
			line("a", "Mercadona", "Fruta"),
			line("b", "Lidl", "Pan"),
			line("c", "Mercadona", "Pescadería"),
			line("d", "Mercadona", "Fruta"),
		]);
		expect(groups.map((g) => g.chain)).toEqual(["Mercadona", "Lidl"]);
		expect(groups[0]?.aisles.map((a) => a.section)).toEqual(["Fruta", "Pescadería"]);
		expect(groups[0]?.aisles[0]?.lines.map((l) => l.id)).toEqual(["a", "d"]);
	});

	it("gives nothing for no lines", () => {
		expect(groupShopping([])).toEqual([]);
	});
});

describe("lineAmount", () => {
	it("prints the amount", () => {
		expect(lineAmount(line("a", "x", "y", { amount: { value: 300, unit: "g" } }))).toBe("300 g");
	});
	it("falls back to the packs", () => {
		expect(lineAmount(line("a", "x", "y", { packs: 2 }))).toBe("2 paquetes");
		expect(lineAmount(line("a", "x", "y", { packs: 1 }))).toBe("1 paquete");
	});
	it("is empty with neither", () => {
		expect(lineAmount(line("a", "x", "y"))).toBe("");
	});
});

it("counts what is left", () => {
	const lines = [line("a", "x", "y"), line("b", "x", "y"), line("c", "x", "y")];
	expect(countLeft(lines, (id) => id === "b")).toBe(2);
});

it("pluralises with a no-break space", () => {
	expect(plural(1, "producto", "productos")).toBe("1 producto");
	expect(plural(3, "producto", "productos")).toBe("3 productos");
});
