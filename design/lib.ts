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

/** How many servings the selector offers. */
const MAX_SERVINGS = 8;
type Measured = Recipe["methods"][number]["ingredients"][number];
/**
 * The printed amount at 1, 2 … 8 servings, so the page scales by picking and computes nothing.
 * Empty for an ingredient without an amount ("al gusto").
 */
function amounts(ingredient: Measured, fraction: number, yields: number): string[] {
	if (!ingredient.amount && !ingredient.household) return [];
	// A recipe that yields more than the selector offers still prints its own amounts.
	return Array.from({ length: Math.max(MAX_SERVINGS, yields) }, (_, index) => {
		const servings = index + 1;
		if (ingredient.amount)
			return formatAmount(scaleAmount(ingredient.amount, fraction, servings, yields));
		const household = ingredient.household;
		if (!household) return "";
		// Spoons and leaves go by quarters: "0,5 hojas" reads, "0,4375" does not.
		const quarters = Math.round(((household.value * fraction * servings) / yields) * 4);
		const value = Math.max(1, quarters) / 4;
		return `${thousands.format(value)}\u00a0${household.unit}`;
	});
}

/** The drawing a step shows: what the food is in. The contract names no vessel per step, so it
 * is read from the step's own words, then from the method's equipment. */
const VESSELS = [
	["olla", "pot", "Olla"],
	["cazo", "pot", "Cazo"],
	["sartén", "pan", "Sartén"],
] as const;
function vessel(method: Recipe["methods"][number], step: Step) {
	const appliance = step.appliance ?? method.appliance;
	if (appliance === "oven") return { kind: "oven", label: "Horno" };
	if (appliance === "air-fryer") return { kind: "fryer", label: "Freidora de aire" };
	if (appliance === "none") return { kind: "bowl", label: "Sin fuego" };
	// From the start of a word: "cebolla" is not an "olla".
	const named = (text: string) =>
		VESSELS.find(([word]) => new RegExp(`(?<!\\p{L})${word}`, "iu").test(text));
	const found = named(step.text) ?? named(method.equipment.join(" "));
	return found ? { kind: found[1], label: found[2] } : { kind: "pan", label: "Sartén" };
}

function stepView(recipe: Recipe, step: Step) {
	const method = recipe.methods[0];
	return {
		title: step.title ?? "",
		text: step.text,
		vessel: method ? vessel(method, step) : { kind: "bowl", label: "" },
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
					amounts: amounts(ingredient, use.fraction, recipe.yields),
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
						equipment: method.equipment,
						ingredients: method.ingredients.map((ingredient) => ({
							food: ingredient.food,
							amounts: amounts(ingredient, 1, recipe.yields),
						})),
						steps: method.steps.map((step) => stepView(recipe, step)),
					},
				];
			}),
		),
		// The contract has no pantry yet: these staples are the prototype's own, to show the screen.
		pantry: (
			[
				["Aceite de oliva", 500, "ml"],
				["Sal", 0, ""],
				["Ajo", 6, "ud"],
				["Arroz redondo", 1000, "g"],
				["Pimentón dulce", 1, "ud"],
				["Laurel", 0, ""],
				["Vinagre de Jerez", 250, "ml"],
				["Huevos", 4, "ud"],
			] as const
		).map(([name, value, unit]) => ({ name, value, unit, section: "Básicos" })),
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
						// The pantry keeps numbers, to add up and count down.
						value: item.amount?.value ?? 0,
						unit: item.amount ? (item.amount.unit === "unit" ? "ud" : item.amount.unit) : "",
						checked: TICKED.has(item.id),
					})),
			})),
		},
	};
}
export type Model = ReturnType<typeof model>;
