/** What a step shows, as plain functions of the published step: titles, heat in words, amounts. */
import type { Ingredient, Step, Utensil } from "@/contract/week";
import { formatAmount, scaleAmount } from "@/shared/amounts";
import type { HeatLevel } from "@/shared/icons";

const NBSP = " ";

/** A step's name: its title, else its section, else the plain act of putting things together. */
export const stepTitle = (step: Step) => step.title ?? step.section ?? "Montar";

const HEAT_LEVEL: Record<NonNullable<Step["heat"]>, HeatLevel> = {
	off: 0,
	low: 1,
	"medium-low": 2,
	medium: 3,
	"medium-high": 4,
	high: 5,
};

const HEAT_WORDS: Record<NonNullable<Step["heat"]>, string> = {
	off: "Fuera del fuego",
	low: "Fuego bajo",
	"medium-low": "Fuego medio-bajo",
	medium: "Fuego medio",
	"medium-high": "Fuego medio-alto",
	high: "Fuego alto",
};

export const UTENSIL_NAMES: Record<Utensil, string> = {
	pot: "Olla",
	pan: "Sartén",
	oven: "Horno",
	"air-fryer": "Freidora de aire",
	microwave: "Microondas",
	thermomix: "Thermomix",
	bowl: "Bol",
};

/** The cook's name for the utensil, else a Spanish one. */
export const utensilName = (step: Step) => step.utensil_name ?? UTENSIL_NAMES[step.utensil];

/** The hob drawings have flames; the rest of the utensils do not. */
export const onHob = (step: Step) => step.utensil === "pot" || step.utensil === "pan";

/** The hob's heat as the flame and the pips draw it: 0 off, 5 full. */
export const heatLevel = (step: Step): HeatLevel =>
	onHob(step) && step.heat ? HEAT_LEVEL[step.heat] : 0;

/** The heat in words: "Fuego medio-bajo", "Horno a 200 °C", the Thermomix program, "Sin fuego". */
export function heatWords(step: Step): string {
	if (step.program) return step.program;
	if (step.power) return `Microondas a${NBSP}${step.power}`;
	if (step.temp_c) {
		const name = step.utensil === "air-fryer" ? "Freidora" : "Horno";
		return `${name} a${NBSP}${step.temp_c}${NBSP}°C`;
	}
	return step.heat ? HEAT_WORDS[step.heat] : "Sin fuego";
}

/** The vessel is lit: there is heat, a temperature, a program or a running timer. */
export function isHot(step: Step, timerRunning: boolean): boolean {
	const heated = Boolean(step.heat && step.heat !== "off");
	return heated || Boolean(step.temp_c || step.program || step.power) || timerRunning;
}

const PARTS: [number, string][] = [
	[1 / 2, "la mitad"],
	[1 / 3, "un tercio"],
	[2 / 3, "dos tercios"],
	[1 / 4, "un cuarto"],
	[3 / 4, "tres cuartos"],
	[1 / 5, "un quinto"],
	[2 / 5, "dos quintos"],
	[3 / 5, "tres quintos"],
	[4 / 5, "cuatro quintos"],
];

/** "la mitad", "un tercio" for the share of an ingredient a step takes; nothing for all of it. */
export function fractionHint(fraction: number): string | undefined {
	if (fraction >= 0.995) return undefined;
	const found = PARTS.find(([part]) => Math.abs(part - fraction) < 0.012);
	return found?.[1] ?? `el${NBSP}${Math.round(fraction * 100)}${NBSP}%`;
}

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

export type UseRow = {
	/** The ingredient's id: the row's key and what is ticked. */
	id: string;
	food: string;
	hint: string | undefined;
	amount: string;
};

/**
 * What a step uses, with each amount for the servings being cooked:
 * `ingredient.amount × fraction × servings / yields`. Free seasoning shows its kitchen measure
 * scaled the same way, or "al gusto".
 */
export function stepRows(
	step: Step,
	ingredients: Ingredient[],
	servings: number,
	yields: number,
): UseRow[] {
	const byId = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
	return step.uses.flatMap((use) => {
		const ingredient = byId.get(use.ingredient);
		if (!ingredient) return [];
		const scale = (use.fraction * servings) / yields;
		const amount = ingredient.amount
			? formatAmount(scaleAmount(ingredient.amount, use.fraction, servings, yields))
			: ingredient.household
				? `${decimal.format(ingredient.household.value * scale)}${NBSP}${ingredient.household.unit}`
				: "al gusto";
		return [{ id: ingredient.id, food: ingredient.food, hint: fractionHint(use.fraction), amount }];
	});
}

/** "1 ración", "6 raciones". */
export const servingsLabel = (n: number) => `${n}${NBSP}${n === 1 ? "ración" : "raciones"}`;
