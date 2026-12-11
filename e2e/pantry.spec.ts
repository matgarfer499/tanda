import type { Page } from "@playwright/test";
import { expect, expectNoSidewaysScroll, test } from "./fixtures.ts";

/** Set SHOTS=<dir> to keep a screenshot of each state, to look at. */
const shot = async (page: Page, name: string) => {
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

/** What a coach-less phone would already have at home, written the way the app writes. */
const at = () => new Date(Date.now() + 2000).toISOString();
const seed = () => ({
	pantry: [
		{
			food_id: "aceite-de-oliva",
			name: "Aceite de oliva",
			section: "Básicos",
			amount: { value: 500, unit: "ml" as const },
			at: at(),
		},
		{
			food_id: "ajo",
			name: "Ajo",
			section: "Básicos",
			amount: { value: 6, unit: "unit" as const },
			at: at(),
		},
		{
			food_id: "cebolla",
			name: "Cebolla",
			section: "Fruta y verdura",
			amount: { value: 150, unit: "g" as const },
			at: at(),
		},
	],
});

const missing = (page: Page, n: number, of = 10) =>
	expect(
		page.getByRole("heading", {
			name: `Te ${n === 1 ? "falta" : "faltan"} ${n} de ${of} ingredientes`,
		}),
	).toBeVisible();
const add = async (page: Page, name: string, amount: string) => {
	await page.getByRole("textbox", { name: "Producto" }).fill(name);
	await page.getByRole("textbox", { name: "Cantidad" }).fill(amount);
	await page.getByRole("button", { name: "Añadir a la despensa" }).click();
};
const stored = async (
	server: { pantry: () => Promise<{ items: { food_id: string; amount: unknown }[] }> },
	id: string,
) => (await server.pantry()).items.filter((item) => item.food_id === id);

test("an empty pantry says what tonight's dish still needs", async ({ page }) => {
	await page.goto("/despensa");
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();
	await expect(page.getByText("Lo que tienes en casa")).toBeVisible();
	await expect(
		page.getByText("Para la cena de hoy, lentejas estofadas con verduras"),
	).toBeVisible();
	// Ten foods, three of them free seasoning that is never missing.
	await missing(page, 7);
	const pills = page.getByRole("list", { name: "Lo que te falta" });
	await expect(pills.getByRole("listitem")).toHaveCount(7);
	await expect(pills.getByText("Lentejas pardinas")).toBeVisible();
	await expect(pills.getByText("Sal")).toHaveCount(0);
	await expect(page.getByText("La despensa está vacía")).toBeVisible();
	await expectNoSidewaysScroll(page);
	await shot(page, "pantry-empty");
});

test("plus and minus step the stored amount, and minus to zero removes the row", async ({
	page,
	server,
}) => {
	await server.write(seed());
	await page.goto("/despensa");
	const cebolla = page
		.getByRole("listitem")
		.filter({ hasText: "Cebolla" })
		.filter({ hasText: "150 g" });
	await expect(cebolla).toBeVisible();
	await shot(page, "pantry-stocked");

	await page.getByRole("button", { name: "Más Cebolla" }).click();
	await expect(page.getByRole("listitem").filter({ hasText: "200 g" })).toBeVisible();
	await expect
		.poll(() => stored(server, "cebolla"))
		.toEqual([expect.objectContaining({ amount: { value: 200, unit: "g" } })]);

	await page.reload();
	await expect(page.getByRole("listitem").filter({ hasText: "200 g" })).toBeVisible();

	await page.getByRole("button", { name: "Menos Cebolla" }).click();
	await page.getByRole("button", { name: "Menos Cebolla" }).click();
	await expect(page.getByRole("listitem").filter({ hasText: "100 g" })).toBeVisible();
	await expect
		.poll(() => stored(server, "cebolla"))
		.toEqual([expect.objectContaining({ amount: { value: 100, unit: "g" } })]);

	// At one step the button says what it does: it ran out.
	await expect(page.getByRole("button", { name: "Menos Cebolla" })).toBeVisible();
	await page.getByRole("button", { name: "Menos Cebolla" }).click();
	await page.getByRole("button", { name: "Se acabó: Cebolla" }).click();
	await expect(page.getByRole("button", { name: /Cebolla/ })).toHaveCount(0);
	await expect
		.poll(() => stored(server, "cebolla"))
		.toEqual([expect.objectContaining({ amount: { value: 0, unit: "g" } })]);

	// Units step by one.
	await page.getByRole("button", { name: "Más Ajo" }).click();
	await expect
		.poll(() => stored(server, "ajo"))
		.toEqual([expect.objectContaining({ amount: { value: 7, unit: "unit" } })]);

	await page.reload();
	await expect(page.getByRole("button", { name: /Cebolla/ })).toHaveCount(0);
	await expectNoSidewaysScroll(page);
});

test("a known product is found by name, and adding to what is there adds up", async ({
	page,
	server,
}) => {
	await server.write(seed());
	await page.goto("/despensa");
	await page.getByRole("textbox", { name: "Producto" }).fill("cebol");
	await page
		.getByRole("list", { name: "Productos conocidos" })
		.getByRole("button", { name: "Cebolla" })
		.click();
	await expect(page.getByRole("textbox", { name: "Producto" })).toHaveValue("Cebolla");
	await page.getByRole("textbox", { name: "Cantidad" }).fill("1,5");
	await expect(page.getByRole("button", { name: "Añadir a la despensa" })).toBeEnabled();
	await page.getByRole("textbox", { name: "Cantidad" }).fill("100");
	await page.getByRole("button", { name: "Añadir a la despensa" }).click();
	await expect(page.getByText("Cebolla, en la despensa")).toBeVisible();
	await expect(page.getByRole("textbox", { name: "Producto" })).toHaveValue("");
	await expect
		.poll(() => stored(server, "cebolla"))
		.toEqual([expect.objectContaining({ amount: { value: 250, unit: "g" } })]);
	await expect(
		page.getByRole("listitem").filter({ hasText: "Cebolla" }).filter({ hasText: "250 g" }),
	).toBeVisible();
});

test("a product nobody knows is added under an id made from its name", async ({ page, server }) => {
	await page.goto("/despensa");
	await expect(page.getByRole("button", { name: "Añadir a la despensa" })).toBeDisabled();
	await add(page, "Jamón serrano", "80");
	await expect(page.getByText("Jamón serrano, en la despensa")).toBeVisible();
	await expect(page.getByRole("heading", { name: "Añadido a mano", level: 2 })).toBeVisible();
	await expect
		.poll(async () => (await server.pantry()).items.filter((item) => item.amount.value > 0))
		.toEqual([
			expect.objectContaining({
				food_id: "jamon-serrano",
				name: "Jamón serrano",
				section: "Añadido a mano",
				amount: { value: 80, unit: "g" },
			}),
		]);
	await page.reload();
	await expect(page.getByRole("listitem").filter({ hasText: "Jamón serrano" })).toBeVisible();
});

test("the card counts down as the missing ingredients are added", async ({ page }) => {
	// Seven products typed in, one by one, on software WebGL.
	test.slow();
	await page.goto("/despensa");
	await missing(page, 7);
	await add(page, "Lentejas pardinas", "320");
	await missing(page, 6);
	await add(page, "Cebolla", "150");
	await missing(page, 5);
	await add(page, "Zanahoria", "200");
	await add(page, "Pimiento verde", "120");
	await missing(page, 3);
	await shot(page, "pantry-three-missing");
	await add(page, "Ajo", "2");
	await add(page, "Aceite de oliva", "500");
	await missing(page, 1);
	await expect(
		page.getByRole("list", { name: "Lo que te falta" }).getByRole("listitem"),
	).toHaveCount(1);
	await add(page, "Laurel", "2");
	await expect(page.getByRole("heading", { name: "Tienes todo" })).toBeVisible();
	await shot(page, "pantry-all");
	await expectNoSidewaysScroll(page);

	// Running out of one brings it back to the card.
	await page.getByRole("button", { name: "Menos Laurel" }).click();
	await page.getByRole("button", { name: "Se acabó: Laurel" }).click();
	await missing(page, 1);
});

test.describe("dark", () => {
	test.use({ colorScheme: "dark" });
	test("the pantry reads in the dark", async ({ page, server }) => {
		await server.write(seed());
		await page.goto("/despensa");
		await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();
		await expectNoSidewaysScroll(page);
		await shot(page, "pantry-dark");
	});
});

/** How far to the right a row's content has slid, in px. */
const slid = async (page: Page, name: string) => {
	const row = page.locator("[data-stock]").filter({ hasText: name });
	const [li, content] = await Promise.all([
		row.boundingBox(),
		row.locator("> div").first().boundingBox(),
	]);
	return Math.round((content?.x ?? 0) - (li?.x ?? 0));
};
/** Drags a row sideways by its name, as a finger would: down, a few moves, up. */
const swipe = async (page: Page, name: string, by: number, rest = 600) => {
	const box = await page.locator("[data-stock]").filter({ hasText: name }).boundingBox();
	if (!box) throw new Error(`no row for ${name}`);
	const [x, y] = [box.x + 40, box.y + box.height / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (let step = 1; step <= 8; step++) {
		await page.mouse.move(x + (by * step) / 8, y);
		await page.clock.runFor(16);
	}
	// A pause before letting go: no flick, only the distance counts.
	await page.clock.runFor(200);
	await page.mouse.move(x + by, y);
	await page.mouse.up();
	await page.clock.runFor(rest);
};

test.describe("swiping a row", () => {
	test("a swipe to the right uncovers Eliminar, one row at a time, and a scroll closes it", async ({
		page,
		server,
	}) => {
		await server.write(seed());
		await page.goto("/despensa");
		await expect(page.getByRole("listitem").filter({ hasText: "Cebolla" })).toBeVisible();
		expect(await slid(page, "Cebolla")).toBe(0);

		await swipe(page, "Cebolla", 90);
		await expect.poll(() => slid(page, "Cebolla")).toBe(112);
		await shot(page, "pantry-swiped");
		await expectNoSidewaysScroll(page);

		// A short pull leaves it closed, and the other way there is nothing: it springs back.
		await swipe(page, "Ajo", 30);
		await expect.poll(() => slid(page, "Ajo")).toBe(0);
		// Touching another row closed the first.
		await expect.poll(() => slid(page, "Cebolla")).toBe(0);
		await swipe(page, "Ajo", -120);
		await expect.poll(() => slid(page, "Ajo")).toBe(0);

		await swipe(page, "Ajo", 90);
		await expect.poll(() => slid(page, "Ajo")).toBe(112);
		await page.evaluate(() => window.scrollBy(0, 200));
		await page.clock.runFor(600);
		await expect.poll(() => slid(page, "Ajo")).toBe(0);
		// Nothing was removed by any of it.
		expect((await server.pantry()).items.filter((item) => item.amount.value > 0)).toHaveLength(3);
	});

	test("Eliminar removes the product, and Deshacer puts it back", async ({ page, server }) => {
		await server.write(seed());
		await page.goto("/despensa");
		await swipe(page, "Cebolla", 90);
		await page.getByRole("button", { name: "Eliminar Cebolla" }).click();
		await expect(page.locator("[data-stock]").filter({ hasText: "Cebolla" })).toHaveCount(0);
		await expect
			.poll(() => stored(server, "cebolla"))
			.toEqual([expect.objectContaining({ amount: { value: 0, unit: "g" } })]);
		await expect(page.getByText("Cebolla, fuera de la despensa").first()).toBeVisible();
		await page.getByRole("button", { name: "Deshacer" }).click();
		await expect(
			page.locator("[data-stock]").filter({ hasText: "Cebolla" }).filter({ hasText: "150 g" }),
		).toBeVisible();
		await expect
			.poll(() => stored(server, "cebolla"))
			.toEqual([expect.objectContaining({ amount: { value: 150, unit: "g" } })]);
		await page.reload();
		await expect(page.locator("[data-stock]").filter({ hasText: "Cebolla" })).toBeVisible();
	});

	test("a swipe all the way removes it without a second tap", async ({ page, server }) => {
		await server.write(seed());
		await page.goto("/despensa");
		await swipe(page, "Ajo", 260);
		await expect(page.locator("[data-stock]").filter({ hasText: "Ajo" })).toHaveCount(0);
		await expect
			.poll(() => stored(server, "ajo"))
			.toEqual([expect.objectContaining({ amount: { value: 0, unit: "unit" } })]);
		await expect(page.locator("[data-stock]")).toHaveCount(2);

		// Deshacer right after: the row is back in its place, closed.
		await swipe(page, "Cebolla", 260, 0);
		await page
			.getByRole("listitem", { name: "Cebolla, fuera de la despensa" })
			.getByRole("button", { name: "Deshacer" })
			.click();
		await page.clock.runFor(800);
		await expect(page.locator("[data-stock]").filter({ hasText: "Cebolla" })).toHaveCount(1);
		await expect.poll(() => slid(page, "Cebolla")).toBe(0);
	});

	test("without a gesture, the keyboard reaches Eliminar and it shows itself", async ({
		page,
		server,
	}) => {
		await server.write(seed());
		await page.goto("/despensa");
		await page.getByRole("button", { name: "Más Ajo" }).focus();
		await page.keyboard.press("Tab");
		await expect(page.getByRole("button", { name: "Eliminar Ajo" })).toBeFocused();
		await page.clock.runFor(600);
		await expect.poll(() => slid(page, "Ajo")).toBe(112);
		await page.keyboard.press("Enter");
		await expect(page.locator("[data-stock]").filter({ hasText: "Ajo" })).toHaveCount(0);
		await expect
			.poll(() => stored(server, "ajo"))
			.toEqual([expect.objectContaining({ amount: { value: 0, unit: "unit" } })]);
	});

	test.describe("with reduced motion", () => {
		test.use({ reducedMotion: "reduce" });
		test("the row opens and deletes without sliding animations", async ({ page, server }) => {
			await server.write(seed());
			await page.goto("/despensa");
			await swipe(page, "Cebolla", 90);
			expect(await slid(page, "Cebolla")).toBe(112);
			await page.getByRole("button", { name: "Eliminar Cebolla" }).click();
			await expect(page.locator("[data-stock]").filter({ hasText: "Cebolla" })).toHaveCount(0);
			await expect
				.poll(() => stored(server, "cebolla"))
				.toEqual([expect.objectContaining({ amount: { value: 0, unit: "g" } })]);
		});
	});
});
