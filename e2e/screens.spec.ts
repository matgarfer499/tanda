/**
 * Every screen, in light and in dark: it fits the phone, at most one layer frosts what is behind
 * it (`backdrop-filter`), and none of them sits over the status bar, where an installed app
 * showed a band of blur. `SHOTS=/some/dir` also saves each screen, to look at it.
 */
import type { Page } from "@playwright/test";
import { day, expect, expectNoSidewaysScroll, test } from "./fixtures.ts";

const DINNER = encodeURIComponent(`${day(2)}-cena`);
/** The status bar of the phone this app is built for, in points. */
const STATUS_BAR = 47;

/** The layers with a `backdrop-filter`, as their distance from the top of the screen. */
const frosted = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>("body *")].flatMap((element) => {
			const style = getComputedStyle(element);
			const filter =
				style.backdropFilter || style.getPropertyValue("-webkit-backdrop-filter") || "none";
			const box = element.getBoundingClientRect();
			return filter !== "none" && box.width > 0 && box.height > 0 ? [Math.round(box.top)] : [];
		}),
	);

const SCREENS: [name: string, open: (page: Page) => Promise<void>][] = [
	["today", (page) => page.goto("/").then(() => {})],
	["week", (page) => page.goto("/semana").then(() => {})],
	["shopping", (page) => page.goto("/compra").then(() => {})],
	["pantry", (page) => page.goto("/despensa").then(() => {})],
	["recipe", (page) => page.goto(`/receta/lentejas-con-verduras?meal=${DINNER}`).then(() => {})],
	["cook", (page) => page.goto(`/cocina/lentejas-con-verduras?meal=${DINNER}`).then(() => {})],
	["recipe-methods", (page) => page.goto("/receta/pollo-al-limon?method=horno").then(() => {})],
	["cook-prep", (page) => page.goto("/cocina/pollo-al-limon?method=horno").then(() => {})],
	["cook-oven", (page) => page.goto("/cocina/pollo-al-limon?method=horno&step=1").then(() => {})],
	[
		"cook-end",
		(page) => page.goto(`/cocina/lentejas-con-verduras?meal=${DINNER}&step=99`).then(() => {}),
	],
	["settings", (page) => page.goto("/ajustes").then(() => {})],
	[
		"swap-sheet",
		async (page) => {
			await page.goto("/");
			await page.getByRole("button", { name: "Cambiar cena del miércoles" }).click();
			await expect(page.getByRole("dialog")).toBeVisible();
		},
	],
];

// The band an installed app showed is iOS's own: since iOS 26 it blurs the top of a home-screen
// app drawn under a `black-translucent` status bar, and no CSS turns that off.
test("the installed app starts below the status bar, out of iOS's top blur", async ({ page }) => {
	await page.goto("/");
	await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute(
		"content",
		"default",
	);
});

for (const scheme of ["light", "dark"] as const) {
	test.describe(scheme, () => {
		test.use({ colorScheme: scheme });
		for (const [name, open] of SCREENS) {
			test(`${name} fits the phone with one frosted layer at most, none under the status bar`, async ({
				page,
			}) => {
				await open(page);
				await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
				// Entrances and the sheet come to rest.
				await page.waitForTimeout(1500);
				if (process.env.SHOTS) {
					await page.screenshot({ path: `${process.env.SHOTS}/${name}-${scheme}.png` });
				}
				await expectNoSidewaysScroll(page);
				const layers = await frosted(page);
				expect(layers.length, "layers with a backdrop-filter").toBeLessThanOrEqual(1);
				expect(
					layers.filter((top) => top < STATUS_BAR),
					"frosted layers under the status bar",
				).toEqual([]);
			});
		}
	});
}
