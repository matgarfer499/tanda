import { mkdirSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { LOCAL_TOKEN } from "../playwright.config.ts";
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
	await expect(page.getByText("55 min, 20 de trabajo")).toBeVisible();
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
	await expect(page.getByText("45 min, 30 de trabajo")).toBeVisible();
	await openSection(page, "Nutrición por ración");
	await expect(kcalTile(page)).toContainText("610");
	await expectAmount(amountOf(page, "Aceite de oliva"), "40 ml");
	// The groups of the recipe each have their own list.
	await expectAmount(amountOf(page, "Pechuga de pollo", "El pollo"), "600 g");
	await page.screenshot({ path: `${SHOTS}/recipe-light-methods.png` });

	await freidora.click();
	await expect(freidora).toBeChecked();
	await expect(page).toHaveURL(/method=freidora-de-aire/);
	await expect(page.getByText("40 min, 20 de trabajo")).toBeVisible();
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

// A rating cannot be taken back and the latest write wins, so each test rates its own recipe.
test("a rating and its note reach the API and survive a reload", async ({ page, server }) => {
	await page.goto("/receta/salmon-con-patatas");
	const loved = page.getByRole("button", { name: "Me encantó" });
	await expect(loved).toHaveAttribute("aria-pressed", "false");
	await loved.click();
	await expect(loved).toHaveAttribute("aria-pressed", "true");
	await expect
		.poll(async () => (await server.writeBacks()).ratings)
		.toContainEqual(
			expect.objectContaining({
				recipe: "salmon-con-patatas",
				rating: "loved",
				note: "",
				date: day(2),
			}),
		);

	await page.getByLabel("Nota sobre el plato").fill("Más pimentón la próxima vez");
	await expect
		.poll(async () => (await server.writeBacks()).ratings)
		.toContainEqual(
			expect.objectContaining({
				recipe: "salmon-con-patatas",
				rating: "loved",
				note: "Más pimentón la próxima vez",
			}),
		);

	// Changing the mind keeps the note.
	await page.getByRole("button", { name: "Nunca más" }).click();
	await expect
		.poll(async () => (await server.writeBacks()).ratings)
		.toContainEqual(
			expect.objectContaining({
				recipe: "salmon-con-patatas",
				rating: "never_again",
				note: "Más pimentón la próxima vez",
			}),
		);

	await page.reload();
	await expect(page.getByRole("button", { name: "Nunca más" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("button", { name: "Me encantó" })).toHaveAttribute(
		"aria-pressed",
		"false",
	);
	await expect(page.getByLabel("Nota sobre el plato")).toHaveValue("Más pimentón la próxima vez");
	await expectNoSidewaysScroll(page);
});

test("a note typed before choosing travels with the rating", async ({ page, server }) => {
	await page.goto("/receta/ensalada-de-garbanzos");
	await page.getByLabel("Nota sobre el plato").fill("Quedó espesa");
	await page.getByRole("button", { name: "Me gustó", exact: true }).click();
	await expect
		.poll(async () => (await server.writeBacks()).ratings)
		.toContainEqual(
			expect.objectContaining({
				recipe: "ensalada-de-garbanzos",
				rating: "liked",
				note: "Quedó espesa",
			}),
		);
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
	await expect(page.getByRole("button", { name: "Me encantó" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Cocinado" })).toHaveCount(0);
	await page.goto(`/receta/${LENTEJAS}?meal=${week.days[0]?.meals[0]?.id}`);
	await expect(page.getByRole("button", { name: "Me encantó" })).toBeVisible();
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
});
