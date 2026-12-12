/**
 * The published week: the one document the publisher (the `coach` CLI) writes and the app reads.
 *
 * Rules that shape it:
 * - Every amount is a number with a unit, never a display string, so the app can scale by
 *   servings. A step never states an amount in its text: it lists what it `uses` and the app
 *   prints `ingredient.amount × fraction × servings / yields`.
 * - Nutrition is published, never derived. A method variant that changes amounts carries its own
 *   nutrition, checked by the publisher.
 * - Ids are stable across a republish of the same week, so ticks, "cooked" marks and ratings
 *   survive it.
 * - Keys are snake_case: the publisher is Python and validates against the emitted JSON Schema.
 * - A recipe may come in several methods, one per appliance; the cook picks one. Step and timer
 *   ids are unique across all of a recipe's methods.
 *
 * `SCHEMA_VERSION` changes only when a field is removed, renamed or changes meaning. Adding an
 * optional field or a stricter rule keeps it. A new version ships in the app (reading both)
 * before the publisher writes it.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 1;

export const isoDate = z.iso.date();
/** Lowercase slug: stable, URL-safe, and safe as a key. */
export const id = z
	.string()
	.max(64)
	.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
/** With an offset or `Z`: Python's `isoformat()` writes `+00:00`. */
export const timestamp = z.iso.datetime({ offset: true });
const text = z.string().trim().min(1);
const positive = z.number().positive();

export const Nutrition = z.strictObject({
	kcal: z.number().nonnegative(),
	protein_g: z.number().nonnegative(),
	carbs_g: z.number().nonnegative().optional(),
	fat_g: z.number().nonnegative().optional(),
});

export const Amount = z.strictObject({
	value: positive,
	unit: z.enum(["g", "ml", "unit"]),
});

/** Kitchen measure for seasonings ("1 cdta"): numeric so it scales like any amount. */
export const HouseholdAmount = z.strictObject({
	value: positive,
	unit: text,
});

export const Ingredient = z.strictObject({
	id,
	food: text,
	/** The food itself, shared with shopping lines and the pantry ("aceite-de-oliva"). */
	food_id: id,
	/** For the whole recipe as cooked (`yields` servings). Null for free seasoning (salt). */
	amount: Amount.nullable(),
	household: HouseholdAmount.optional(),
	/** The cut or preparation, shown as the mise en place checklist. */
	prep: text.optional(),
	group: text.optional(),
});

export const StepUse = z.strictObject({
	ingredient: id,
	/** Share of the ingredient that goes into this step; the shares of one ingredient sum to 1. */
	fraction: z.number().gt(0).max(1).default(1),
});

export const StepTimer = z.strictObject({
	id,
	label: text,
	/** Lower bound: when to go and look. */
	seconds: z.int().positive(),
	/** Upper bound of the range, when the time depends on the hob. */
	max_seconds: z.int().positive().optional(),
});

export const Heat = z.enum(["off", "low", "medium-low", "medium", "medium-high", "high"]);
/** "none" is for dishes that are assembled, not cooked: a salad, yogurt with fruit. */
export const Appliance = z.enum([
	"none",
	"stovetop",
	"oven",
	"air-fryer",
	"microwave",
	"thermomix",
]);

/** What the food is in during a step: the drawing cook mode shows. */
export const Utensil = z.enum([
	"pot",
	"pan",
	"oven",
	"air-fryer",
	"microwave",
	"thermomix",
	"bowl",
]);

export const Step = z.strictObject({
	id,
	/** Short name for progress and timers ("Dorar el pollo"). */
	title: text.optional(),
	/** Groups consecutive steps by component ("El arroz"). */
	section: text.optional(),
	text,
	uses: z.array(StepUse).default([]),
	/**
	 * Mise en place: ingredients this step cuts, weighs or readies, shown with their whole amount.
	 * Unlike `uses`, it takes no share: the step that cooks the ingredient still uses all of it.
	 * Optional, not defaulted: weeks stored before it was added have none.
	 */
	prepares: z.array(id).optional(),
	utensil: Utensil,
	/** The cook's name for it ("Cazo de 2 l"). */
	utensil_name: text.optional(),
	heat: Heat.optional(),
	appliance: Appliance.optional(),
	temp_c: z.int().positive().optional(),
	/** Thermomix notation, e.g. "5 min/120 °C/vel 1". */
	program: text.optional(),
	/** Microwave power, e.g. "800 W". */
	power: text.optional(),
	timers: z.array(StepTimer).default([]),
	/** What to see, hear, smell or touch to know the step is done. */
	cue: text.optional(),
	tip: text.optional(),
});

/** One way to cook the recipe. The first method is the default. */
export const Method = z.strictObject({
	id,
	label: text,
	appliance: Appliance,
	minutes_active: z.int().nonnegative(),
	/** Includes passive time: resting, baking, marinating. */
	minutes_total: z.int().nonnegative(),
	equipment: z.array(text).default([]),
	ingredients: z.array(Ingredient).min(1),
	steps: z.array(Step).min(1),
	nutrition_per_serving: Nutrition,
});

export const Reference = z.strictObject({
	name: text,
	title: text.optional(),
	author: text.optional(),
	url: z.url({ protocol: /^https?$/ }).optional(),
	/** What was taken from it. */
	took: text.optional(),
});

export const RecipeImage = z.strictObject({
	/** https only: the app is served over https and would block an http image. */
	url: z.url({ protocol: /^https$/ }),
	kind: z.enum(["source", "commons", "generated", "own"]),
	credit: text,
	credit_url: z.url({ protocol: /^https?$/ }).optional(),
	width: z.int().positive().optional(),
	height: z.int().positive().optional(),
});

export const Storage = z.strictObject({
	keep: z.enum(["fridge", "freeze", "fridge-or-freeze", "no"]),
	/** What travels in its own jar. */
	apart: z.array(text).default([]),
	reheat: text.optional(),
	finish: text.optional(),
	/** Null until the publisher has a storage rule to back a number. */
	fridge_days: z.int().positive().nullable(),
});

export const Recipe = z.strictObject({
	title: text,
	base: z.array(text).default([]),
	/** Servings the method amounts are written for. */
	yields: z.int().positive(),
	why: text.optional(),
	/** One line on what changed from the references to fit the plan. */
	adapted: text.optional(),
	references: z.array(Reference).max(3).default([]),
	image: RecipeImage.nullable(),
	storage: Storage.nullable(),
	methods: z.array(Method).min(1),
});

export const Dish = z.strictObject({
	recipe: id,
	/** Servings eaten at this meal. */
	servings: positive,
	/** Made today, cooked or just assembled. False when it comes from a batch cooked on `cooked_on`. */
	cook_today: z.boolean(),
	cooked_on: isoDate.optional(),
});

export const Meal = z.strictObject({
	id,
	meal: text,
	tupper: z.boolean(),
	/** Eaten out: no dishes to cook, `note` says what to order. */
	eat_out: z.boolean(),
	people: z.int().positive(),
	dishes: z.array(Dish),
	note: text.optional(),
});

export const Day = z.strictObject({
	date: isoDate,
	office: z.boolean(),
	totals: Nutrition,
	/** Things to do ahead: thaw, soak, marinate. */
	notes: z.array(text).default([]),
	meals: z.array(Meal),
});

export const ShoppingItem = z.strictObject({
	id,
	chain: text,
	/** Aisle or section of the shop, in walking order within a chain. */
	section: text,
	line: text,
	/** The food this line buys: "Finalizar compra" puts it in the pantry under this id. */
	food_id: id,
	amount: Amount.optional(),
	packs: z.int().positive().optional(),
	/** Recipes that need this line. */
	recipes: z.array(id).default([]),
});

export const Week = z
	.strictObject({
		schema: z.literal(SCHEMA_VERSION),
		/** The first date of the week. */
		week_id: isoDate,
		generated_at: timestamp,
		targets: Nutrition,
		days: z.array(Day).min(1).max(7),
		recipes: z.record(id, Recipe),
		shopping: z.array(ShoppingItem),
	})
	.check((ctx) => {
		for (const problem of referenceProblems(ctx.value)) {
			ctx.issues.push({ code: "custom", message: problem, input: ctx.value });
		}
	});

export type Week = z.infer<typeof Week>;
/** What a publisher sends: fields with defaults may be left out. */
export type WeekInput = z.input<typeof Week>;
export type Day = z.infer<typeof Day>;
export type Meal = z.infer<typeof Meal>;
export type Recipe = z.infer<typeof Recipe>;
export type Method = z.infer<typeof Method>;
export type Ingredient = z.infer<typeof Ingredient>;
export type Step = z.infer<typeof Step>;
export type Utensil = z.infer<typeof Utensil>;
export type ShoppingItem = z.infer<typeof ShoppingItem>;

/** Tolerance for fractions written as 1/3 + 2/3 in decimal: just over 0.01, so 3 × 0.33 passes despite float noise. */
const FRACTION_EPSILON = 0.011;

function duplicates(ids: string[]): string[] {
	return [...new Set(ids.filter((value, index) => ids.indexOf(value) !== index))];
}

/**
 * Cross-reference rules JSON Schema cannot state: every id points at something, ids are unique
 * where write-backs key on them, and the shares of a split ingredient add up.
 */
function referenceProblems(week: Week): string[] {
	const problems: string[] = [];

	const dates = week.days.map((day) => day.date);
	if (dates[0] !== week.week_id) problems.push(`week_id must be the first day, "${dates[0]}"`);
	// ISO dates sort as text. Strictly ascending also rules out a repeated day.
	if (dates.some((date, index) => index > 0 && date <= (dates[index - 1] ?? ""))) {
		problems.push("days must be in ascending date order, each date once");
	}
	const meals = week.days.flatMap((day) => day.meals);
	for (const dup of duplicates(meals.map((meal) => meal.id))) {
		problems.push(`meal id "${dup}" is used more than once`);
	}
	for (const meal of meals) {
		for (const dish of meal.dishes) {
			if (!dish.cook_today && !dish.cooked_on) {
				problems.push(
					`meal "${meal.id}" dish "${dish.recipe}" is not cooked today and has no cooked_on`,
				);
			}
		}
		// A "cooked" mark keys on meal + recipe.
		for (const dup of duplicates(meal.dishes.map((dish) => dish.recipe))) {
			problems.push(`meal "${meal.id}" lists recipe "${dup}" more than once`);
		}
	}
	for (const dup of duplicates(week.shopping.map((item) => item.id))) {
		problems.push(`shopping id "${dup}" is used more than once`);
	}
	const known = new Set(Object.keys(week.recipes));
	const pointers = [
		...meals.flatMap((meal) => meal.dishes.map((dish) => [`meal "${meal.id}"`, dish.recipe])),
		...week.shopping.flatMap((item) => item.recipes.map((r) => [`shopping "${item.id}"`, r])),
	];
	for (const [from, recipe] of pointers) {
		if (recipe && !known.has(recipe)) problems.push(`${from} points at unknown recipe "${recipe}"`);
	}

	for (const [recipeId, recipe] of Object.entries(week.recipes)) {
		for (const dup of duplicates(recipe.methods.map((method) => method.id))) {
			problems.push(`recipe "${recipeId}" repeats method id "${dup}"`);
		}
		for (const dup of duplicates(recipe.methods.map((method) => method.appliance))) {
			problems.push(`recipe "${recipeId}" has more than one method for appliance "${dup}"`);
		}
		// A repeat inside one method is reported below; here, an id two methods share.
		const shared = (idsOf: (method: Method) => string[]) =>
			duplicates(recipe.methods.flatMap((method) => [...new Set(idsOf(method))]));
		for (const dup of shared((method) => method.steps.map((step) => step.id))) {
			problems.push(`recipe "${recipeId}" uses step id "${dup}" in more than one method`);
		}
		for (const dup of shared((method) => method.steps.flatMap((s) => s.timers.map((t) => t.id)))) {
			problems.push(`recipe "${recipeId}" uses timer id "${dup}" in more than one method`);
		}
		for (const method of recipe.methods) {
			const where = `recipe "${recipeId}" method "${method.id}"`;
			const shares = new Map(method.ingredients.map((ingredient) => [ingredient.id, 0]));
			if (shares.size !== method.ingredients.length) {
				problems.push(`${where} repeats an ingredient id`);
			}
			for (const dup of duplicates(method.steps.map((step) => step.id))) {
				problems.push(`${where} repeats step id "${dup}"`);
			}
			const timers = method.steps.flatMap((step) => step.timers);
			for (const dup of duplicates(timers.map((timer) => timer.id))) {
				problems.push(`${where} repeats timer id "${dup}"`);
			}
			for (const timer of timers) {
				if (timer.max_seconds !== undefined && timer.max_seconds < timer.seconds) {
					problems.push(`${where} timer "${timer.id}" has max_seconds below seconds`);
				}
			}
			for (const step of method.steps) {
				for (const prepared of step.prepares ?? []) {
					if (!shares.has(prepared)) {
						problems.push(`${where} step "${step.id}" prepares unknown ingredient "${prepared}"`);
					}
				}
				for (const use of step.uses) {
					const used = shares.get(use.ingredient);
					if (used === undefined) {
						problems.push(`${where} step "${step.id}" uses unknown ingredient "${use.ingredient}"`);
					} else {
						shares.set(use.ingredient, used + use.fraction);
					}
				}
			}
			for (const ingredient of method.ingredients) {
				const used = shares.get(ingredient.id) ?? 0;
				// Free seasoning (no amount) may appear in several steps, or in none.
				if (ingredient.amount && Math.abs(used - 1) > FRACTION_EPSILON) {
					problems.push(`${where} uses ${used} of ingredient "${ingredient.id}", expected 1`);
				}
			}
		}
	}
	return problems;
}
