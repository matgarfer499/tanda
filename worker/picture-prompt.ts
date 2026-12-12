/**
 * What the picture model is told about a dish. A Spanish title alone gives flux too little, so the
 * prompt is built from the recipe: a small text model writes one English sentence of what the
 * dish looks like served (from `describeInput`), and `picturePrompt` wraps it as a photograph.
 * Pure functions: the model calls live in `images.ts`.
 */
import type { Recipe } from "../src/contract/week.ts";

const MAIN = 5;
/** Water, salt and oil are in every recipe and in no picture. */
const NOT_VISIBLE = /^(agua|sal|aceite)(-|$)/;
// shortcut: an "unit" (an egg, a lemon) weighs 60 g, whatever it is; a better table when it misorders.
const UNIT_GRAMS = 60;

/** The foods that make up most of the dish, heaviest first, as the recipe names them. */
export function mainIngredients(recipe: Recipe): string[] {
	const method = recipe.methods[0];
	if (!method) return [];
	return method.ingredients
		.flatMap((i) =>
			i.amount && !NOT_VISIBLE.test(i.food_id)
				? [{ food: i.food, weight: i.amount.value * (i.amount.unit === "unit" ? UNIT_GRAMS : 1) }]
				: [],
		)
		.sort((a, b) => b.weight - a.weight)
		.slice(0, MAIN)
		.map((i) => i.food);
}

/** What the text model reads to describe the dish: Spanish names in, one English sentence out. */
export function describeInput(title: string, recipe: Recipe | null): string {
	const method = recipe?.methods[0];
	return [
		`Dish: ${title}`,
		...(recipe ? [`Main ingredients: ${mainIngredients(recipe).join(", ")}`] : []),
		...(method ? [`Cooked with: ${method.label} (${method.appliance})`] : []),
	].join("\n");
}

export const DESCRIBE_SYSTEM =
	"You describe a home-cooked dish for a food photographer. Answer with one English sentence of at most 40 words: what the finished dish is, its main ingredients, and how it is served (the vessel and what it comes with), as a cook in Spain would serve it. The names are Spanish: translate the meaning, never the words. No intro, no quotes.";

/** One line, with no quotes: whatever else the model says is dropped. Null when there is none. */
export function cleanDescription(answer: unknown): string | null {
	if (typeof answer !== "string") return null;
	const line = answer
		.replace(/["“”]/g, "")
		.trim()
		.split("\n")[0]
		?.trim()
		.slice(0, 400)
		.replace(/[.\s]+$/, "");
	return line || null;
}

/** The text for flux: the description when the model gave one, else the title and ingredients. */
export function picturePrompt(title: string, ingredients: string[], description: string | null) {
	const dish =
		description ?? `${title}${ingredients.length ? `, made with ${ingredients.join(", ")}` : ""}`;
	return `Appetising food photograph of a home-cooked dish: ${dish}. Served as it is eaten, natural window light, close up, no text, no people.`;
}
