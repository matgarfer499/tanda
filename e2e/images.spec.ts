import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { LOCAL_TOKEN } from "../playwright.config.ts";
import { expect, expectNoSidewaysScroll, test, week } from "./fixtures.ts";

const SHOTS = "/tmp/claude-1000/s/180726819875/scratchpad/shots";
mkdirSync(SHOTS, { recursive: true });

const LENTEJAS = "lentejas-con-verduras";
const headers = { authorization: `Bearer ${process.env.E2E_TOKEN || LOCAL_TOKEN}` };

/** A JPEG drawn in the browser, as the publisher would send it. */
async function jpeg(page: Page, width: number, height: number, quality: number, hue: number) {
	await page.goto("/icon.svg");
	const bytes = await page.evaluate(
		async ([w, h, q, hu]) => {
			const canvas = new OffscreenCanvas(w, h);
			const draw = canvas.getContext("2d");
			if (!draw) throw new Error("no 2d");
			const fill = draw.createLinearGradient(0, 0, w, h);
			fill.addColorStop(0, `hsl(${hu} 80% 55%)`);
			fill.addColorStop(1, `hsl(${hu + 60} 70% 35%)`);
			draw.fillStyle = fill;
			draw.fillRect(0, 0, w, h);
			draw.fillStyle = "#fde68a";
			draw.beginPath();
			draw.arc(w / 2, h / 2, h / 3, 0, Math.PI * 2);
			draw.fill();
			const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: q });
			return Array.from(new Uint8Array(await blob.arrayBuffer()));
		},
		[width, height, quality, hue] as const,
	);
	return Buffer.from(bytes);
}

/** What the coach does: the picture and its 24 px preview in one request. */
async function publish(
	page: Page,
	request: import("@playwright/test").APIRequestContext,
	recipe: string,
	hue: number,
) {
	const full = await jpeg(page, 640, 480, 0.8, hue);
	const preview = await jpeg(page, 24, 18, 0.5, hue);
	expect(preview.length).toBeLessThanOrEqual(2048);
	const response = await request.put(`/api/images/${recipe}`, {
		headers: { ...headers, "x-preview": preview.toString("base64") },
		data: full,
	});
	expect(response.ok(), "PUT image").toBe(true);
	return { full, preview };
}

/** The tests share the database: nothing a test uploaded may outlive it, even when it fails. */
test.afterEach(async ({ request }) => {
	const list = await request.get("/api/images", { headers });
	const { images } = (await list.json()) as { images: { recipe: string }[] };
	// Only what these tests upload: against the deployed app the list also holds real pictures.
	const ours = (recipe: string) => recipe in week.recipes || recipe.startsWith("plato-de-prueba-");
	for (const { recipe } of images.filter(({ recipe }) => ours(recipe)))
		await request.delete(`/api/images/${recipe}`, { headers });
	await request.delete(`/api/photos/${LENTEJAS}`, { headers });
});

test.describe("the publisher's picture", () => {
	test.use({ serviceWorkers: "block" });

	test("shows the blurred preview at once and the whole picture over it", async ({
		page,
		request,
	}) => {
		await publish(page, request, LENTEJAS, 20);
		// The whole picture is held back, as on a slow line: only the list has arrived.
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		await page.route(`**/api/images/${LENTEJAS}?at=*`, async (route) => {
			await gate;
			await route.continue();
		});

		await page.goto("/");
		const preview = page.locator('main img[src^="data:image/jpeg"]').first();
		await expect(preview).toBeVisible();
		await expect(page.locator('main img[src^="blob:"]')).toHaveCount(0);
		await page.screenshot({ path: `${SHOTS}/images-today-preview.png` });

		release();
		const whole = page.locator('main img[src^="blob:"]').first();
		await expect(whole).toBeVisible();
		await expect(whole).toHaveCSS("opacity", "1");
		await page.screenshot({ path: `${SHOTS}/images-today-whole.png` });
		await expectNoSidewaysScroll(page);

		// The week and the recipe draw the same picture, with no second request for it.
		let requests = 0;
		page.on("request", (r) => {
			if (r.url().includes(`/api/images/${LENTEJAS}`)) requests++;
		});
		await page.getByRole("link", { name: /Ver la receta de/ }).click();
		const recipeHero = page.locator('[data-testid="hero-photo"] img[src^="blob:"]');
		await expect(recipeHero).toHaveCSS("opacity", "1");
		await page.screenshot({ path: `${SHOTS}/images-recipe-whole.png` });
		expect(requests).toBe(0);
	});

	test("a new upload replaces the old picture, and the cook's own photo wins", async ({
		page,
		request,
	}) => {
		await publish(page, request, LENTEJAS, 20);
		await page.goto(`/receta/${LENTEJAS}`);
		const hero = page.locator('[data-testid="hero-photo"]');
		const first = await hero.locator('img[src^="blob:"]').getAttribute("src");
		expect(first).not.toBeNull();

		await publish(page, request, LENTEJAS, 200);
		await page.goto(`/receta/${LENTEJAS}`);
		await expect(hero.locator('img[src^="blob:"]')).toBeVisible();
		const kept = await page.evaluate(async () => {
			const cache = await caches.open("tanda-images");
			return (await cache.keys()).map((k) => k.url);
		});
		// The first upload left the Cache API when the second arrived.
		expect(kept).toHaveLength(1);

		const own = await jpeg(page, 320, 240, 0.9, 120);
		const put = await request.put(`/api/photos/${LENTEJAS}`, { headers, data: own });
		expect(put.ok()).toBe(true);
		await page.goto(`/receta/${LENTEJAS}`);
		await expect(hero.locator("img")).toHaveCount(1);
		await expect(hero.locator("img")).toHaveJSProperty("naturalWidth", 320);
		await page.screenshot({ path: `${SHOTS}/images-recipe-own-photo-wins.png` });
	});

	test("the week fetches the pictures of the week ahead, today's dish first", async ({
		page,
		request,
	}) => {
		const recipes = Object.keys(week.recipes);
		const asked: string[] = [];
		for (const [n, recipe] of recipes.entries()) await publish(page, request, recipe, n * 40);
		page.on("request", (r) => {
			const found = /\/api\/images\/([^/?]+)\?at=/.exec(r.url());
			if (found?.[1]) asked.push(found[1]);
		});
		// A picture of a dish that left the weeks, kept from before: it must be dropped.
		await page.evaluate(async () => {
			const cache = await caches.open("tanda-images");
			await cache.put("/api/images/plato-de-otra-semana?at=x", new Response("old"));
		});
		await page.goto("/");
		await expect.poll(() => new Set(asked).size).toBe(recipes.length);
		await expect
			.poll(() =>
				page.evaluate(async () =>
					(await (await caches.open("tanda-images")).keys()).map(
						(key) => new URL(key.url).pathname,
					),
				),
			)
			.not.toContain("/api/images/plato-de-otra-semana");
		// Wednesday evening: the first picture asked for is one of today's dishes.
		const today = week.days[2]?.meals.flatMap((meal) => meal.dishes.map((dish) => dish.recipe));
		expect(today).toContain(asked[0]);
		// None twice: the prefetch and the rows share one request.
		expect(asked).toHaveLength(new Set(asked).size);
		await page.goto("/semana");
		await expect(page.locator('main img[src^="blob:"]').first()).toHaveCSS("opacity", "1");
		await page.screenshot({ path: `${SHOTS}/images-week.png` });
	});

	test("the list answer for 20 previews stays small", async ({ page, request }) => {
		const preview = await jpeg(page, 24, 18, 0.5, 30);
		const full = await jpeg(page, 64, 48, 0.5, 30);
		for (let n = 0; n < 20; n++) {
			await request.put(`/api/images/plato-de-prueba-${n}`, {
				headers: { ...headers, "x-preview": preview.toString("base64") },
				data: full,
			});
		}
		const list = await request.get("/api/images", { headers });
		const text = await list.text();
		console.log(
			`list of 20 pictures with previews: ${text.length} bytes (preview ${preview.length} B)`,
		);
		expect(text.length).toBeLessThan(40_000);
	});
});

test("a picture already seen shows with no connection", async ({ page, request, context }) => {
	await publish(page, request, LENTEJAS, 20);
	await page.goto("/");
	await expect(page.locator('main img[src^="blob:"]').first()).toBeVisible();
	await page.evaluate(() => navigator.serviceWorker.ready);
	await expect
		.poll(() =>
			page.evaluate(
				async () =>
					Boolean(navigator.serviceWorker.controller) &&
					(await (await caches.open("tanda-images")).keys()).length === 1,
			),
		)
		.toBe(true);

	await context.setOffline(true);
	await page.reload();
	const whole = page.locator('main img[src^="blob:"]').first();
	await expect(whole).toBeVisible();
	await expect(whole).toHaveCSS("opacity", "1");
	await page.screenshot({ path: `${SHOTS}/images-today-offline.png` });
});

test.describe("reduced motion", () => {
	test.use({ reducedMotion: "reduce", serviceWorkers: "block" });
	test("the whole picture swaps in without a fade", async ({ page, request }) => {
		await publish(page, request, LENTEJAS, 20);
		await page.goto("/");
		const whole = page.locator('main img[src^="blob:"]').first();
		await expect(whole).toHaveCSS("opacity", "1");
		const seconds = await whole.evaluate((img) =>
			Number.parseFloat(getComputedStyle(img).transitionDuration),
		);
		expect(seconds).toBeLessThan(0.001);
	});
});

test.describe("dark", () => {
	test.use({ colorScheme: "dark", serviceWorkers: "block" });
	test("the picture and its backdrop in the dark", async ({ page, request }) => {
		await publish(page, request, LENTEJAS, 20);
		await page.goto("/");
		await expect(page.locator('main img[src^="blob:"]').first()).toHaveCSS("opacity", "1");
		await page.screenshot({ path: `${SHOTS}/images-today-dark.png` });
	});
});
