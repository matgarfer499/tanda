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

/** Label and flame level (0 to 5) for each heat the contract knows. */
const HEAT = {
	off: ["Fuera del fuego", 0],
	low: ["Fuego bajo", 1],
	"medium-low": ["Fuego medio-bajo", 2],
	medium: ["Fuego medio", 3],
	"medium-high": ["Fuego medio-alto", 4],
	high: ["Fuego alto", 5],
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

function stepView(recipe: Recipe, step: Step) {
	const method = recipe.methods[0];
	return {
		title: step.title ?? "",
		text: step.text,
		/** `level` null means the step uses no hob: an oven, or nothing. */
		heat: step.heat
			? { label: HEAT[step.heat][0], level: HEAT[step.heat][1] as number, oven: false }
			: step.temp_c
				? {
						label: `${(step.appliance ?? method?.appliance) === "air-fryer" ? "Freidora" : "Horno"} a ${step.temp_c}\u00a0°C`,
						level: null,
						oven: true,
					}
				: null,
		cue: step.cue ?? "",
		tip: step.tip ?? "",
		timers: step.timers.map((timer) => ({
			id: timer.id,
			label: timer.label,
			seconds: timer.seconds,
			range: duration(timer.seconds, timer.max_seconds),
		})),
		uses: step.uses.flatMap((use) => {
			const ingredient = method?.ingredients.find((candidate) => candidate.id === use.ingredient);
			if (!ingredient) return [];
			return [
				{
					food: ingredient.food,
					prep: ingredient.prep ?? "",
					// Worded as "la mitad", so only an exact half counts.
					half: use.fraction === 0.5,
					amount: ingredient.amount
						? formatAmount(
								scaleAmount(ingredient.amount, use.fraction, recipe.yields, recipe.yields),
							)
						: ingredient.household
							? `${thousands.format(ingredient.household.value * use.fraction)}\u00a0${ingredient.household.unit}`
							: "",
				},
			];
		}),
	};
}

/** Everything the prototype's script needs, as plain data. `photos` maps recipe id to a file. */
export function model(photos: Record<string, { file: string; credit: string }>) {
	return {
		today: TODAY,
		weekRange,
		targets,
		days: days.map((day) => ({
			...day,
			name: dayName(day.date),
			short: dayShort(day.date),
			number: dayNumber(day.date),
		})),
		recipes: Object.fromEntries(
			Object.entries(week.recipes).map(([id, recipe]) => {
				const method = recipe.methods[0];
				if (!method) throw new Error(`recipe ${id} has no method`);
				return [
					id,
					{
						title: recipe.title,
						short: shortName(recipe.title),
						photo: photos[id] ?? null,
						yields: recipe.yields,
						why: recipe.why ?? "",
						minutes: method.minutes_total,
						active: method.minutes_active,
						assembled: method.appliance === "none",
						nutrition: method.nutrition_per_serving,
						ingredients: method.ingredients.map((ingredient) => ({
							food: ingredient.food,
							amount: ingredient.amount
								? formatAmount(ingredient.amount)
								: ingredient.household
									? `${thousands.format(ingredient.household.value)}\u00a0${ingredient.household.unit}`
									: "",
						})),
						steps: method.steps.map((step) => stepView(recipe, step)),
					},
				];
			}),
		),
		shopping: {
			chain: week.shopping[0]?.chain ?? "",
			sections: [...new Set(week.shopping.map((item) => item.section))].map((section) => ({
				section,
				items: week.shopping
					.filter((item) => item.section === section)
					.map((item) => ({
						id: item.id,
						line: item.line,
						amount: item.amount ? formatAmount(item.amount) : "",
						checked: TICKED.has(item.id),
					})),
			})),
		},
	};
}
export type Model = ReturnType<typeof model>;
