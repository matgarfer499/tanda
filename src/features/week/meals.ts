/**
 * What Today, Week and the swap sheet say about a meal and a day, in plain functions: how a
 * meal reads (cook, assemble, from a batch, out), which dish heads the day, which meals are the
 * same every day, and which days a meal can trade places with.
 */
import type { Day, Meal, Recipe, Week } from "../../contract/week.ts";

export type MealKind = "cook" | "assemble" | "batch" | "out";

export type MealLine = {
	meal: Meal;
	kind: MealKind;
	/** The first dish's recipe; null when the meal is eaten out. */
	recipeId: string | null;
	recipe: Recipe | undefined;
	title: string;
	/** Total minutes of the recipe's first method. */
	minutes: number | null;
	/** The day a batch dish was cooked. */
	cookedOn: string | null;
};

/** How a meal reads: the first dish decides, as the prototype's rows do. */
export function describeMeal(meal: Meal, recipes: Week["recipes"]): MealLine {
	const dish = meal.dishes[0];
	const recipe = dish ? recipes[dish.recipe] : undefined;
	if (meal.eat_out || !dish || !recipe) {
		return {
			meal,
			kind: "out",
			recipeId: null,
			recipe: undefined,
			title: "Comes fuera",
			minutes: null,
			cookedOn: null,
		};
	}
	const method = recipe.methods[0];
	const base = {
		meal,
		recipeId: dish.recipe,
		recipe,
		title: recipe.title,
		minutes: method?.minutes_total ?? null,
	};
	if (!dish.cook_today) return { ...base, kind: "batch", cookedOn: dish.cooked_on ?? null };
	return { ...base, kind: method?.appliance === "none" ? "assemble" : "cook", cookedOn: null };
}

/** The meal to cook today: the first one that is not just assembled or taken from a batch. */
export function mealToCook(lines: MealLine[]): MealLine | undefined {
	return lines.find((line) => line.kind === "cook");
}

/**
 * Meal names that are the same dish every day of the week ("Desayuno"): the week shows them
 * once, in a line, instead of a row per day, and they offer no swap.
 */
export function routineMeals(days: Day[], recipes: Week["recipes"]): Set<string> {
	const dishes = new Map<string, Set<string>>();
	const counts = new Map<string, number>();
	for (const day of days) {
		for (const meal of day.meals) {
			const { recipeId } = describeMeal(meal, recipes);
			dishes.set(meal.meal, (dishes.get(meal.meal) ?? new Set()).add(recipeId ?? ""));
			counts.set(meal.meal, (counts.get(meal.meal) ?? 0) + 1);
		}
	}
	return new Set(
		[...dishes]
			.filter(([name, set]) => set.size === 1 && !set.has("") && (counts.get(name) ?? 0) > 1)
			.map(([name]) => name),
	);
}

export type SwapOption = { day: Day; meal: Meal };

/** The same slot (same meal name) on the other days from `today` on: what a meal can trade with. */
export function swapOptions(days: Day[], mealId: string, today: string): SwapOption[] {
	const own = days.find((day) => day.meals.some((meal) => meal.id === mealId));
	const slot = own?.meals.find((meal) => meal.id === mealId);
	if (!own || !slot) return [];
	return days.flatMap((day) => {
		if (day === own || day.date < today) return [];
		const meal = day.meals.find((candidate) => candidate.meal === slot.meal);
		return meal ? [{ day, meal }] : [];
	});
}

/**
 * The published meal whose dishes a slot holds: the slot's own unless it was swapped. A swap
 * hands a slot the other meal's `dishes` array itself, so the array tells where a dish came from.
 */
export function originOf(slot: Meal, published: Day[]): string {
	for (const day of published) {
		for (const meal of day.meals) if (meal.dishes === slot.dishes) return meal.id;
	}
	return slot.id;
}

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const longDay = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: "UTC" });
const monthDay = new Intl.DateTimeFormat("es-ES", {
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});

/** "Miércoles" */
export const dayName = (date: string) => capital(longDay.format(utc(date)));
/** "dom", without the dot Intl adds to short names. */
const dayShort = (date: string) => shortDay.format(utc(date)).replace(".", "");
export const dayNumber = (date: string) => String(utc(date).getUTCDate());
/** "7 de enero" */
const dayAndMonth = (date: string) => monthDay.format(utc(date));
/** "Del 5 al 11 de enero" */
export const weekRange = (days: Day[]) => {
	const first = days[0]?.date;
	const last = days.at(-1)?.date;
	return first && last ? `Del ${dayNumber(first)} al ${dayAndMonth(last)}` : "";
};
/** A published week named from its id (its Monday) alone: the list of weeks carries no days. */
export const weekLabel = (id: string, today: string) => {
	const last = utc(id);
	last.setUTCDate(last.getUTCDate() + 6);
	const year = id.slice(0, 4);
	return `Del ${dayNumber(id)} al ${monthDay.format(last)}${year === today.slice(0, 4) ? "" : ` de ${year}`}`;
};

/** "55 min", with a no-break space before the unit. */
export const minutes = (value: number) => `${value} min`;
/** "del dom 4": when a batch dish was cooked. */
export const cookedOn = (date: string) => `del ${dayShort(date)} ${dayNumber(date)}`;
/** Spanish does not group four-digit numbers: 2395, not 2.395. */
export const plain = (value: number) => value.toLocaleString("es-ES", { useGrouping: false });
