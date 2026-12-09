/**
 * Shared view model for the design prototypes. Everything shown comes from the sample week, so
 * no prototype can show something the contract does not carry.
 */
import { sampleWeek } from "../src/contract/fixtures/sample-week.ts";
import { type Recipe, type Step, Week } from "../src/contract/week.ts";
import { formatAmount, scaleAmount } from "../src/shared/amounts.ts";

export const week = Week.parse(sampleWeek);
/** The prototypes freeze time on Wednesday: an office day with a batch to cook at night. */
export const TODAY = "2026-01-07";
/** Lines already in the trolley, to show both states of the shopping list. */
const TICKED = new Set([
	"super-calabacin",
	"super-cebolla",
	"super-zanahoria",
	"super-lentejas-pardinas",
]);

const longDay = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: "UTC" });
const monthDay = new Intl.DateTimeFormat("es-ES", {
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});
// Spanish does not group four-digit numbers: 2395, 12 400.
const thousands = new Intl.NumberFormat("es-ES");

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const utc = (date: string) => new Date(`${date}T00:00:00Z`);
export const dayName = (date: string) => capital(longDay.format(utc(date)));
export const dayShort = (date: string) => capital(shortDay.format(utc(date)).replace(".", ""));
export const dayNumber = (date: string) => String(utc(date).getUTCDate());
export const dayAndMonth = (date: string) => monthDay.format(utc(date));
export const kcal = (value: number) => thousands.format(value);

export const esc = (text: string) =>
	text.replace(
		/[&<>"]/g,
		(char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char,
	);

/** "8–10 min", "20 s", "30–35 min", with a no-break space before the unit. */
export function duration(seconds: number, max?: number): string {
	// One unit for both ends, taken from the lower one: "45–90 s", never "45 s" or "1–2 min".
	const [per, unit] = seconds < 60 ? [1, "s"] : [60, "min"];
	const low = Math.round(seconds / per);
	const high = Math.round((max ?? seconds) / per);
	return `${low === high ? low : `${low}–${high}`}\u00a0${unit}`;
}
/** "8:00", as a countdown starts. */
export const clock = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const HEAT = {
	off: "Fuera del fuego",
	low: "Fuego bajo",
	"medium-low": "Fuego medio-bajo",
	medium: "Fuego medio",
	"medium-high": "Fuego medio-alto",
	high: "Fuego alto",
} as const;

/** "lentejas" for "Lentejas estofadas con verduras": how a cook names the dish in passing. */
export const shortName = (title: string) => (title.split(" ")[0] ?? title).toLowerCase();

function recipeOf(id: string): Recipe {
	const recipe = week.recipes[id];
	if (!recipe) throw new Error(`unknown recipe ${id}`);
	return recipe;
}

export type MealView = {
	id: string;
	meal: string;
	title: string;
	recipe: string | null;
	kind: "cook" | "assemble" | "batch" | "out";
	tupper: boolean;
	/** One line on where the food comes from or what making it takes. */
	detail: string;
	cookedOn: string | null;
};

function mealView(meal: (typeof week.days)[number]["meals"][number]): MealView {
	const base = { id: meal.id, meal: meal.meal, tupper: meal.tupper };
	const dish = meal.dishes[0];
	if (meal.eat_out || !dish) {
		return {
			...base,
			title: "Comes fuera",
			recipe: null,
			kind: "out",
			detail: meal.note ?? "",
			cookedOn: null,
		};
	}
	const recipe = recipeOf(dish.recipe);
	const method = recipe.methods[0];
	if (!method) throw new Error(`recipe ${dish.recipe} has no method`);
	if (!dish.cook_today && dish.cooked_on) {
		return {
			...base,
			title: recipe.title,
			recipe: dish.recipe,
			kind: "batch",
			detail: `De la tanda del ${dayName(dish.cooked_on).toLowerCase()} ${dayNumber(dish.cooked_on)}`,
			cookedOn: dish.cooked_on,
		};
	}
	const assembled = method.appliance === "none";
	const servings = recipe.yields > 1 ? `Salen ${recipe.yields} raciones. ` : "";
	return {
		...base,
		title: recipe.title,
		recipe: dish.recipe,
		kind: assembled ? "assemble" : "cook",
		detail: assembled
			? `Sin cocinar, ${method.minutes_total} min`
			: `${servings}${method.minutes_total} min, ${method.minutes_active} de trabajo`,
		cookedOn: null,
	};
}

export const days = week.days.map((day) => ({
	date: day.date,
	isToday: day.date === TODAY,
	office: day.office,
	notes: day.notes,
	totals: day.totals,
	meals: day.meals.map(mealView),
}));
const todayView = days.find((day) => day.isToday);
if (!todayView) throw new Error("TODAY is not in the sample week");
export const today = todayView;
export const targets = week.targets;
/** "Del 5 al 11 de enero". */
export const weekRange = `Del ${dayNumber(week.week_id)} al ${dayAndMonth(days.at(-1)?.date ?? week.week_id)}`;

/** Each cooked batch and the meals it feeds, in date order: the app's own way to see a week. */
export const batches = Object.entries(week.recipes)
	.filter(([, recipe]) => recipe.yields > 1)
	.map(([id, recipe]) => {
		const uses = days.flatMap((day) =>
			day.meals.filter((meal) => meal.recipe === id).map((meal) => ({ date: day.date, meal })),
		);
		const cooked =
			uses.find((use) => use.meal.kind === "cook")?.date ?? uses[0]?.meal.cookedOn ?? null;
		return {
			id,
			title: recipe.title,
			short: shortName(recipe.title),
			yields: recipe.yields,
			cooked,
			uses,
		};
	})
	.filter((batch) => batch.uses.length > 0);
export const batchOf = (recipe: string | null) => batches.findIndex((batch) => batch.id === recipe);

function stepView(recipe: Recipe, step: Step, index: number, total: number) {
	const method = recipe.methods[0];
	return {
		n: index + 1,
		total,
		title: step.title ?? "",
		text: step.text,
		heat: step.heat ? HEAT[step.heat] : step.temp_c ? `Horno a ${step.temp_c} °C` : "",
		cue: step.cue ?? "",
		tip: step.tip ?? "",
		timers: step.timers,
		uses: step.uses.flatMap((use) => {
			const ingredient = method?.ingredients.find((candidate) => candidate.id === use.ingredient);
			if (!ingredient) return [];
			// The directions word a split as "la mitad", so only an exact half counts.
			const split = use.fraction === 0.5;
			return [
				{
					food: ingredient.food,
					prep: ingredient.prep ?? "",
					split,
					amount: ingredient.amount
						? formatAmount(
								scaleAmount(ingredient.amount, use.fraction, recipe.yields, recipe.yields),
							)
						: ingredient.household
							? `${thousands.format(ingredient.household.value * use.fraction)}\u00a0${esc(ingredient.household.unit)}`
							: "",
				},
			];
		}),
	};
}

/** The hardest step in the week: six ingredients, one of them split, two timers, four lines. */
const cooking = recipeOf("lentejas-con-verduras");
const steps = cooking.methods[0]?.steps ?? [];
export const cook = {
	title: cooking.title,
	yields: cooking.yields,
	steps: steps.map((step, index) => stepView(cooking, step, index, steps.length)),
};
const firstStep = cook.steps[0];
if (!firstStep) throw new Error("the cooking recipe has no steps");
export const step = firstStep;
export const nextStep = cook.steps[1];

export const shopping = {
	chain: week.shopping[0]?.chain ?? "",
	total: week.shopping.length,
	done: week.shopping.filter((item) => TICKED.has(item.id)).length,
	sections: [...new Set(week.shopping.map((item) => item.section))].map((section) => {
		const items = week.shopping
			.filter((item) => item.section === section)
			.map((item) => ({
				line: item.line,
				amount: item.amount ? formatAmount(item.amount) : "",
				checked: TICKED.has(item.id),
				recipes: item.recipes,
				for: item.recipes.map((id) => shortName(recipeOf(id).title)),
			}));
		return { section, items, done: items.filter((item) => item.checked).length };
	}),
};

export type Direction = {
	/** One letter: the file prefix and the class its styles are scoped to. */
	id: string;
	/** The anchor on the overview page. */
	slug: string;
	name: string;
	/** One sentence the owner reads above the screens. */
	idea: string;
	/** "light" or "dark", pinned so screenshots do not depend on the machine. */
	scheme: "light" | "dark";
	fonts?: string;
	css: string;
	screens: Record<"today" | "cook" | "shopping" | "week", () => string>;
};

export const SCREEN_NAMES = {
	today: "Hoy",
	cook: "Modo cocina",
	shopping: "Compra",
	week: "Semana",
} as const;

/** Stroke icons, drawn once. 24px box, inherits the text colour. */
const icon = (paths: string) =>
	`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
export const icons = {
	today: icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
	week: icon(
		'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
	),
	shopping: icon(
		'<path d="M4 5h2.2l2 10.5h9.6L20 8H7.2"/><circle cx="9.5" cy="19" r="1.2"/><circle cx="17" cy="19" r="1.2"/>',
	),
	check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
	close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
	play: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`,
	back: icon('<path d="M15 5l-7 7 7 7"/>'),
	forward: icon('<path d="M9 5l7 7-7 7"/>'),
};
