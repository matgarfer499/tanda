import type { Day, Meal, Method, Recipe } from "@/contract/week";

export type Tonight = { meal: Meal; dish: Meal["dishes"][number]; recipe: Recipe; method: Method };

/**
 * The dish to cook today: the first meal with a dish made today whose method is cooked, not
 * just assembled. Null on a day with nothing to cook or a day outside the week.
 */
export function tonightsDish(
	days: Day[],
	recipes: Record<string, Recipe>,
	today: string,
): Tonight | null {
	const day = days.find((candidate) => candidate.date === today);
	for (const meal of day?.meals ?? []) {
		for (const dish of meal.dishes) {
			const recipe = recipes[dish.recipe];
			const method = recipe?.methods[0];
			if (dish.cook_today && recipe && method && method.appliance !== "none") {
				return { meal, dish, recipe, method };
			}
		}
	}
	return null;
}
