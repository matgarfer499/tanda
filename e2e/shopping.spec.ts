import type { Page } from "@playwright/test";
import { expect, expectNoSidewaysScroll, test, WEEK_ID, week } from "./fixtures.ts";

/** Set SHOTS=<dir> to keep a screenshot of each state, to look at. */
const shot = async (page: Page, name: string) => {
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

const line = (page: Page, name: string) =>
	page.getByRole("checkbox", { name: new RegExp(`^${name}`) });
/** The row a tap lands on: anywhere on it ticks. */
const row = (page: Page, name: string) => page.locator("li", { has: line(page, name) });
/** What is at home: what ran out is still stored, with 0. */
const held = async (server: {
	pantry: () => Promise<{ items: { food_id: string; amount: { value: number; unit: string } }[] }>;
}) => (await server.pantry()).items.filter((item) => item.amount.value > 0);
/** Only this line's tick: one another spec made stays stored, unticked, after the state is cleared. */
const calabacin = <T extends { item: string }>(ticks: T[]) =>
	ticks.filter((tick) => tick.item === "super-calabacin");
const left = (page: Page, left: number, of = 15) =>
	expect(page.getByText(`Quedan ${left} de ${of}`)).toBeVisible();

test.beforeEach(async ({ page }) => {
	await page.goto("/compra");
	await expect(page.getByRole("heading", { name: "Compra", level: 1 })).toBeVisible();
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

test("Finalizar compra takes the ticked lines off the list for good and into the pantry", async ({
	page,
	server,
}) => {
	await expect(page.getByRole("button", { name: /Finalizar compra/ })).toHaveCount(0);
	await row(page, "Cebolla").click();
	await row(page, "Zanahoria").click();
	await row(page, "Huevos").click();
	const finish = page.getByRole("button", { name: "Finalizar compra (3)" });
	await expect(finish).toBeVisible();
	await shot(page, "shopping-dock");
	await finish.click();

	await expect(page.getByText("3 productos a la despensa").first()).toBeVisible();
	await expect(line(page, "Cebolla")).toHaveCount(0);
	await expect(line(page, "Huevos")).toHaveCount(0);
	await left(page, 12, 12);
	await expect(page.getByRole("button", { name: /Finalizar compra/ })).toHaveCount(0);

	await expect
		.poll(async () => (await held(server)).map(({ food_id, amount }) => [food_id, amount]).sort())
		.toEqual([
			["cebolla", { value: 150, unit: "g" }],
			["huevo", { value: 1, unit: "unit" }],
			["zanahoria", { value: 200, unit: "g" }],
		]);
	const items = await held(server);
	expect(items.find((item) => item.food_id === "cebolla")).toMatchObject({
		name: "Cebolla",
		section: "Fruta y verdura",
	});
	expect((await server.writeBacks()).ticks.filter((tick) => tick.bought)).toHaveLength(3);

	// For good: a reload does not bring them back.
	await page.reload();
	await left(page, 12, 12);
	await expect(line(page, "Cebolla")).toHaveCount(0);
});

test("pressing Finalizar compra twice quickly takes the lines home once", async ({
	page,
	server,
}) => {
	await row(page, "Cebolla").click();
	await page.getByRole("button", { name: "Finalizar compra (1)" }).dblclick({ delay: 0 });
	await expect(line(page, "Cebolla")).toHaveCount(0);
	await expect
		.poll(async () => (await held(server)).find((item) => item.food_id === "cebolla"))
		.toMatchObject({ amount: { value: 150, unit: "g" } });
	await page.waitForTimeout(1500);
	expect((await held(server)).find((item) => item.food_id === "cebolla")).toMatchObject({
		amount: { value: 150, unit: "g" },
	});
	// The toast of the one purchase, not two.
	await expect(page.getByText("1 producto a la despensa").first()).toHaveCount(1);
});

test("a second purchase of the same food adds up in the pantry", async ({ page, server }) => {
	// Two lines buy onions: 150 g now, 100 g from a line the coach added.
	await server.publish({
		...week,
		shopping: [
			...week.shopping,
			{
				id: "super-cebolla-extra",
				chain: "Supermercado",
				section: "Fruta y verdura",
				line: "Cebolla morada",
				food_id: "cebolla",
				amount: { value: 100, unit: "g" },
				recipes: [],
			},
		],
	});
	await page.reload();
	await row(page, "Cebolla,").click();
	await page.getByRole("button", { name: "Finalizar compra (1)" }).click();
	await expect(page.getByText("1 producto a la despensa").first()).toBeVisible();
	await expect
		.poll(async () => (await held(server)).find((item) => item.food_id === "cebolla"))
		.toMatchObject({ amount: { value: 150, unit: "g" } });

	await row(page, "Cebolla morada").click();
	await page.getByRole("button", { name: "Finalizar compra (1)" }).click();
	await expect
		.poll(async () => (await held(server)).filter((item) => item.food_id === "cebolla"))
		.toEqual([expect.objectContaining({ amount: { value: 250, unit: "g" } })]);
	expect(WEEK_ID).toBeTruthy();
});

test("buying everything ends the list and points to the pantry", async ({ page }) => {
	for (const box of await page.getByRole("checkbox").all()) await box.click();
	await page.getByRole("button", { name: "Finalizar compra (15)" }).click();
	await expect(page.getByRole("heading", { name: "Compra terminada", level: 2 })).toBeVisible();
	await expect(page.getByRole("checkbox")).toHaveCount(0);
	await expectNoSidewaysScroll(page);
	await shot(page, "shopping-done");
	await page.getByRole("link", { name: "Ver la despensa" }).click();
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();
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
