import type { Page } from "@playwright/test";
import { cookedOn, dayName, dayNumber } from "../src/features/week/meals.ts";
import { day, expect, expectNoSidewaysScroll, test, WEEK_ID } from "./fixtures.ts";

const WEDNESDAY = day(2);
const THURSDAY = day(3);
const DINNER = `${WEDNESDAY}-cena`;
const THURSDAY_DINNER = `${THURSDAY}-cena`;
const LENTILS = "Lentejas estofadas con verduras";
const SALMON = "Salmón con patatas y judías verdes";
const RECALCULATES = /El coach recalcula las calorías/;

/** `SHOTS=/some/dir` saves what a test sees, to look at it. */
async function shot(page: Page, name: string) {
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

/**
 * Opens the swap sheet and waits for it to come to rest: scrolling an option into view while the
 * sheet is still rising would scroll the sheet itself back down and close it.
 */
async function openSwap(page: Page, name: string) {
	await page.getByRole("button", { name }).click();
	const sheet = page.getByRole("dialog", { name });
	await expect(sheet.getByRole("button", { name: "Cancelar" })).toBeInViewport({
		ratio: 1,
		timeout: 20_000,
	});
	let last = Number.NaN;
	await expect
		.poll(
			async () => {
				const top = (await sheet.boundingBox())?.y;
				const still = top === last;
				last = top ?? Number.NaN;
				return still;
			},
			{ intervals: [300] },
		)
		.toBe(true);
	return sheet;
}

/** The day before the first day of the week: the batch of the lunch row was cooked then. */
const batchDay = () => {
	const before = new Date(`${day(0)}T00:00:00Z`);
	before.setUTCDate(before.getUTCDate() - 1);
	return before.toISOString().slice(0, 10);
};

test("shows today from the published week", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy cocinas lentejas");
	await expect(
		page.getByText(`${dayName(WEDNESDAY)} ${dayNumber(WEDNESDAY)}, oficina`),
	).toBeVisible();

	// The hero is the dinner to cook, with its minutes and yield.
	await expect(page.getByRole("heading", { level: 2, name: LENTILS })).toBeVisible();
	await expect(page.getByText("55 min")).toBeVisible();
	await expect(page.getByText("4 raciones")).toBeVisible();

	// The rest of the day: breakfast to assemble, lunch from the batch.
	const rest = page.getByRole("region", { name: "El resto del día" });
	await expect(rest.getByRole("link", { name: /Desayuno/ })).toBeVisible();
	await expect(rest.getByText("Montar")).toBeVisible();
	await expect(rest.getByText("De tanda")).toBeVisible();
	await expect(rest.getByText(cookedOn(batchDay()))).toBeVisible();

	// What to do ahead, and the day's numbers against the targets, as published.
	await expect(
		page.getByText("Esta noche cocinas las lentejas para cuatro comidas."),
	).toBeVisible();
	await expect(page.getByText(/2395 kcal de 2400/)).toBeVisible();
	await expect(page.getByText(/151 g de proteína de 150/)).toBeVisible();
	await expect(page.getByRole("link", { name: "Ajustes" })).toBeVisible();
	await expectNoSidewaysScroll(page);
	await shot(page, "today-light");
});

test("the hero opens the recipe and the cook button opens cook mode, with the meal in the URL", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("link", { name: `Ver la receta de ${LENTILS}` }).click();
	await expect(page).toHaveURL(
		new RegExp(`/receta/lentejas-con-verduras\\?meal=${encodeURIComponent(DINNER)}`),
	);

	await page.goto("/");
	await page.getByRole("link", { name: "Empezar a cocinar" }).click();
	await expect(page).toHaveURL(
		new RegExp(`/cocina/lentejas-con-verduras\\?meal=${encodeURIComponent(DINNER)}`),
	);
});

test("a row opens its recipe", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("link", { name: /Comida: Pollo al limón/ }).click();
	await expect(page).toHaveURL(
		new RegExp(`/receta/pollo-al-limon\\?meal=${encodeURIComponent(`${WEDNESDAY}-comida`)}`),
	);
});

test("a meal marked as cooked says so", async ({ page, server }) => {
	await server.write({
		cooked: [
			{
				week_id: WEEK_ID,
				meal: DINNER,
				recipe: "lentejas-con-verduras",
				cooked: true,
				at: new Date().toISOString(),
			},
		],
	});
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy has cocinado lentejas");
	await expect(page.getByText("Cocinada hoy")).toBeVisible();
});

test("swapping dinner with Thursday's reaches the API, survives a reload and swaps back", async ({
	page,
	server,
}) => {
	await page.goto("/");
	const sheet = await openSwap(page, "Cambiar cena del miércoles");
	// The same slot on the days from today on, with the dish each holds.
	await expect(sheet.getByRole("button")).toHaveCount(4 + 1);
	await shot(page, "swap-sheet-light");
	await sheet.getByRole("button", { name: new RegExp(`Jueves ${dayNumber(THURSDAY)}`) }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByText("Cena intercambiada", { exact: true })).toBeVisible();

	// The two days trade places: nothing to cook tonight, and both days' totals are gone.
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy no cocinas");
	await expect(page.getByText(RECALCULATES)).toBeVisible();
	await expect(page.getByText(/kcal de 2400/)).toHaveCount(0);
	await expect(
		page.getByRole("region", { name: "El resto del día" }).getByText(SALMON),
	).toBeVisible();
	await shot(page, "today-swapped-light");

	await expect
		.poll(async () => (await server.writeBacks()).swaps.map(({ meal, shows }) => ({ meal, shows })))
		.toEqual(
			expect.arrayContaining([
				{ meal: DINNER, shows: THURSDAY_DINNER },
				{ meal: THURSDAY_DINNER, shows: DINNER },
			]),
		);

	await page.reload();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy no cocinas");
	await expect(page.getByText(RECALCULATES)).toBeVisible();

	// Swapping back puts both days as they were published.
	const again = await openSwap(page, "Cambiar cena del miércoles");
	await again.getByRole("button", { name: new RegExp(`Jueves ${dayNumber(THURSDAY)}`) }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy cocinas lentejas");
	await expect(page.getByText(/2395 kcal de 2400/)).toBeVisible();
	await expect
		.poll(async () => (await server.writeBacks()).swaps.map(({ meal, shows }) => ({ meal, shows })))
		.toEqual(
			expect.arrayContaining([
				{ meal: DINNER, shows: DINNER },
				{ meal: THURSDAY_DINNER, shows: THURSDAY_DINNER },
			]),
		);
});

test("Cancelar and a tap outside close the sheet without swapping", async ({ page, server }) => {
	await page.goto("/");
	const name = "Cambiar cena del miércoles";

	const sheet = await openSwap(page, name);
	await sheet.getByRole("button", { name: "Cancelar" }).click();
	await expect(sheet).toBeHidden();

	await openSwap(page, name);
	await page.mouse.click(200, 60);
	await expect(sheet).toBeHidden();

	await openSwap(page, name);
	await page.keyboard.press("Escape");
	await expect(sheet).toBeHidden();
	const swaps = (await server.writeBacks()).swaps;
	expect(swaps.filter((swap) => swap.shows !== swap.meal)).toEqual([]);
});

test("the swap sheet follows the finger: a short pull springs back, a long one closes it", async ({
	page,
	server,
}) => {
	await page.goto("/");
	const sheet = await openSwap(page, "Cambiar cena del miércoles");
	const title = sheet.getByRole("heading", { name: "Cambiar cena del miércoles" });
	const top = async () => (await sheet.boundingBox())?.y ?? Number.NaN;
	// At rest once two readings agree.
	const rest = async () => {
		let last = Number.NaN;
		await expect
			.poll(async () => {
				const now = await top();
				const still = now === last;
				last = now;
				return still;
			})
			.toBe(true);
		return last;
	};
	const home = await rest();
	const grip = await title.boundingBox();
	if (!grip) throw new Error("the sheet has no title");
	const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];

	// A finger: down, a few moves a frame apart, up. The test's clock runs the frames.
	const pull = async (by: number) => {
		await page.mouse.move(x, y);
		await page.mouse.down();
		for (let step = 1; step <= 8; step++) {
			await page.mouse.move(x, y + (by * step) / 8);
			await page.clock.runFor(16);
		}
	};

	await pull(80);
	// Under the finger it is where the finger is.
	expect(Math.abs((await top()) - (home + 80))).toBeLessThanOrEqual(2);
	// Held still, then let go: no flick, so it goes back up.
	await page.clock.runFor(250);
	await page.mouse.up();
	await page.clock.runFor(800);
	expect(await rest()).toBeCloseTo(home, 0);
	await expect(sheet).toBeVisible();

	// Pulled past half its height, it closes and nothing is swapped.
	await pull(360);
	await page.mouse.up();
	await page.clock.runFor(800);
	await expect(sheet).toBeHidden();
	const swaps = (await server.writeBacks()).swaps;
	expect(swaps.filter((swap) => swap.shows !== swap.meal)).toEqual([]);
});

test("a week that does not include today says so and points to the week", async ({ page }) => {
	await page.clock.setSystemTime(new Date(`${day(6)}T12:00:00+01:00`).getTime() + 20 * 86_400_000);
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy no está en tu semana");
	// Settings stay a tap away when today is not in the week.
	await expect(page.getByRole("link", { name: "Ajustes" })).toBeVisible();
	await page.getByRole("link", { name: "Ver la semana" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Semana" })).toBeVisible();
	// And the week on show can be chosen from there.
	await expect(page.getByLabel("Semana en pantalla")).toHaveValue(WEEK_ID);
	await page.goto("/");
	await page.getByRole("link", { name: "Ajustes" }).click();
	await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
});

test.describe("dark", () => {
	test.use({ colorScheme: "dark" });

	test("today and the swap sheet in dark mode", async ({ page }) => {
		await page.goto("/");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy cocinas lentejas");
		await expectNoSidewaysScroll(page);
		await shot(page, "today-dark");
		await openSwap(page, "Cambiar cena del miércoles");
		await shot(page, "swap-sheet-dark");
	});
});
