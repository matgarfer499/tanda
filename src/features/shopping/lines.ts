import type { ShoppingItem } from "@/contract/week";
import { formatAmount } from "@/shared/amounts";

const NBSP = "\u00a0";

export type Aisle = { section: string; lines: ShoppingItem[] };
export type Chain = { chain: string; aisles: Aisle[] };

/** "3 productos", "1 producto": the number and its noun held together. */
export const plural = (n: number, one: string, many: string) =>
	`${n}${NBSP}${n === 1 ? one : many}`;

/** The lines by shop and by section, each in the order the publisher wrote them. */
export function groupShopping(lines: ShoppingItem[]): Chain[] {
	const chains = new Map<string, Map<string, ShoppingItem[]>>();
	for (const line of lines) {
		const sections = chains.get(line.chain) ?? new Map<string, ShoppingItem[]>();
		chains.set(line.chain, sections);
		sections.set(line.section, [...(sections.get(line.section) ?? []), line]);
	}
	return [...chains].map(([chain, sections]) => ({
		chain,
		aisles: [...sections].map(([section, group]) => ({ section, lines: group })),
	}));
}

/** What to buy: the amount, or the packs when the line has no amount ("2 paquetes"). */
export function lineAmount(line: ShoppingItem): string {
	if (line.amount) return formatAmount(line.amount);
	if (line.packs) return plural(line.packs, "paquete", "paquetes");
	return "";
}

/** Lines not yet ticked. */
export const countLeft = (lines: ShoppingItem[], ticked: (id: string) => boolean) =>
	lines.filter((line) => !ticked(line.id)).length;
