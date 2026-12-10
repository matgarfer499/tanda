/** The search params the recipe and cook-mode routes share, so a reload keeps the cook's place. */
export type DishSearch = {
	/** Another week than the current one. */
	week?: string;
	/** The meal slot the dish is being cooked for: "cooked" marks key on it. */
	meal?: string;
	servings?: number;
	/** Method id; the recipe's first method when absent. */
	method?: string;
	/** Cook mode: the step on show, from 0. */
	step?: number;
};

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
const count = (value: unknown) => {
	const n = Number(value);
	return Number.isInteger(n) && n >= 0 && n <= 99 ? n : undefined;
};

/** Reads the params from the URL, dropping what is not of the right kind. */
export function dishSearch(search: Record<string, unknown>): DishSearch {
	const found = {
		// It goes into an API path: a date or nothing.
		week: /^\d{4}-\d{2}-\d{2}$/.test(String(search.week)) ? String(search.week) : undefined,
		meal: text(search.meal),
		servings: count(search.servings) || undefined,
		method: text(search.method),
		step: count(search.step),
	};
	return Object.fromEntries(
		Object.entries(found).filter(([, value]) => value !== undefined),
	) as DishSearch;
}
