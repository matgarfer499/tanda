/** Pure logic of the recipe screen: what the cook reads, as words and numbers. No DOM. */
import type { Ingredient, Method, Recipe, Step, Utensil } from "../../contract/week.ts";
import { formatAmount, scaleAmount } from "../../shared/amounts.ts";

const NBSP = " ";
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;

export const clampServings = (n: number) =>
	Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(n)));

/** The method the URL names, else the recipe's first. */
export function pickMethod(recipe: Recipe, id: string | undefined): Method {
	const first = recipe.methods[0];
	if (!first) throw new Error("a recipe has at least one method");
	return recipe.methods.find((method) => method.id === id) ?? first;
}

export const plural = (n: number, one: string, many: string) =>
	`${n}${NBSP}${n === 1 ? one : many}`;

/** "55 min, 20 de trabajo", or "Se monta en 10 min" for a dish that is assembled. */
export function timeLine(method: Method): string {
	return method.appliance === "none"
		? `Se monta en ${method.minutes_total}${NBSP}min`
		: `${method.minutes_total}${NBSP}min, ${method.minutes_active} de trabajo`;
}

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/**
 * What an ingredient weighs or counts for `servings`: its amount scaled the one way every
 * quantity is, or for free seasoning its kitchen measure ("1,5 cda"), or "al gusto".
 */
export function ingredientAmount(ingredient: Ingredient, servings: number, yields: number): string {
	if (ingredient.amount) return formatAmount(scaleAmount(ingredient.amount, 1, servings, yields));
	if (ingredient.household) {
		// Halves are as fine as a spoon gets.
		const scaled = (ingredient.household.value * servings) / yields;
		const value = Math.max(0.5, Math.round(scaled * 2) / 2);
		return `${decimal.format(value)}${NBSP}${ingredient.household.unit}`;
	}
	return "al gusto";
}

/** Ingredients in the order published, grouped by `group`; the ungrouped come first, untitled. */
export function groupIngredients(
	ingredients: Ingredient[],
): { title?: string; items: Ingredient[] }[] {
	const groups = new Map<string | undefined, Ingredient[]>();
	for (const ingredient of ingredients) {
		groups.set(ingredient.group, [...(groups.get(ingredient.group) ?? []), ingredient]);
	}
	const entries = [...groups.entries()].map(([title, items]) => ({
		...(title ? { title } : {}),
		items,
	}));
	return [...entries.filter((entry) => !entry.title), ...entries.filter((entry) => entry.title)];
}

/** "8–10 min", "20 s": one unit for both ends, taken from the lower one. */
export function duration(seconds: number, max?: number): string {
	const [per, unit] = seconds < 60 ? [1, "s"] : [60, "min"];
	const low = Math.round(seconds / per);
	const high = Math.round((max ?? seconds) / per);
	return `${low === high ? low : `${low}–${high}`}${NBSP}${unit}`;
}

const HEAT: Record<NonNullable<Step["heat"]>, string> = {
	off: "Fuera del fuego",
	low: "Fuego bajo",
	"medium-low": "Fuego medio-bajo",
	medium: "Fuego medio",
	"medium-high": "Fuego medio-alto",
	high: "Fuego alto",
};

/** Flame level 0 to 5 for the heat on the hob. */
export const HEAT_LEVEL: Record<NonNullable<Step["heat"]>, 0 | 1 | 2 | 3 | 4 | 5> = {
	off: 0,
	low: 1,
	"medium-low": 2,
	medium: 3,
	"medium-high": 4,
	high: 5,
};

const UTENSIL_NAME: Record<Utensil, string> = {
	pot: "Olla",
	pan: "Sartén",
	oven: "Horno",
	"air-fryer": "Freidora de aire",
	microwave: "Microondas",
	thermomix: "Thermomix",
	bowl: "Bol",
};

/** The step as the outline says it: how it is heated, then how long each timer runs. */
export function stepDetail(step: Step): string {
	const how =
		(step.heat && HEAT[step.heat]) ||
		[step.temp_c ? `${step.temp_c}${NBSP}°C` : "", step.program ?? "", step.power ?? ""]
			.filter(Boolean)
			.join(", ") ||
		step.utensil_name ||
		UTENSIL_NAME[step.utensil];
	const timers = step.timers.map((timer) => duration(timer.seconds, timer.max_seconds));
	return [how, ...(timers.length ? [timers.join(" + ")] : [])].join(", ");
}

const VESSELS: [RegExp, Utensil][] = [
	[/(?<!\p{L})(olla|cazo|cacerola)/iu, "pot"],
	[/(?<!\p{L})sart[eé]n/iu, "pan"],
	[/(?<!\p{L})horno/iu, "oven"],
	[/(?<!\p{L})freidora/iu, "air-fryer"],
	[/(?<!\p{L})microondas/iu, "microwave"],
	[/(?<!\p{L})thermomix/iu, "thermomix"],
];

/** The drawing for a piece of equipment when its name says which vessel it is. */
export const vesselOf = (name: string): Utensil | undefined =>
	VESSELS.find(([word]) => word.test(name))?.[1];

export const KEEP: Record<NonNullable<Recipe["storage"]>["keep"], string> = {
	fridge: "Nevera",
	freeze: "Congelador",
	"fridge-or-freeze": "Nevera o congelador",
	no: "No se guarda",
};

/** A published nutrition value in grams, as given. */
export const grams = (value: number) => `${decimal.format(value)}${NBSP}g`;
