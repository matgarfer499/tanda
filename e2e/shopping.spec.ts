import type { Page } from "@playwright/test";
import { expect, expectNoSidewaysScroll, test } from "./fixtures.ts";

/** Set SHOTS=<dir> to keep a screenshot of each state, to look at. */
const shot = async (page: Page, name: string) => {
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

const line = (page: Page, name: string) =>
	page.getByRole("checkbox", { name: new RegExp(`^${name}`) });
/** The row a tap lands on: anywhere on it ticks. */
const row = (page: Page, name: string) => page.locator("li", { has: line(page, name) });
/** Only this line's tick: one another spec made stays stored, unticked, after the state is cleared. */
const calabacin = <T extends { item: string }>(ticks: T[]) =>
	ticks.filter((tick) => tick.item === "super-calabacin");
const left = (page: Page, left: number, of = 15) =>
	expect(page.getByText(`Quedan ${left} de ${of}`)).toBeVisible();

test.beforeEach(async ({ page }) => {
	await page.goto("/compra");
	await expect(page.getByRole("heading", { name: "Compra", level: 1 })).toBeVisible();
	// The list mounts one beat after the heading, whole.
	await expect(page.getByRole("checkbox").first()).toBeVisible();
});

test("the list is grouped by section with what is left and fits the phone", async ({ page }) => {
	await left(page, 15);
	for (const section of ["Fruta y verdura", "Pescadería", "Huevos y lácteos", "Despensa"]) {
		await expect(page.getByRole("heading", { name: section, level: 2 })).toBeVisible();
	}
	await expect(page.getByText("Supermercado, por pasillos")).toBeVisible();
	// A line with no amount shows its packs.
	await expect(row(page, "Huevos").getByText("1 paquete", { exact: true })).toBeVisible();
	await expect(row(page, "Calabacín").getByText("300 g", { exact: true })).toBeVisible();
	await expectNoSidewaysScroll(page);
	await shot(page, "shopping-list");
});

test("a tick reaches the API, survives a reload and unticking writes false", async ({
	page,
	server,
}) => {
	// The whole row is the target, not only the check.
	await row(page, "Calabacín").getByText("Calabacín", { exact: true }).click();
	await expect(line(page, "Calabacín")).toBeChecked();
	await left(page, 14);
	await expect
		.poll(async () => calabacin((await server.writeBacks()).ticks))
		.toEqual([expect.objectContaining({ item: "super-calabacin", checked: true, bought: false })]);

	await page.reload();
	await expect(line(page, "Calabacín")).toBeChecked();
	await left(page, 14);

	// The control itself works too, and sets the state: ticked, then not.
	await line(page, "Calabacín").click();
	await expect(line(page, "Calabacín")).not.toBeChecked();
	await expect
		.poll(async () => calabacin((await server.writeBacks()).ticks))
		.toEqual([expect.objectContaining({ item: "super-calabacin", checked: false })]);
	await left(page, 15);
});

test("going back to Shopping lands where the list was", async ({ page }) => {
	// On CI's WebKit the page reports a scroll of 0 right after it is scrolled, before anything is
	// navigated: not understood yet, so this runs on a laptop only (as `pnpm perf` does).
	test.skip(Boolean(process.env.CI), "window.scrollY reads 0 after scrollTo on CI's WebKit");
	await page.goto("/compra");
	await expect(page.getByRole("heading", { level: 1, name: "Compra" })).toBeVisible();
	await expect
		.poll(() =>
			page.evaluate(() => {
				window.scrollTo(0, 300);
				return window.scrollY;
			}),
		)
		.toBe(300);
	// The router notes the scroll a moment after it stops.
	await page.waitForTimeout(300);
	await page.getByRole("radio", { name: "Despensa" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Despensa" })).toBeVisible();
	await page.goBack();
	await expect(page.getByRole("heading", { level: 1, name: "Compra" })).toBeVisible();
	// The list mounts one beat after the screen: its place is held, so the scroll is not lost.
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
});

test("what is ticked can be hidden, and the choice is remembered", async ({ page }) => {
	await row(page, "Patata").click();
	await row(page, "Tomate").click();
	await shot(page, "shopping-ticked");
	const hide = page.getByRole("switch", { name: "Ocultar lo tachado" });
	await expect(hide).not.toBeChecked();
	await hide.click();
	await expect(hide).toBeChecked();
	await expect(line(page, "Patata")).toHaveCount(0);
	await expect(line(page, "Tomate")).toHaveCount(0);
	await expect(line(page, "Judías verdes")).toBeVisible();
	await shot(page, "shopping-hidden");

	await page.reload();
	await expect(page.getByRole("switch", { name: "Ocultar lo tachado" })).toBeChecked();
	await expect(line(page, "Patata")).toHaveCount(0);

	await page.getByRole("switch", { name: "Ocultar lo tachado" }).click();
	await expect(line(page, "Patata")).toBeChecked();
	await expect(line(page, "Tomate")).toBeChecked();
});

test("with everything ticked and hidden the page says so", async ({ page }) => {
	for (const box of await page.getByRole("checkbox").all()) await box.click();
	await page.getByRole("switch", { name: "Ocultar lo tachado" }).click();
	await expect(page.getByRole("heading", { name: "Todo en el carro", level: 2 })).toBeVisible();
	await shot(page, "shopping-all-ticked");
});

test("Finalizar compra takes the ticked lines off the list for good and leaves the pantry as it was", async ({
	page,
	server,
}) => {
	const pantryBefore = await server.pantry();
	await expect(page.getByRole("button", { name: /Finalizar compra/ })).toHaveCount(0);
	await row(page, "Cebolla").click();
	await row(page, "Zanahoria").click();
	await row(page, "Huevos").click();
	const finish = page.getByRole("button", { name: "Finalizar compra (3)" });
	await expect(finish).toBeVisible();
	await shot(page, "shopping-dock");
	await finish.click();

	await expect(page.getByText("Compra cerrada: 3 productos").first()).toBeVisible();
	await expect(line(page, "Cebolla")).toHaveCount(0);
	await expect(line(page, "Huevos")).toHaveCount(0);
	await left(page, 12, 12);
	await expect(page.getByRole("button", { name: /Finalizar compra/ })).toHaveCount(0);

	// The purchase is closed: three ticks bought, and nothing written to the pantry.
	await expect
		.poll(async () => (await server.writeBacks()).ticks.filter((tick) => tick.bought))
		.toHaveLength(3);
	expect((await server.writeBacks()).ticks.filter((tick) => tick.bought)).toEqual(
		expect.arrayContaining([
			expect.objectContaining({ item: "super-cebolla", checked: true, bought: true }),
		]),
	);
	expect(await server.pantry()).toEqual(pantryBefore);

	// For good: a reload does not bring them back, and the pantry is still as it was.
	await page.reload();
	await left(page, 12, 12);
	await expect(line(page, "Cebolla")).toHaveCount(0);
	expect(await server.pantry()).toEqual(pantryBefore);
});

test("pressing Finalizar compra twice quickly closes the lines once", async ({ page, server }) => {
	const pantryBefore = await server.pantry();
	await row(page, "Cebolla").click();
	await page.getByRole("button", { name: "Finalizar compra (1)" }).dblclick({ delay: 0 });
	await expect(line(page, "Cebolla")).toHaveCount(0);
	await expect
		.poll(async () => (await server.writeBacks()).ticks.filter((tick) => tick.bought))
		.toEqual([expect.objectContaining({ item: "super-cebolla", bought: true })]);
	await page.waitForTimeout(1500);
	expect((await server.writeBacks()).ticks.filter((tick) => tick.bought)).toHaveLength(1);
	expect(await server.pantry()).toEqual(pantryBefore);
	// The toast of the one purchase, not two.
	await expect(page.getByText("Compra cerrada: 1 producto")).not.toHaveCount(0);
});

test("the button's words come in once and a tick only rolls the count", async ({ page }) => {
	// Every start of the letter effect from here on.
	await page.evaluate(() => {
		const seen = { letters: 0 };
		Object.assign(window, { seen });
		document.addEventListener(
			"animationstart",
			(event) => {
				if (event.animationName.includes("finish-letter")) seen.letters++;
			},
			true,
		);
	});
	const seen = () => page.evaluate(() => (window as unknown as { seen: { letters: number } }).seen);

	await row(page, "Cebolla").click();
	const finish = page.getByRole("button", { name: /Finalizar compra/ });
	await expect(finish).toBeVisible();
	// It appears with the full-label effect: every letter of "Finalizar compra" plays.
	await expect.poll(async () => (await seen()).letters).toBeGreaterThanOrEqual(16);
	await page.waitForTimeout(1000);

	// Tag the first letter, then tick two more: the words stay still, only the count changes.
	await finish
		.locator(".finish-letter")
		.first()
		.evaluate((node) => {
			node.setAttribute("data-probe", "same-node");
		});
	const before = await seen();
	await row(page, "Zanahoria").click();
	await expect(page.getByRole("button", { name: "Finalizar compra (2)" })).toBeVisible();
	await row(page, "Huevos").click();
	await expect(page.getByRole("button", { name: "Finalizar compra (3)" })).toBeVisible();
	await page.waitForTimeout(800);
	expect((await seen()).letters).toBe(before.letters);
	await expect(finish.locator('[data-probe="same-node"]')).toHaveCount(1);
	await expect(finish.locator(".finish-letter")).toHaveCount(16);
	await shot(page, "shopping-dock-3");

	// Untick back to none: the button leaves; one tick again brings the words back in.
	for (const name of ["Cebolla", "Zanahoria", "Huevos"]) await row(page, name).click();
	await expect(page.getByRole("button", { name: /Finalizar compra/ })).toHaveCount(0);
	await row(page, "Cebolla").click();
	await expect(page.getByRole("button", { name: "Finalizar compra (1)" })).toBeVisible();
	await expect.poll(async () => (await seen()).letters).toBeGreaterThan(before.letters);
});

test("ticking and unticking quickly while the dock comes and goes ends in the last state", async ({
	page,
}) => {
	// Five taps in a row, faster than the dock's spring: it turns round, it is never stuck.
	for (let tap = 0; tap < 5; tap++) await row(page, "Cebolla").click({ delay: 0 });
	await expect(line(page, "Cebolla")).toBeChecked();
	await expect(page.getByRole("button", { name: "Finalizar compra (1)" })).toBeVisible();
	await left(page, 14);
	// Six taps: unticked, and the dock leaves for good.
	await row(page, "Cebolla").click({ delay: 0 });
	await expect(line(page, "Cebolla")).not.toBeChecked();
	await expect(page.getByRole("button", { name: /Finalizar compra/ })).toHaveCount(0);
	await left(page, 15);
});

test("buying everything ends the list and does not point to the pantry", async ({
	page,
	server,
}) => {
	const pantryBefore = await server.pantry();
	for (const box of await page.getByRole("checkbox").all()) await box.click();
	await page.getByRole("button", { name: "Finalizar compra (15)" }).click();
	await expect(page.getByRole("heading", { name: "Compra terminada", level: 2 })).toBeVisible();
	await expect(page.getByRole("checkbox")).toHaveCount(0, { timeout: 15_000 });
	await expect(page.getByText("Todo lo de la lista está comprado.")).toBeVisible();
	await expect(page.getByRole("main").getByText(/despensa/i)).toHaveCount(0);
	await expect(page.getByRole("link", { name: "Ver la despensa" })).toHaveCount(0);
	await expectNoSidewaysScroll(page);
	await shot(page, "shopping-done");
	await expect
		.poll(async () => (await server.writeBacks()).ticks.filter((tick) => tick.bought))
		.toHaveLength(15);
	expect(await server.pantry()).toEqual(pantryBefore);
});

test.describe("dark", () => {
	test.use({ colorScheme: "dark" });
	test("the list reads in the dark", async ({ page }) => {
		await row(page, "Calabacín").click();
		await row(page, "Cebolla").click();
		await expect(page.getByRole("button", { name: "Finalizar compra (2)" })).toBeVisible();
		await expectNoSidewaysScroll(page);
		await shot(page, "shopping-dark");
	});
});
