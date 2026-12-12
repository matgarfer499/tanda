import { mkdirSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { LOCAL_TOKEN } from "../playwright.config.ts";
import { ratedOn } from "../src/features/recipe/model.ts";
import { formatAmount, scaleAmount } from "../src/shared/amounts.ts";
import {
	day,
	expect,
	expectNoSidewaysScroll,
	test,
	type week as WeekType,
	week,
} from "./fixtures.ts";

const SHOTS = "/tmp/claude-1000/s/180726819875/scratchpad/shots";
mkdirSync(SHOTS, { recursive: true });

const LENTEJAS = "lentejas-con-verduras";
const lentejas = week.recipes[LENTEJAS];
const lentejasMethod = lentejas?.methods[0];
if (!lentejas || !lentejasMethod) throw new Error("the sample week lost the lentils");
/** The Wednesday dinner: the slot the lentils are cooked for. */
const DINNER = week.days[2]?.meals.find((meal) =>
	meal.dishes.some((d) => d.recipe === LENTEJAS),
)?.id;
if (!DINNER) throw new Error("no lentil dinner");

const nbsp = (text: string | null) => (text ?? "").replace(/ /g, " ");
const amountOf = (page: Page, food: string, list = "Ingredientes") =>
	page
		.getByRole("list", { name: list })
		.getByRole("listitem")
		.filter({ hasText: new RegExp(`^${food}`) })
		.locator("b");
const expectAmount = (locator: Locator, text: string) =>
	expect.poll(async () => nbsp(await locator.textContent())).toBe(nbsp(text));

/** What the screen must print for each ingredient: `amount x servings / yields`, formatted. */
const expected = (servings: number) =>
	lentejasMethod.ingredients.map((item) => ({
		food: item.food,
		text: item.amount
			? formatAmount(scaleAmount(item.amount, 1, servings, lentejas.yields))
			: item.household
				? undefined
				: "al gusto",
	}));

const kcalTile = (page: Page) =>
	page.getByRole("list", { name: "Nutrición por ración" }).getByRole("listitem").first();
const openSection = (page: Page, name: string) => page.getByRole("button", { name }).click();

test("shows the title, the times and the ingredients for the published servings", async ({
	page,
}) => {
	await page.goto(`/receta/${LENTEJAS}`);
	await expect(
		page.getByRole("heading", { level: 1, name: "Lentejas estofadas con verduras" }),
	).toBeVisible();
	await expect(page.locator("header").getByText("55 min, 20 de trabajo")).toBeVisible();
	await expect(page.getByRole("button", { name: "Ingredientes" })).toHaveAttribute(
		"aria-expanded",
		"true",
	);
	for (const { food, text } of expected(4)) {
		if (text) await expectAmount(amountOf(page, food), text);
	}
	await expectAmount(amountOf(page, "Lentejas pardinas"), "320 g");
	await expectAmount(amountOf(page, "Pimentón dulce"), "2 cdta");
	await expectAmount(amountOf(page, "Sal"), "al gusto");
	await expect(page.getByRole("button", { name: "Empezar a cocinar" })).toHaveCount(0);
	await expect(page.getByRole("link", { name: "Empezar a cocinar" })).toBeVisible();
	await expectNoSidewaysScroll(page);
	await page.screenshot({ path: `${SHOTS}/recipe-light-top.png` });
});

test("an assembled dish says how long it takes to put together", async ({ page }) => {
	await page.goto("/receta/yogur-con-fruta");
	await expect(page.getByText("Se monta en 3 min")).toBeVisible();
});

test("servings scale every amount, not the nutrition, and live in the URL", async ({ page }) => {
	await page.goto(`/receta/${LENTEJAS}`);
	await openSection(page, "Nutrición por ración");
	await expect(kcalTile(page)).toContainText("420");
	await expect(page.getByRole("button", { name: "Una ración más" })).toBeEnabled();

	await page.getByRole("button", { name: "Una ración más" }).click();
	await page.getByRole("button", { name: "Una ración más" }).click();
	await expect(page).toHaveURL(/servings=6/);
	await expect(page.getByRole("status", { name: "Raciones elegidas" })).toHaveText("6");

	for (const { food, text } of expected(6)) {
		if (text) await expectAmount(amountOf(page, food), text);
	}
	// By hand, so the formula is not only checked against itself: 320 g x 6 / 4, a count, a split
	// ingredient (the carrot goes in two steps), a millilitre amount and a kitchen measure.
	await expectAmount(amountOf(page, "Lentejas pardinas"), "480 g");
	await expectAmount(amountOf(page, "Ajo"), "3");
	await expectAmount(amountOf(page, "Zanahoria"), "300 g");
	await expectAmount(amountOf(page, "Aceite de oliva"), "45 ml");
	await expectAmount(amountOf(page, "Pimentón dulce"), "3 cdta");
	await expectAmount(amountOf(page, "Vinagre de Jerez"), "1,5 cda");
	await expect(kcalTile(page)).toContainText("420");

	await page.reload();
	await expect(page).toHaveURL(/servings=6/);
	await expect(page.getByRole("status", { name: "Raciones elegidas" })).toHaveText("6");
	await expectAmount(amountOf(page, "Lentejas pardinas"), "480 g");

	// The limits: 1 and 12.
	await page.goto(`/receta/${LENTEJAS}?servings=1`);
	await expect(page.getByRole("button", { name: "Una ración menos" })).toBeDisabled();
	await expectAmount(amountOf(page, "Lentejas pardinas"), "80 g");
	await page.goto(`/receta/${LENTEJAS}?servings=12`);
	await expect(page.getByRole("button", { name: "Una ración más" })).toBeDisabled();
	await expectAmount(amountOf(page, "Lentejas pardinas"), "960 g");
	await expectNoSidewaysScroll(page);
});

test("the amounts roll when the servings change", async ({ page }) => {
	await page.goto(`/receta/${LENTEJAS}`);
	await page.getByRole("button", { name: "Una ración más" }).click();
	const rolling = page.locator("main .recipe-roll").first();
	await expect(rolling).toBeVisible();
	const name = await rolling.evaluate((el) => getComputedStyle(el).animationName);
	expect(name).toBe("recipe-roll");
});

test("a recipe with two methods switches amounts, times and nutrition with the method", async ({
	page,
}) => {
	await page.goto("/receta/pollo-al-limon");
	const sarten = page.getByRole("radio", { name: "Sartén" });
	const freidora = page.getByRole("radio", { name: "Freidora de aire" });
	await expect(sarten).toBeChecked();
	await expect(page.locator("header").getByText("45 min, 30 de trabajo")).toBeVisible();
	await openSection(page, "Nutrición por ración");
	await expect(kcalTile(page)).toContainText("610");
	await expectAmount(amountOf(page, "Aceite de oliva"), "40 ml");
	await expectAmount(amountOf(page, "Pechuga de pollo"), "600 g");
	await page.screenshot({ path: `${SHOTS}/recipe-light-methods.png` });

	await freidora.click();
	await expect(freidora).toBeChecked();
	await expect(page).toHaveURL(/method=freidora-de-aire/);
	await expect(page.locator("header").getByText("40 min, 20 de trabajo")).toBeVisible();
	await expect(kcalTile(page)).toContainText("560");
	await expectAmount(amountOf(page, "Aceite de oliva"), "15 ml");

	await page.reload();
	await expect(page.getByRole("radio", { name: "Freidora de aire" })).toBeChecked();
	await expectAmount(amountOf(page, "Aceite de oliva"), "15 ml");
	await expect(page.getByRole("radio", { name: "Sartén" })).not.toBeChecked();
	await expectNoSidewaysScroll(page);
});

test("the steps open cook mode at the tapped step and carry the choices", async ({ page }) => {
	await page.goto(`/receta/${LENTEJAS}?servings=6&meal=${DINNER}`);
	await openSection(page, "Pasos");
	const rows = page
		.getByRole("list")
		.filter({ has: page.getByRole("link", { name: /Hacer el sofrito/ }) });
	await expect(rows.getByRole("link")).toHaveCount(4);
	await expect(rows.getByRole("link").first()).toContainText("Fuego medio-bajo, 8–10 min + 1 min");
	await page.screenshot({ path: `${SHOTS}/recipe-light-steps.png`, fullPage: true });
	await rows.getByRole("link", { name: /Cocer las lentejas/ }).click();
	await expect(page).toHaveURL(new RegExp(`/cocina/${LENTEJAS}\\?`));
	const url = new URL(page.url());
	expect(url.searchParams.get("step")).toBe("2");
	expect(url.searchParams.get("servings")).toBe("6");
	expect(url.searchParams.get("meal")).toBe(DINNER);
});

test("the start button opens cook mode from the first step with the same choices", async ({
	page,
}) => {
	await page.goto(`/receta/pollo-al-limon?servings=2&method=freidora-de-aire&step=3`);
	await page.getByRole("link", { name: "Empezar a cocinar" }).click();
	const url = new URL(page.url());
	expect(url.pathname).toBe("/cocina/pollo-al-limon");
	expect(url.searchParams.get("servings")).toBe("2");
	expect(url.searchParams.get("method")).toBe("freidora-de-aire");
	expect(url.searchParams.has("step")).toBe(false);
});

const stars = (page: Page, n: number) => page.getByRole("radio", { name: `${n} de 5 estrellas` });
const NOTE = "Qué cambiarías la próxima vez";
const ratingsOf = async (server: { writeBacks: () => Promise<{ ratings: unknown[] }> }) =>
	(await server.writeBacks()).ratings;

// A rating cannot be taken back and the latest write wins, so each test rates its own recipe.
test("five stars with their words: the group names the value, each star its number", async ({
	page,
}) => {
	await page.goto("/receta/salmon-con-patatas");
	const group = page.getByRole("radiogroup", { name: "Valoración del plato" });
	await expect(group.getByRole("radio")).toHaveCount(5);
	await expect(group).toHaveAccessibleDescription("Toca una estrella");
	for (const [n, word] of [
		[1, "No repetir"],
		[2, "Flojo"],
		[3, "Correcto"],
		[4, "Bueno"],
		[5, "Excelente"],
	] as const) {
		await stars(page, n).click();
		await expect(stars(page, n)).toBeChecked();
		await expect(group).toHaveAccessibleDescription(word);
		await expect(page.getByText(word, { exact: true })).toBeVisible();
		// The stars up to the chosen one are filled.
		await expect(group.locator("[role=radio][data-on]")).toHaveCount(n);
	}
	// Each is a target of at least 44 pt.
	for (const box of await Promise.all([1, 2, 3, 4, 5].map((n) => stars(page, n).boundingBox()))) {
		expect(box && box.width >= 44 && box.height >= 44, "star target size").toBe(true);
	}
});

test("stars reach the API, survive a reload, and 3 then 5 writes 5", async ({ page, server }) => {
	await page.goto("/receta/salmon-con-patatas");
	await expect(stars(page, 3)).not.toBeChecked();
	await stars(page, 3).click();
	await expect(stars(page, 3)).toBeChecked();
	await expect
		.poll(() => ratingsOf(server))
		.toEqual([
			expect.objectContaining({
				recipe: "salmon-con-patatas",
				stars: 3,
				note: "",
				date: day(2),
			}),
		]);
	expect(Object.keys((await ratingsOf(server))[0] ?? {}).sort()).toEqual(
		["at", "date", "note", "recipe", "stars", "week_id"].sort(),
	);

	await stars(page, 5).click();
	await expect(stars(page, 5)).toBeChecked();
	await expect
		.poll(() => ratingsOf(server))
		.toEqual([expect.objectContaining({ recipe: "salmon-con-patatas", stars: 5 })]);

	await page.reload();
	await expect(stars(page, 5)).toBeChecked();
	await expect(stars(page, 3)).not.toBeChecked();
	await expect(page.getByText("Excelente", { exact: true })).toBeVisible();
	await stars(page, 5).scrollIntoViewIfNeeded();
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${SHOTS}/recipe-light-stars-5.png` });
	await expect(page.getByText(`Valorada el ${ratedOn(day(2))}`)).toBeVisible();
	await expectNoSidewaysScroll(page);
});

test("tapping the stars quickly ends on the last one, on screen and in the API", async ({
	page,
	server,
}) => {
	await page.goto("/receta/salmon-con-patatas");
	for (const n of [1, 2, 3, 4, 2, 5, 3]) await stars(page, n).click();
	await expect(stars(page, 3)).toBeChecked();
	await expect.poll(async () => (await ratingsOf(server)).at(0)).toMatchObject({ stars: 3 });
	// Nothing late (a slow answer from the API) moves it back.
	await page.waitForTimeout(1500);
	await expect(stars(page, 3)).toBeChecked();
	await expect(page.getByText("Correcto", { exact: true })).toBeVisible();
	expect(await ratingsOf(server)).toEqual([expect.objectContaining({ stars: 3 })]);
});

test("tapping the star that is already chosen keeps the rating and writes nothing", async ({
	page,
	server,
}) => {
	await page.goto("/receta/salmon-con-patatas");
	await stars(page, 4).click();
	await expect.poll(() => ratingsOf(server)).toHaveLength(1);
	const first = (await ratingsOf(server))[0];
	await stars(page, 4).click();
	await stars(page, 4).click();
	await expect(stars(page, 4)).toBeChecked();
	await page.waitForTimeout(500);
	expect(await ratingsOf(server)).toEqual([first]);
});

test("the note is kept when the stars change, and the stars when the note changes", async ({
	page,
	server,
}) => {
	await page.goto("/receta/salmon-con-patatas");
	await stars(page, 3).click();
	await page.getByLabel(NOTE).fill("Más pimentón la próxima vez");
	await expect
		.poll(() => ratingsOf(server))
		.toContainEqual(
			expect.objectContaining({
				recipe: "salmon-con-patatas",
				stars: 3,
				note: "Más pimentón la próxima vez",
				date: day(2),
			}),
		);

	// Changing the mind keeps the note.
	await stars(page, 5).click();
	await expect
		.poll(() => ratingsOf(server))
		.toEqual([
			expect.objectContaining({
				stars: 5,
				note: "Más pimentón la próxima vez",
				date: day(2),
			}),
		]);

	// Changing the note keeps the stars and the day it was eaten.
	await page.getByLabel(NOTE).fill("Menos sal");
	await expect
		.poll(() => ratingsOf(server))
		.toEqual([expect.objectContaining({ stars: 5, note: "Menos sal", date: day(2) })]);

	await page.reload();
	await expect(stars(page, 5)).toBeChecked();
	await expect(page.getByLabel(NOTE)).toHaveValue("Menos sal");
	await expect(page.getByPlaceholder("¿Qué cambiarías la próxima vez?")).toBeVisible();
});

test("a note typed before choosing travels with the stars", async ({ page, server }) => {
	await page.goto("/receta/ensalada-de-garbanzos");
	await page.getByLabel(NOTE).fill("Quedó espesa");
	await stars(page, 2).click();
	await expect
		.poll(() => ratingsOf(server))
		.toContainEqual(
			expect.objectContaining({ recipe: "ensalada-de-garbanzos", stars: 2, note: "Quedó espesa" }),
		);
});

test("the arrow keys move the choice like any radio group", async ({ page, server }) => {
	await page.goto("/receta/ensalada-de-garbanzos");
	await stars(page, 1).focus();
	await page.keyboard.press("ArrowRight");
	await expect(stars(page, 2)).toBeChecked();
	await page.keyboard.press("ArrowRight");
	await expect(stars(page, 3)).toBeChecked();
	await expect(stars(page, 3)).toBeFocused();
	await page.keyboard.press("End");
	await expect(stars(page, 5)).toBeChecked();
	await page.keyboard.press("ArrowRight");
	await expect(stars(page, 5)).toBeChecked();
	await expect
		.poll(() => ratingsOf(server))
		.toEqual([expect.objectContaining({ recipe: "ensalada-de-garbanzos", stars: 5 })]);
});

test("the ingredients are one plain list in the published order, without group headings", async ({
	page,
}) => {
	await page.goto("/receta/pollo-al-limon");
	const items = page.getByRole("list", { name: "Ingredientes" }).getByRole("listitem");
	const method = week.recipes["pollo-al-limon"]?.methods[0];
	await expect(items).toHaveCount(method?.ingredients.length ?? -1);
	const foods = (method?.ingredients ?? []).map((item) => item.food);
	await expect(items).toHaveText(foods.map((food) => new RegExp(`^${food}`)));
	for (const group of ["El pollo", "El arroz", "Las verduras"]) {
		await expect(page.getByText(group, { exact: true })).toHaveCount(0);
	}
});

test("'Cocinado' is written under the meal in the URL and can be undone", async ({
	page,
	server,
}) => {
	await page.goto(`/receta/${LENTEJAS}?meal=${DINNER}`);
	const cooked = page.getByRole("button", { name: "Cocinado" });
	await expect(cooked).toHaveAttribute("aria-pressed", "false");
	await cooked.click();
	await expect(cooked).toHaveAttribute("aria-pressed", "true");
	await expect
		.poll(async () => (await server.writeBacks()).cooked)
		.toMatchObject([{ meal: DINNER, recipe: LENTEJAS, cooked: true }]);

	await page.reload();
	await expect(page.getByRole("button", { name: "Cocinado" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await page.getByRole("button", { name: "Cocinado" }).click();
	await expect(page.getByRole("button", { name: "Cocinado" })).toHaveAttribute(
		"aria-pressed",
		"false",
	);
	await expect
		.poll(async () => (await server.writeBacks()).cooked)
		.toMatchObject([{ meal: DINNER, recipe: LENTEJAS, cooked: false }]);
});

test("without a meal of this week that holds the dish there is nothing to mark cooked", async ({
	page,
}) => {
	await page.goto(`/receta/${LENTEJAS}`);
	await expect(stars(page, 5)).toBeVisible();
	await expect(page.getByRole("button", { name: "Cocinado" })).toHaveCount(0);
	await page.goto(`/receta/${LENTEJAS}?meal=${week.days[0]?.meals[0]?.id}`);
	await expect(stars(page, 5)).toBeVisible();
	await expect(page.getByRole("button", { name: "Cocinado" })).toHaveCount(0);
});

test.describe("the cook's own photo", () => {
	test.use({ serviceWorkers: "block" });
	test.afterEach(async ({ request }) => {
		await request.delete(`/api/photos/${LENTEJAS}`, {
			headers: { authorization: `Bearer ${process.env.E2E_TOKEN || LOCAL_TOKEN}` },
		});
	});

	test("an upload reaches the API and replaces the hero", async ({ page, request }) => {
		await page.goto(`/receta/${LENTEJAS}`);
		const hero = page.locator("main img").first();
		await expect(hero).toHaveCount(0); // the sample has no published picture: a tinted tile

		const bytes = await page.evaluate(async () => {
			const canvas = document.createElement("canvas");
			canvas.width = 320;
			canvas.height = 240;
			const draw = canvas.getContext("2d");
			if (!draw) throw new Error("no 2d");
			draw.fillStyle = "#c2410c";
			draw.fillRect(0, 0, 320, 240);
			draw.fillStyle = "#facc15";
			draw.fillRect(60, 50, 200, 140);
			const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
			return Array.from(new Uint8Array((await blob?.arrayBuffer()) ?? []));
		});
		expect(bytes.length).toBeGreaterThan(100);
		await page.locator("[data-testid=photo-input]").setInputFiles({
			name: "plato.jpg",
			mimeType: "image/jpeg",
			buffer: Buffer.from(bytes),
		});

		const headers = { authorization: `Bearer ${process.env.E2E_TOKEN || LOCAL_TOKEN}` };
		await expect
			.poll(async () => {
				const response = await request.get("/api/photos", { headers });
				return ((await response.json()) as { photos: { recipe: string }[] }).photos.map(
					(photo) => photo.recipe,
				);
			})
			.toContain(LENTEJAS);
		await expect(hero).toBeVisible();
		await expect(hero).toHaveAttribute("src", /^blob:/);
		await expect(page.getByRole("button", { name: "Añadir tu foto" })).toBeEnabled();
		await page.screenshot({ path: `${SHOTS}/recipe-light-own-photo.png` });

		await page.reload();
		await expect(page.locator("main img").first()).toHaveAttribute("src", /^blob:/);
	});

	test("a photo that cannot be sent says so", async ({ page }) => {
		await page.goto(`/receta/${LENTEJAS}`);
		// Photos need a connection: nothing is queued for later.
		await page.route("**/api/photos/*", (route) =>
			route.request().method() === "PUT" ? route.abort("internetdisconnected") : route.continue(),
		);
		await page.locator("[data-testid=photo-input]").setInputFiles({
			name: "plato.jpg",
			mimeType: "image/jpeg",
			buffer: Buffer.from(
				"/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
				"base64",
			),
		});
		await expect(page.getByText("No se pudo subir la foto")).toBeVisible();
		await expect(page.getByRole("button", { name: "Añadir tu foto" })).toBeEnabled();
		await expect(page.locator("main img")).toHaveCount(0);
	});
});

test("the published picture shows with its credit", async ({ page, server }) => {
	const url = "https://img.example.test/lentejas.jpg";
	const withImage = structuredClone(week) as typeof WeekType;
	const recipe = withImage.recipes[LENTEJAS];
	if (!recipe) throw new Error("no recipe");
	recipe.image = {
		url,
		kind: "commons",
		credit: "«French Lentil Soup», J Doll, CC BY 3.0, Wikimedia Commons",
		credit_url: "https://commons.example.test/doll",
	};
	await server.publish(withImage);
	const jpeg = Buffer.from(
		"/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
		"base64",
	);
	await page.route(url, (route) => route.fulfill({ contentType: "image/jpeg", body: jpeg }));
	await page.goto(`/receta/${LENTEJAS}`);
	await expect(page.locator("main img").first()).toHaveAttribute("src", url);
	const credit = page.getByRole("link", { name: /French Lentil Soup/ });
	await expect(credit).toHaveAttribute("href", "https://commons.example.test/doll");
	await expect(page.getByText("Foto:")).toBeVisible();
});

test("El plato lists the equipment, how the dish keeps and where it came from", async ({
	page,
}) => {
	await page.goto("/receta/pollo-al-limon");
	await openSection(page, "El plato");
	await expect(page.getByText("La receta está escrita para 4 raciones")).toBeVisible();
	const equipment = page.getByRole("list", { name: "Material" });
	await expect(equipment.getByRole("listitem")).toHaveText([
		/Sartén de 28 cm/,
		/Cazo de 2 l con tapa/,
		/4 tuppers/,
	]);
	await expect(equipment.locator("svg.vessel-svg")).toHaveCount(2);
	await expect(page.getByText("Nevera o congelador")).toBeVisible();
	await expect(page.getByText("Aguanta")).toHaveCount(0); // fridge_days is null in the sample
	await expect(
		page.getByText("Microondas, tapado, removiendo a mitad, hasta que humee por todo."),
	).toBeVisible();
	await expect(page.getByText("De dónde sale")).toBeVisible();
	await page.screenshot({ path: `${SHOTS}/recipe-light-plato.png`, fullPage: true });
	await expectNoSidewaysScroll(page);
});

test("a recipe that is not in the week says so and offers the way back", async ({ page }) => {
	await page.goto("/receta/no-existe");
	await expect(
		page.getByRole("heading", { level: 1, name: "Esta receta no está en esta semana" }),
	).toBeVisible();
	await expectNoSidewaysScroll(page);
	await page.getByRole("link", { name: "Volver a Hoy" }).click();
	await expect(page).toHaveURL(/\/$/);
});

test("the back button goes home when there is nowhere to go back to", async ({ page }) => {
	await page.goto(`/receta/${LENTEJAS}`);
	await page.getByRole("button", { name: "Volver" }).click();
	await expect(page).toHaveURL(/\/$/);
});

test("the photo gives way as the page scrolls, and the dock stays in reach", async ({ page }) => {
	await page.goto(`/receta/${LENTEJAS}`);
	const photo = page.getByTestId("hero-photo");
	const before = await photo.evaluate((el) => getComputedStyle(el).transform);
	await page.evaluate(() => window.scrollTo(0, 260));
	await expect.poll(() => photo.evaluate((el) => getComputedStyle(el).transform)).not.toBe(before);
	const dock = await page.getByRole("link", { name: "Empezar a cocinar" }).boundingBox();
	expect(dock && dock.y > 852 * 0.66, "the main action is in the bottom third").toBe(true);
	expect(dock && dock.height >= 44).toBe(true);
	await expectNoSidewaysScroll(page);
});

const SECTIONS = ["El plato", "Nutrición por ración", "Ingredientes", "Pasos"];
type Span = [number, number];
type Frame = { item: Span; trigger: Span; panel: Span | null; next: number; overflow: string };

/** Starts recording, on every frame, where a section's tile, header and panel are. */
async function watchFold(page: Page, name: string) {
	await page.evaluate((title) => {
		const w = window as unknown as { __fold: Frame[]; __watch: boolean };
		w.__fold = [];
		w.__watch = true;
		const trigger = [...document.querySelectorAll("button")].find(
			(b) => b.textContent?.trim() === title,
		);
		const item = trigger?.closest("[data-fold]");
		if (!trigger || !item) throw new Error(`no section ${title}`);
		const span = (el: Element): Span => {
			const box = el.getBoundingClientRect();
			return [box.top, box.bottom];
		};
		const tick = () => {
			const panel = item.querySelector("[data-fold-panel]");
			const next =
				item.nextElementSibling ?? document.getElementById("after-eating")?.parentElement;
			w.__fold.push({
				item: span(item),
				trigger: span(trigger),
				panel: panel ? span(panel) : null,
				next: next ? span(next)[0] : Number.POSITIVE_INFINITY,
				overflow: panel ? getComputedStyle(panel).overflow : "",
			});
			if (w.__watch) requestAnimationFrame(tick);
		};
		tick();
	}, name);
}
async function stopFold(page: Page) {
	return page.evaluate(() => {
		const w = window as unknown as { __fold: Frame[]; __watch: boolean };
		w.__watch = false;
		return w.__fold;
	});
}
/** What must hold in every frame of a section opening or closing. */
function expectFoldInsideItsBox(frames: Frame[]) {
	expect(frames.length, "frames recorded").toBeGreaterThan(1);
	for (const [n, frame] of frames.entries()) {
		const at = `frame ${n}`;
		// The title never leaves its own tile.
		expect(frame.trigger[1], `${at}: the title is inside the tile`).toBeLessThanOrEqual(
			frame.item[1] + 0.5,
		);
		// The tile never reaches into the next card, and the panel is clipped to its own box.
		expect(frame.item[1], `${at}: the tile stops before the next card`).toBeLessThanOrEqual(
			frame.next + 1.5,
		);
		if (frame.panel) {
			expect(["hidden", "clip"], `${at}: the panel clips`).toContain(frame.overflow);
			expect(frame.panel[1], `${at}: the panel ends inside the tile`).toBeLessThanOrEqual(
				frame.item[1] + 0.5,
			);
		}
	}
}
const stepRows = (page: Page) =>
	page.getByRole("link", {
		name: /Hacer el sofrito|Añadir el pimentón|Cocer las lentejas|Salar y terminar/,
	});

test("a section that closes keeps its title and its content inside its box, all four", async ({
	page,
}) => {
	await page.goto(`/receta/${LENTEJAS}`);
	for (const name of SECTIONS) {
		const header = page.getByRole("button", { name });
		if ((await header.getAttribute("aria-expanded")) !== "true") await header.click();
		await expect(header).toHaveAttribute("aria-expanded", "true");
		await page.waitForTimeout(900);
		await watchFold(page, name);
		await header.click();
		await expect(header).toHaveAttribute("aria-expanded", "false");
		await page.waitForTimeout(1200);
		expectFoldInsideItsBox(await stopFold(page));
	}
	// Closed means gone: no step row is left to be seen, and the card below sits under the header.
	await openSection(page, "Pasos");
	await expect(stepRows(page)).toHaveCount(4);
	await openSection(page, "Pasos");
	await expect(stepRows(page)).toHaveCount(0);
	await page.waitForTimeout(800);
	const header = await page.getByRole("button", { name: "Pasos" }).boundingBox();
	const after = await page.locator("#after-eating").locator("..").boundingBox();
	expect(header && after && after.y >= header.y + header.height, "next card below the header").toBe(
		true,
	);
	await expectNoSidewaysScroll(page);
	await page.screenshot({ path: `${SHOTS}/recipe-light-folds-closed.png` });
});

test("opening and closing a section quickly, over and over, ends where the last tap says", async ({
	page,
}) => {
	await page.goto(`/receta/${LENTEJAS}`);
	const pasos = page.getByRole("button", { name: "Pasos" });
	await expect(pasos).toBeVisible();
	// Clear of the floating "Cocinar": with other fonts the header can come to rest under it.
	await pasos.evaluate((element) => element.scrollIntoView({ block: "center" }));
	await watchFold(page, "Pasos");
	for (let n = 0; n < 7; n++) {
		await pasos.click();
		await page.waitForTimeout(70);
	}
	// Seven taps from closed: open.
	await expect(pasos).toHaveAttribute("aria-expanded", "true");
	await expect(stepRows(page)).toHaveCount(4);
	await page.waitForTimeout(900);
	for (let n = 0; n < 3; n++) {
		await pasos.click();
		await page.waitForTimeout(90);
	}
	await expect(pasos).toHaveAttribute("aria-expanded", "false");
	await expect(stepRows(page)).toHaveCount(0);
	await page.waitForTimeout(900);
	expectFoldInsideItsBox(await stopFold(page));
	await expect(pasos).toHaveAttribute("aria-expanded", "false");
	await expectNoSidewaysScroll(page);
});

test.describe("with a mouse", () => {
	test.use({ isMobile: false, hasTouch: false });
	/** Whether `inner` lies inside `outer`, to half a pixel. */
	const inside = (
		inner: { x: number; y: number; width: number; height: number },
		outer: { x: number; y: number; width: number; height: number },
	) =>
		inner.x >= outer.x - 0.5 &&
		inner.y >= outer.y - 0.5 &&
		inner.x + inner.width <= outer.x + outer.width + 0.5 &&
		inner.y + inner.height <= outer.y + outer.height + 0.5;

	test("the header has no underline and a soft highlight inside its own tile", async ({ page }) => {
		await page.goto(`/receta/${LENTEJAS}`);
		const header = page.getByRole("button", { name: "Pasos" });
		await header.scrollIntoViewIfNeeded();
		await page.mouse.move(2, 2);
		const rest = await header.evaluate((el) => getComputedStyle(el).backgroundColor);
		await header.hover();
		await page.waitForTimeout(400);
		const hovered = await header.evaluate((el) => {
			const style = getComputedStyle(el);
			return { line: style.textDecorationLine, background: style.backgroundColor };
		});
		expect(hovered.line).toBe("none");
		expect(hovered.background, "a highlight under the mouse").not.toBe(rest);
		const tile = await header.locator("xpath=ancestor::*[@data-fold][1]").boundingBox();
		const box = await header.boundingBox();
		expect(tile && box && inside(box, tile), "the highlight stays in its tile").toBe(true);
		await page.screenshot({ path: `${SHOTS}/recipe-light-fold-hover.png` });
	});

	test("step rows stay inside the card under the pointer, hovered and pressed", async ({
		page,
	}) => {
		await page.goto(`/receta/${LENTEJAS}`);
		await openSection(page, "Pasos");
		await expect(stepRows(page)).toHaveCount(4);
		await page.waitForTimeout(900);
		const panel = page.locator("[data-fold-panel]").filter({ has: stepRows(page).first() });
		await panel.scrollIntoViewIfNeeded();
		const rows = stepRows(page);
		for (let n = 0; n < 4; n++) {
			const row = rows.nth(n);
			await row.hover();
			await page.waitForTimeout(700);
			const area = await panel.boundingBox();
			const hovered = await row.boundingBox();
			expect(area && hovered && inside(hovered, area), `row ${n} hovered`).toBe(true);
			await page.mouse.down();
			await page.waitForTimeout(500);
			const pressed = await row.boundingBox();
			expect(area && pressed && inside(pressed, area), `row ${n} pressed`).toBe(true);
			if (n === 1) await page.screenshot({ path: `${SHOTS}/recipe-light-steps-pressed.png` });
			await page.mouse.move(2, 2); // let go away from the link: no navigation
			await page.mouse.up();
		}
		await page.mouse.move(2, 2);
		await row0Screenshot(page);
		await expectNoSidewaysScroll(page);
	});

	test("the buttons of the last card stay inside it under the pointer", async ({ page }) => {
		await page.goto(`/receta/${LENTEJAS}?meal=${DINNER}`);
		const card = page.locator("#after-eating").locator("..");
		await card.scrollIntoViewIfNeeded();
		await page.waitForTimeout(500);
		const targets = [
			stars(page, 1),
			stars(page, 5),
			page.getByRole("button", { name: "Cocinado" }),
			page.getByRole("button", { name: "Añadir tu foto" }),
		];
		for (const target of targets) {
			await target.scrollIntoViewIfNeeded();
			await target.hover();
			await page.waitForTimeout(700);
			const area = await card.boundingBox();
			const hovered = await target.boundingBox();
			expect(area && hovered && inside(hovered, area), "hovered").toBe(true);
			await page.mouse.down();
			await page.waitForTimeout(400);
			const pressed = await target.boundingBox();
			expect(area && pressed && inside(pressed, area), "pressed").toBe(true);
			await page.mouse.up();
			await page.mouse.move(2, 2);
		}
	});
});

async function row0Screenshot(page: Page) {
	await stepRows(page).nth(1).hover();
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${SHOTS}/recipe-light-steps-hover.png` });
}

/** Records the `--d` (the wait before filling) a star was given, and the delay the browser computed. */
async function watchStar(page: Page, n: number) {
	await page.evaluate((star) => {
		const w = window as unknown as { __star: string[] };
		w.__star = [];
		const button = document.querySelector(`[role=radio][aria-label="${star} de 5 estrellas"]`);
		const shape = button?.querySelector("svg");
		if (!button || !shape) throw new Error("no star");
		new MutationObserver(() =>
			w.__star.push(`${button.getAttribute("style")}|${getComputedStyle(shape).transitionDelay}`),
		).observe(button, { attributes: true, attributeFilter: ["style"] });
	}, n);
}
const starLog = (page: Page) =>
	page.evaluate(() => (window as unknown as { __star: string[] }).__star);

test("new stars fill one after another, 60 ms apart", async ({ page }) => {
	await page.goto("/receta/salmon-con-patatas");
	await expect(stars(page, 3)).toBeVisible();
	await watchStar(page, 3);
	await stars(page, 3).click();
	await expect(stars(page, 3)).toBeChecked();
	// 0 to 3: the third star waits for the first two.
	expect((await starLog(page)).join("\n")).toMatch(/--d: 120ms;[^\n]*\|0\.12s/);
});

test.describe("reduced motion", () => {
	test.use({ reducedMotion: "reduce" });
	test("the stars fill at once, with no wait", async ({ page }) => {
		await page.goto("/receta/salmon-con-patatas");
		await expect(stars(page, 3)).toBeVisible();
		await watchStar(page, 3);
		await stars(page, 3).click();
		await expect(stars(page, 3)).toBeChecked();
		const log = await starLog(page);
		expect(log.join("\n")).toContain("--d: 120ms;");
		for (const entry of log) expect(entry.split("|")[1]).toMatch(/^0s(, 0s)*$/);
	});
});

test("the last rating of the dish, from an earlier week, is shown with its note", async ({
	page,
	server,
	request,
}) => {
	const back = (date: string) => {
		const moved = new Date(`${date}T12:00:00Z`);
		moved.setUTCDate(moved.getUTCDate() - 7);
		return moved.toISOString().slice(0, 10);
	};
	const earlier = JSON.parse(
		JSON.stringify(week).replace(/\d{4}-\d{2}-\d{2}(?!T)/g, back),
	) as typeof WeekType;
	const eaten = earlier.days[1]?.date ?? "";
	await server.publish(earlier);
	try {
		await server.write({
			ratings: [
				{
					week_id: earlier.week_id,
					recipe: "salmon-con-patatas",
					stars: 4,
					note: "Menos sal",
					date: eaten,
					at: new Date().toISOString(),
				},
			],
		});
		await page.goto("/receta/salmon-con-patatas");
		const last = page.getByRole("region", { name: "La última vez" });
		await expect(last).toContainText(`(${ratedOn(eaten)}): 4 de 5, bueno`);
		await expect(last).toContainText("«Menos sal»");
		// This week's own rating is a separate thing: still empty.
		await expect(stars(page, 4)).not.toBeChecked();
		await last.scrollIntoViewIfNeeded();
		await page.waitForTimeout(600);
		await page.screenshot({ path: `${SHOTS}/recipe-light-previous.png` });
		await expectNoSidewaysScroll(page);
		// A dish nobody rated before shows nothing.
		await page.goto(`/receta/${LENTEJAS}`);
		await expect(stars(page, 1)).toBeVisible();
		await expect(page.getByRole("region", { name: "La última vez" })).toHaveCount(0);
	} finally {
		await request.delete(`/api/weeks/${earlier.week_id}`, {
			headers: { authorization: `Bearer ${process.env.E2E_TOKEN || LOCAL_TOKEN}` },
		});
	}
});

test.describe("dark", () => {
	test.use({ colorScheme: "dark" });
	test("the recipe reads in dark mode", async ({ page }) => {
		await page.goto(`/receta/${LENTEJAS}?meal=${DINNER}`);
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await page.screenshot({ path: `${SHOTS}/recipe-dark-top.png` });
		await openSection(page, "Pasos");
		await openSection(page, "Nutrición por ración");
		await page.screenshot({ path: `${SHOTS}/recipe-dark-full.png`, fullPage: true });
		await expectNoSidewaysScroll(page);
	});

	test("the stars read in dark mode, empty and chosen", async ({ page }) => {
		await page.goto(`/receta/${LENTEJAS}?meal=${DINNER}`);
		await stars(page, 4).scrollIntoViewIfNeeded();
		await page.waitForTimeout(500);
		await page.screenshot({ path: `${SHOTS}/recipe-dark-stars-empty.png` });
		await stars(page, 4).click();
		await expect(stars(page, 4)).toBeChecked();
		await page.waitForTimeout(900);
		await page.screenshot({ path: `${SHOTS}/recipe-dark-stars-4.png` });
		await expectNoSidewaysScroll(page);
	});
});

// What the owner saw: desktop, dark, a mouse over the folding sections and the step rows.
test.describe("dark with a mouse", () => {
	test.use({ colorScheme: "dark", isMobile: false, hasTouch: false });
	test("the header and the step rows under the pointer, as in the owner's recordings", async ({
		page,
	}) => {
		await page.goto(`/receta/${LENTEJAS}`);
		const header = page.getByRole("button", { name: "Pasos" });
		await header.click();
		await expect(stepRows(page)).toHaveCount(4);
		await page.waitForTimeout(900);
		await header.hover();
		await page.waitForTimeout(500);
		await page.screenshot({ path: `${SHOTS}/recipe-dark-mouse-header.png` });
		await stepRows(page).nth(1).hover();
		await page.waitForTimeout(700);
		await page.screenshot({ path: `${SHOTS}/recipe-dark-mouse-row.png` });
		await header.click();
		await page.waitForTimeout(150);
		await page.screenshot({ path: `${SHOTS}/recipe-dark-mouse-closing.png` });
		await page.waitForTimeout(900);
		await page.screenshot({ path: `${SHOTS}/recipe-dark-mouse-closed.png` });
		await expect(stepRows(page)).toHaveCount(0);
	});
});

test("the methods are one stop for Tab and the arrow keys move the choice", async ({ page }) => {
	await page.goto("/receta/pollo-al-limon");
	const methods = page.getByRole("radiogroup", { name: "Cómo cocinarlo" });
	await methods.getByRole("radio", { name: "Sartén" }).focus();
	await page.keyboard.press("ArrowDown");
	await expect(methods.getByRole("radio", { name: "Freidora de aire" })).toBeChecked();
	await expect(methods.getByRole("radio", { name: "Freidora de aire" })).toBeFocused();
	await page.keyboard.press("ArrowUp");
	await page.keyboard.press("ArrowUp");
	await expect(methods.getByRole("radio", { name: "Horno" })).toBeChecked();
	await expect(methods.getByRole("radio", { name: "Sartén" })).toHaveAttribute("tabindex", "-1");
});
