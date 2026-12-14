import type { Page } from "@playwright/test";
import type { WeekInput } from "../src/contract/week.ts";
import { dayName, dayNumber } from "../src/features/week/meals.ts";
import { day, expect, expectNoSidewaysScroll, test, WEEK_ID, week } from "./fixtures.ts";

const WEDNESDAY = day(2);
const FRIDAY = day(4);
const DINNER = `${WEDNESDAY}-cena`;
const FRIDAY_DINNER = `${FRIDAY}-cena`;
const RECALCULATES = /El coach recalcula las calorías/;

/** `SHOTS=/some/dir` saves what a test sees, to look at it. */
async function shot(page: Page, name: string) {
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

const addDays = (date: string, days: number) => {
	const moved = new Date(`${date}T12:00:00Z`);
	moved.setUTCDate(moved.getUTCDate() + days);
	return moved.toISOString().slice(0, 10);
};
/** The published week, a week later: what the coach publishes on Sunday for the week after. */
const nextWeek = JSON.parse(
	JSON.stringify(week).replace(/\d{4}-\d{2}-\d{2}(?!T)/g, (date) => addDays(date, 7)),
) as WeekInput;
const NEXT_ID = nextWeek.week_id;
/**
 * Opens the swap sheet and waits for it to come to rest: scrolling an option into view while the
 * sheet is still rising would scroll the sheet itself back down and close it.
 */
async function openSwap(page: Page, name: string) {
	const sheet = page.getByRole("dialog", { name });
	if (!(await sheet.isVisible()))
		await page.getByRole("button", { name }).click({ timeout: 5_000 });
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
			{ intervals: [300], timeout: 15_000 },
		)
		.toBe(true);
	return sheet;
}
/**
 * Chooses an option in the swap sheet until `applied` holds. On a slow browser the sheet can
 * still be moving when the option is scrolled into view, which scrolls the sheet shut and loses
 * the press: then it is opened and pressed again.
 */
async function swap(page: Page, name: string, option: RegExp, applied: () => Promise<void>) {
	await expect(async () => {
		const sheet = await openSwap(page, name);
		await sheet.getByRole("button", { name: option }).click({ timeout: 5_000 });
		await applied();
	}).toPass({ timeout: 50_000 });
}

const section = (page: Page, date: string) =>
	page.getByRole("region", { name: new RegExp(`^${dayName(date)} ${dayNumber(date)}`) });

test("the seven days open on today, with office days marked and past days without swaps", async ({
	page,
}) => {
	await page.goto("/semana");
	await expect(page.getByRole("heading", { level: 1, name: "Semana" })).toBeVisible();
	for (let index = 0; index < 7; index++) {
		await expect(
			page.getByRole("heading", {
				level: 2,
				name: new RegExp(`^${dayName(day(index))} ${dayNumber(day(index))}`),
			}),
		).toBeAttached();
	}

	// It opens scrolled to today, which is marked.
	const today = section(page, WEDNESDAY);
	await expect(today.getByRole("heading")).toContainText("Hoy");
	await expect(today.getByRole("heading")).toContainText("Oficina");
	await expect(today.getByRole("heading")).toBeInViewport();
	await expect(section(page, day(1)).getByRole("heading")).not.toContainText("Oficina");

	// Past days have no swap, today and the days to come do.
	await expect(page.getByRole("button", { name: /Cambiar .* del lunes/ })).toHaveCount(0);
	await expect(page.getByRole("button", { name: /Cambiar .* del martes/ })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Cambiar cena del miércoles" })).toBeVisible();

	// The breakfast that never changes is said once instead of a row a day.
	await expect(page.getByText("Desayuno toda la semana: Yogur con fruta y nueces.")).toBeAttached();
	await expect(page.getByRole("link", { name: /Desayuno/ })).toHaveCount(0);
	// Eating out shows what to order; the day's numbers are the published ones.
	await expect(page.getByText("Fuera: pide pescado a la plancha con ensalada.")).toBeAttached();
	await expect(today.getByText(/2395 kcal de 2400/)).toBeVisible();
	await expectNoSidewaysScroll(page);
	await shot(page, "week-light");
});

test("a row opens its recipe", async ({ page }) => {
	await page.goto("/semana");
	await section(page, WEDNESDAY)
		.getByRole("link", { name: /Cena: Lentejas/ })
		.click();
	await expect(page).toHaveURL(
		new RegExp(`/receta/lentejas-con-verduras\\?meal=${encodeURIComponent(DINNER)}`),
	);
});

test("every dish row opens its recipe wherever the finger lands on it", async ({ page }) => {
	await page.goto("/semana");
	await expect(page.getByRole("heading", { level: 1, name: "Semana" })).toBeVisible();
	const rows = page.locator('a[href^="/receta/"]');
	// The heading draws before the week arrives from the API: wait for the rows, not the heading.
	await expect.poll(() => rows.count()).toBeGreaterThan(8);
	const count = await rows.count();
	// Across the row and near its edges: the photo, the words, the top and bottom of the row.
	const SPOTS = [
		[0.08, 0.5],
		[0.5, 0.5],
		[0.5, 0.1],
		[0.5, 0.9],
		[0.78, 0.5],
	] as const;
	for (let index = 0; index < count; index++) {
		const row = rows.nth(index);
		const href = (await row.getAttribute("href")) ?? "";
		for (const [fx, fy] of SPOTS) {
			// Mid-screen, clear of the tab bar that floats over the bottom rows.
			await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
			// The entrance has ended and the row stands still: two reads in a row agree.
			let last = "";
			await expect
				.poll(
					async () => {
						const now = JSON.stringify(await row.boundingBox());
						const still = now === last;
						last = now;
						return still;
					},
					{ intervals: [100] },
				)
				.toBe(true);
			const box = await row.boundingBox();
			if (!box) throw new Error(`row ${index} has no box`);
			const [x, y] = [box.x + box.width * fx, box.y + box.height * fy];
			// The swap button beside the dish is not part of the row's own target.
			const onSwap = await page.evaluate(
				([px, py]) =>
					Boolean(
						document.elementFromPoint(px ?? 0, py ?? 0)?.closest('button[aria-label^="Cambiar"]'),
					),
				[x, y],
			);
			if (onSwap) continue;
			// One touch at that point, with no retry: what a thumb does.
			await page.touchscreen.tap(x, y);
			await expect(page, `row ${index} (${href}) at ${fx},${fy}`).toHaveURL(
				(url) => `${url.pathname}${url.search}` === href,
				{ timeout: 5_000 },
			);
			await page.goBack();
			await expect(page.getByRole("heading", { level: 1, name: "Semana" })).toBeVisible();
		}
	}
});

test("swapping dinner with Friday's changes both days, reaches the API, survives a reload and swaps back", async ({
	page,
	server,
}) => {
	await page.goto("/semana");
	const friday = new RegExp(`Viernes ${dayNumber(FRIDAY)}`);
	// Wednesday now holds the salad, Friday the lentils; both days lose their numbers.
	await swap(page, "Cambiar cena del miércoles", friday, () =>
		expect(section(page, WEDNESDAY).getByRole("link", { name: /Cena: Ensalada/ })).toBeVisible(),
	);
	await expect(page.getByRole("dialog")).toBeHidden();
	await expect(page.getByText("Cena intercambiada", { exact: true })).toBeVisible();
	await expect(section(page, FRIDAY).getByRole("link", { name: /Cena: Lentejas/ })).toBeVisible();
	await expect(page.getByText(RECALCULATES)).toHaveCount(2);
	await expect(section(page, WEDNESDAY).getByText(RECALCULATES)).toBeVisible();
	await expect(section(page, FRIDAY).getByText(RECALCULATES)).toBeVisible();
	await expect(section(page, day(3)).getByText(/kcal de 2400/)).toBeVisible();
	await shot(page, "week-swapped-light");

	await expect
		.poll(async () => (await server.writeBacks()).swaps.map(({ meal, shows }) => ({ meal, shows })))
		.toEqual(
			expect.arrayContaining([
				{ meal: DINNER, shows: FRIDAY_DINNER },
				{ meal: FRIDAY_DINNER, shows: DINNER },
			]),
		);

	await page.reload();
	await expect(page.getByText(RECALCULATES)).toHaveCount(2);
	await expect(
		section(page, WEDNESDAY).getByRole("link", { name: /Cena: Ensalada/ }),
	).toBeVisible();

	// Swapping back puts both days as they were published.
	await swap(page, "Cambiar cena del miércoles", friday, () =>
		expect(section(page, WEDNESDAY).getByRole("link", { name: /Cena: Lentejas/ })).toBeVisible(),
	);
	await expect(page.getByText(RECALCULATES)).toHaveCount(0);
	await expect(section(page, FRIDAY).getByText(/kcal de 2400/)).toBeVisible();
});

/** A week a fortnight ahead: never "the next", so before the selector it had no way in. */
const laterWeek = JSON.parse(
	JSON.stringify(week).replace(/\d{4}-\d{2}-\d{2}(?!T)/g, (date) => addDays(date, 14)),
) as WeekInput;
const LATER_ID = laterWeek.week_id;

test("any published week is chosen in the week itself, which opens on the one with today", async ({
	page,
	server,
}) => {
	await server.publish(nextWeek);
	await server.publish(laterWeek);
	await page.goto("/semana");
	const picker = page.getByLabel("Semana en pantalla");
	await expect(picker).toHaveValue(WEEK_ID);
	// Against a deployed app the real weeks are listed too: only the three published here are checked.
	for (const id of [WEEK_ID, NEXT_ID, LATER_ID])
		await expect(picker.locator(`option[value="${id}"]`)).toHaveCount(1);
	await expect(section(page, WEDNESDAY).getByRole("heading")).toContainText("Hoy");

	await picker.selectOption(LATER_ID);
	await expect(section(page, LATER_ID)).toBeVisible();
	await expect(section(page, day(0))).toHaveCount(0);
	await expect(page).toHaveURL(new RegExp(`week=${LATER_ID}`));
	// None of its days is "today" or past, so every meal can be swapped.
	await expect(page.getByRole("heading", { name: /Hoy$/ })).toHaveCount(0);
	await expect(page.getByRole("button", { name: /Cambiar cena del lunes/ })).toBeVisible();
	await expectNoSidewaysScroll(page);
	await shot(page, "week-later-light");

	// Its recipes open with the week in the URL, and coming back keeps the week chosen.
	await section(page, LATER_ID).getByRole("link", { name: /Cena:/ }).click();
	await expect(page).toHaveURL(new RegExp(`/receta/.*week=${LATER_ID}`));
	await page.goBack();
	await expect(picker).toHaveValue(LATER_ID);
	await expect(section(page, LATER_ID)).toBeVisible();

	// Back to the week with today, from the same list.
	await picker.selectOption(WEEK_ID);
	await expect(section(page, WEDNESDAY).getByRole("heading")).toContainText("Hoy");

	// A week that is no longer published opens the one with today instead of an error.
	await page.goto("/semana?week=2000-01-03");
	await expect(picker).toHaveValue(WEEK_ID);
	await expect(section(page, WEDNESDAY)).toBeVisible();
});

test("a swap in the next week is written against that week", async ({ page, server }) => {
	await server.publish(nextWeek);
	await page.goto("/semana");
	await page.getByLabel("Semana en pantalla").selectOption(NEXT_ID);
	await swap(
		page,
		"Cambiar cena del lunes",
		new RegExp(`Martes ${dayNumber(addDays(NEXT_ID, 1))}`),
		() => expect(page.getByText(RECALCULATES)).toHaveCount(2),
	);
	await expect
		.poll(async () => {
			const response = await page.request.get(`/api/weeks/${NEXT_ID}/write-backs`, {
				headers: { authorization: `Bearer ${process.env.E2E_TOKEN || "e2e-token"}` },
			});
			return ((await response.json()) as { swaps: { week_id: string }[] }).swaps.filter(
				(swap) => swap.week_id === NEXT_ID,
			).length;
		})
		.toBeGreaterThanOrEqual(2);
});

test("the four tabs have the plain page behind them: no dish-coloured backdrop", async ({
	page,
}) => {
	// The ambient is the fixed, blurred layer behind a screen (`-z-10`): the recipe keeps it.
	for (const path of ["/", "/semana", "/compra", "/despensa"]) {
		await page.goto(path);
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await expect(page.locator("body div.-z-10")).toHaveCount(0);
	}
	await page.goto("/semana");
	await shot(page, "week-plain");
});

test.describe("dark", () => {
	test.use({ colorScheme: "dark" });

	test("the week in dark mode", async ({ page }) => {
		await page.goto("/semana");
		await expect(page.getByRole("heading", { level: 1, name: "Semana" })).toBeVisible();
		await expect(page.locator("body div.-z-10")).toHaveCount(0);
		await expectNoSidewaysScroll(page);
		await shot(page, "week-dark");
		await page.evaluate(() => window.scrollTo(0, 0));
		await shot(page, "week-dark-top");
	});
});
