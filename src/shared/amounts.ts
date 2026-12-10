import type { z } from "zod";
import type { Amount as AmountSchema } from "../contract/week.ts";

export type Amount = z.infer<typeof AmountSchema>;

const NBSP = " ";
const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/** The part of an ingredient one step uses, for the servings being cooked. */
export function scaleAmount(
	amount: Amount,
	fraction: number,
	servings: number,
	yields: number,
): Amount {
	return { ...amount, value: (amount.value * fraction * servings) / yields };
}

/**
 * A kitchen measure ("1,5 cda") scaled like any amount, in halves: as fine as a spoon gets. One
 * function for the ingredient list and the steps, so both show the same figure.
 */
export function formatHousehold(
	household: { value: number; unit: string },
	fraction: number,
	servings: number,
	yields: number,
): string {
	const scaled = (household.value * fraction * servings) / yields;
	const value = Math.max(0.5, Math.round(scaled * 2) / 2);
	return `${number.format(value)}${NBSP}${household.unit}`;
}

/**
 * An amount as a cook reads it: "150 g", "1,2 kg", "2", "1½". Rounded to what a kitchen scale
 * and a knife can do: 5 g steps from 50 g up, halves for counted things.
 */
export function formatAmount({ value, unit }: Amount): string {
	if (unit === "unit") {
		const halves = Math.max(1, Math.round(value * 2));
		const whole = Math.floor(halves / 2);
		return `${whole || ""}${halves % 2 ? "½" : ""}`;
	}
	const rounded = value >= 50 ? Math.round(value / 5) * 5 : Math.max(1, Math.round(value));
	if (rounded >= 1000) return `${number.format(rounded / 1000)}${NBSP}${unit === "g" ? "kg" : "l"}`;
	return `${rounded}${NBSP}${unit}`;
}
