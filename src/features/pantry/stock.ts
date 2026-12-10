import type { Ingredient, Week } from "@/contract/week";
import type { PantryItem } from "@/contract/write-back";
import type { Amount } from "@/shared/amounts";

export type Unit = Amount["unit"];
export type Stock = Omit<PantryItem, "at">;

/** What a minus or a plus changes: a pinch is 50, a counted thing is 1. */
export const STEP: Record<Unit, number> = { g: 50, ml: 50, unit: 1 };

/** One tap of plus or minus. At or below one step, minus takes it all: it ran out. */
export function stepAmount(amount: Amount, direction: 1 | -1): Amount {
	const step = STEP[amount.unit];
	const value =
		direction === 1 ? amount.value + step : amount.value <= step ? 0 : amount.value - step;
	return { ...amount, value };
}

/** Lowercase, no accents: what two spellings of a name are compared by. */
export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The id of a food the app has not met: its name as a slug, at most 64 characters. */
export function foodId(name: string): string {
	return plain(name)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+/, "")
		.slice(0, 64)
		.replace(/-+$/, "");
}

/** The section of a product put in by hand, and of any item the shop did not name. */
export const BY_HAND = "Añadido a mano";
export const OTHER = "Otros";

export type Section = { section: string; items: Stock[] };

/** The pantry by section, sections and items in alphabetical order, unnamed sections last. */
export function groupStock(items: Stock[]): Section[] {
	const by = new Map<string, Stock[]>();
	for (const item of items) by.set(item.section, [...(by.get(item.section) ?? []), item]);
	const byName = (a: string, b: string) => a.localeCompare(b, "es");
	return [...by]
		.sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : byName(a, b)))
		.map(([section, group]) => ({
			section: section || OTHER,
			items: [...group].sort((a, b) => byName(a.name, b.name)),
		}));
}

/**
 * What the dish needs that is not at home, by food: free seasoning (no amount) is never
 * missing. `total` counts the foods the dish names.
 */
export function missingFor(ingredients: Ingredient[], has: (foodId: string) => boolean) {
	const foods = new Map(ingredients.map((ingredient) => [ingredient.food_id, ingredient]));
	const missing = [...foods.values()].filter(
		(ingredient) => ingredient.amount !== null && !has(ingredient.food_id),
	);
	return { total: foods.size, missing };
}

/** A product the cook can pick when adding to the pantry. */
export type Known = { food_id: string; name: string; section: string; unit: Unit };

/** "Huevos (docena)" is the food "Huevos": what is in brackets says how it is sold. */
const foodName = (line: string) => line.replace(/\s*\(.*\)$/, "").trim();

/**
 * Every food the app has seen: in the pantry, on the shopping list and in the week's
 * ingredients (named as the pantry names them), one per id, with the unit and section it usually comes in.
 */
export function knownProducts(week: Week, pantry: Stock[]): Known[] {
	const known = new Map<string, Known>();
	const add = (item: Known) => {
		if (!known.has(item.food_id)) known.set(item.food_id, item);
	};
	const shelf = new Map(week.shopping.map((line) => [line.food_id, line.section]));
	for (const item of pantry) {
		add({
			food_id: item.food_id,
			name: item.name,
			section: item.section || (shelf.get(item.food_id) ?? ""),
			unit: item.amount.unit,
		});
	}
	for (const line of week.shopping) {
		add({
			food_id: line.food_id,
			name: foodName(line.line),
			section: line.section,
			unit: line.amount?.unit ?? "unit",
		});
	}
	for (const recipe of Object.values(week.recipes)) {
		for (const method of recipe.methods) {
			for (const ingredient of method.ingredients) {
				add({
					food_id: ingredient.food_id,
					name: ingredient.food,
					section: shelf.get(ingredient.food_id) ?? "",
					unit: ingredient.amount?.unit ?? "unit",
				});
			}
		}
	}
	return [...known.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Known products whose name contains what was typed, the ones that start with it first. */
export function suggest(known: Known[], typed: string, limit = 5): Known[] {
	const query = plain(typed.trim());
	if (!query) return [];
	const rank = (item: Known) => {
		const name = plain(item.name);
		return name.startsWith(query) ? 0 : name.includes(query) ? 1 : 2;
	};
	return known
		.filter((item) => rank(item) < 2)
		.sort((a, b) => rank(a) - rank(b))
		.slice(0, limit);
}

/** What a typed name is: a product already known, or a new one under a slug of its name. */
export function resolveProduct(
	known: Known[],
	typed: string,
): Pick<Known, "food_id" | "name"> | null {
	const name = typed.trim().replace(/\s+/g, " ").slice(0, 80);
	const id = foodId(name);
	if (!id) return null;
	const same = known.find((item) => plain(item.name) === plain(name) || item.food_id === id);
	return same ? { food_id: same.food_id, name: same.name } : { food_id: id, name };
}

/** "1,5" and "1.5" both mean one and a half; anything else that is not a positive number is null. */
export function parseAmount(text: string): number | null {
	const value = Number(text.trim().replace(",", "."));
	return Number.isFinite(value) && value > 0 ? value : null;
}

/** The pantry line for an addition: on top of what is there when food and unit match. */
export function addTo(
	pantry: Stock[],
	known: Known[],
	product: Pick<Known, "food_id" | "name">,
	amount: Amount,
): Stock {
	const there = pantry.find(
		(item) => item.food_id === product.food_id && item.amount.unit === amount.unit,
	);
	const sameFood = pantry.find((item) => item.food_id === product.food_id);
	const section =
		there?.section ??
		sameFood?.section ??
		known.find((item) => item.food_id === product.food_id)?.section ??
		"";
	return {
		food_id: product.food_id,
		name: there?.name ?? sameFood?.name ?? product.name,
		section: section || BY_HAND,
		amount: { unit: amount.unit, value: (there?.amount.value ?? 0) + amount.value },
	};
}
