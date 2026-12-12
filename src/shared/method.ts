/**
 * Which method of a recipe is being cooked. The URL says it when it can (a reload, a timer's
 * notification, the link into cook mode); otherwise the one the cook last chose for this dish,
 * kept on the phone by recipe id (a slug of the dish's name, the same from week to week).
 */
import type { Method, Recipe, Utensil } from "../contract/week.ts";

const key = (recipeId: string) => `tanda:method:${recipeId}`;

/** The method last chosen for this dish on this phone, if storage can be read. */
export function rememberedMethod(recipeId: string): string | undefined {
	try {
		return localStorage.getItem(key(recipeId)) ?? undefined;
	} catch {
		return undefined;
	}
}

export function rememberMethod(recipeId: string, methodId: string): void {
	try {
		localStorage.setItem(key(recipeId), methodId);
	} catch {
		// Private mode or storage blocked: the URL still carries the choice for this visit.
	}
}

/** The method the URL names, else the one remembered, else the recipe's first (its default). */
export function pickMethod(recipe: Recipe, ...ids: (string | undefined)[]): Method {
	const first = recipe.methods[0];
	if (!first) throw new Error("a recipe has at least one method");
	for (const id of ids) {
		const found = recipe.methods.find((method) => method.id === id);
		if (found) return found;
	}
	return first;
}

/**
 * The drawing for a method: its appliance, which every utensil but the hob's has a drawing of.
 * On the hob, the pan when any step uses one (it is what the dish is about), else the pot.
 */
export function methodUtensil(method: Method): Utensil {
	switch (method.appliance) {
		case "none":
			return "bowl";
		case "stovetop":
			return method.steps.some((step) => step.utensil === "pan") ? "pan" : "pot";
		default:
			return method.appliance;
	}
}
