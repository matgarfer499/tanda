/**
 * Scanning a receipt into the pantry. The photo is read in the background; the Worker answers
 * the same synthetic receipt to every photo sent to localhost and never calls the model there.
 * Against a deployed app the scan is skipped: it would spend the owner's daily allocation.
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { LOCAL_TOKEN } from "../playwright.config.ts";
import { expect, expectNoSidewaysScroll, test } from "./fixtures.ts";

const deployed = Boolean(process.env.E2E_BASE_URL);
// The service worker would take the requests before the routes below see them.
test.use({ serviceWorkers: "block" });
const headers = { authorization: `Bearer ${process.env.E2E_TOKEN || LOCAL_TOKEN}` };

/** Set SHOTS=<dir> to keep a screenshot of each state, to look at. */
const shot = async (page: Page, name: string) => {
	if (!process.env.SHOTS) return;
	// The review fades in: the picture waits for it, since this WebKit is slow to start.
	await page.evaluate(() =>
		Promise.all(
			(document.querySelector(".receipt-in")?.getAnimations() ?? []).map((one) => one.finished),
		),
	);
	await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

/** A photo as the camera would hand it over: any JPEG, drawn here. */
const photo = async (page: Page) => {
	const base64 = await page.evaluate(() => {
		const canvas = document.createElement("canvas");
		canvas.width = 900;
		canvas.height = 2400;
		const ctx = canvas.getContext("2d");
		if (ctx) {
			ctx.fillStyle = "#fff";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.fillStyle = "#111";
			ctx.font = "48px monospace";
			ctx.fillText("SUPERMERCADO", 240, 120);
		}
		return canvas.toDataURL("image/jpeg", 0.9).split(",")[1] ?? "";
	});
	return { name: "ticket.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
};
/** Opens the sheet, picks the shop and hands over a photo, from the camera or the library. */
const scan = async (page: Page, chain = "Mercadona", from = "receipt-input") => {
	await page.getByRole("button", { name: "Escanear ticket" }).click();
	await expect(page.getByRole("dialog", { name: "Escanear ticket" })).toBeVisible();
	await page.getByRole("radio", { name: chain }).click();
	await page.getByTestId(from).setInputFiles(await photo(page));
};
const ready = (page: Page) => page.getByRole("button", { name: /Verifica los productos/ });
/** Taps the finished ticket: the review opens only then. */
const verify = async (page: Page) => {
	await ready(page).click();
	await expect(page.getByRole("heading", { name: "Revisa el ticket", level: 1 })).toBeVisible();
};
const scansOnServer = async (request: APIRequestContext) =>
	(
		(await (await request.get("/api/receipts", { headers })).json()) as {
			scans: { status: string }[];
		}
	).scans;
const line = (page: Page, raw: string) => page.locator(`[data-line="${raw}"]`);
const ticked = (page: Page, raw: string) =>
	page.getByRole("checkbox", { name: `Añadir ${raw}`, exact: true });
const aliases = async (request: APIRequestContext) =>
	(
		(await (await request.get("/api/receipt-aliases", { headers })).json()) as {
			aliases: { raw: string; product: { name: string; amount: number | null } | null }[];
		}
	).aliases;
const home = async (server: { pantry: () => Promise<{ items: PantryLine[] }> }) =>
	Object.fromEntries(
		(await server.pantry()).items
			.filter((item) => item.amount.value > 0)
			.map((item) => [item.food_id, `${item.amount.value} ${item.amount.unit}`]),
	);
type PantryLine = { food_id: string; amount: { value: number; unit: string } };

test("a scanned receipt is reviewed, corrected, added to the pantry and remembered", async ({
	page,
	server,
	request,
}) => {
	test.skip(deployed, "reads with the real model: it would spend the daily allocation");
	test.slow();
	// What an earlier run taught: gone, so every line starts unknown.
	await request.delete("/api/receipt-aliases", { headers });
	await server.write({
		pantry: [
			{
				food_id: "cebolla",
				name: "Cebolla",
				section: "Fruta y verdura",
				amount: { value: 150, unit: "g" },
				at: new Date(Date.now() + 2000).toISOString(),
			},
		],
	});
	await page.goto("/despensa");
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();

	await scan(page);
	await verify(page);
	await expect(page.getByText("Ticket del 7 de enero")).toBeVisible();
	// "MERCADONA, S.A." on the receipt is the chain Mercadona.
	// The chosen option, not the list of them: a select holds the name of every shop.
	await expect(page.getByRole("region", { name: "Tienda" }).locator("option:checked")).toHaveText(
		"Mercadona",
	);
	await expect(page.locator("[data-line]")).toHaveCount(8);
	// Matched by abbreviation, with what the receipt prints: two packs of 500 g.
	await expect(line(page, "LENTEJA PARD")).toContainText("Lentejas pardinas");
	await expect(line(page, "LENTEJA PARD")).toContainText("1 kg");
	await expect(line(page, "CEBOLLA MALLA")).toContainText("Cebolla");
	// A product nobody knows comes as the reader named it.
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("Jamón curado en lonchas");
	// What is not food comes unticked.
	await expect(ticked(page, "LAVAVAJILLAS LIMON")).toHaveAttribute("aria-checked", "false");
	await expect(ticked(page, "BOLSA PLASTICO")).toHaveAttribute("aria-checked", "false");
	await expect(line(page, "BOLSA PLASTICO")).toContainText("No se añade");
	await expect(ticked(page, "YOGUR NATURAL X6")).toHaveAttribute("aria-checked", "true");
	await expect(page.getByText("Recordado")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Añadir a la despensa (6)" })).toBeEnabled();
	await expectNoSidewaysScroll(page);
	await shot(page, "receipt-review");

	// Nothing is written until the cook says so.
	expect(await home(server)).toEqual({ cebolla: "150 g" });

	// One product corrected, with the known products offered as he types.
	await line(page, "JAMON CURADO LONCH").getByRole("button", { expanded: false }).click();
	const product = page.getByRole("textbox", { name: "Producto de JAMON CURADO LONCH" });
	await product.fill("Jamón serrano");
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("Jamón serrano");
	await shot(page, "receipt-editing");
	// One amount corrected: a dozen eggs, not one.
	await line(page, "HUEVOS L DOCENA").getByRole("button", { expanded: false }).click();
	await expect(product).toHaveCount(0);
	await page.getByRole("textbox", { name: "Cantidad de HUEVOS L DOCENA" }).fill("12");
	await expect(line(page, "HUEVOS L DOCENA")).toContainText("12");
	// One line left out.
	await ticked(page, "YOGUR NATURAL X6").click();
	await expect(ticked(page, "YOGUR NATURAL X6")).toHaveAttribute("aria-checked", "false");
	await expectNoSidewaysScroll(page);

	await page.getByRole("button", { name: "Añadir a la despensa (5)" }).click();
	await expect(page.getByText("5 productos, en la despensa").first()).toBeVisible();
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();
	// The two onion lines add up onto the 150 g that were at home.
	await expect
		.poll(() => home(server))
		.toEqual({
			cebolla: "1500 g",
			"lentejas-pardinas": "1000 g",
			huevo: "12 unit",
			"jamon-serrano": "120 g",
		});
	await expect(
		page.locator("[data-stock]").filter({ hasText: "Cebolla" }).filter({ hasText: "1,5 kg" }),
	).toBeVisible();
	await expect.poll(async () => (await aliases(request)).length).toBe(8);
	const learnt = await aliases(request);
	expect(learnt.find((alias) => alias.raw === "jamon curado lonch")?.product).toMatchObject({
		name: "Jamón serrano",
		amount: 120,
	});
	expect(learnt.find((alias) => alias.raw === "yogur natural x6")?.product).toBeNull();

	// Added, the ticket is done with: no entry left to verify.
	await expect(ready(page)).toHaveCount(0);
	await expect.poll(async () => (await scansOnServer(request)).length).toBe(0);

	// The same receipt again, after a reload: what he corrected comes filled in.
	await page.reload();
	await scan(page);
	await verify(page);
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("Jamón serrano");
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("Recordado");
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("120 g");
	await expect(line(page, "HUEVOS L DOCENA")).toContainText("12");
	await expect(ticked(page, "YOGUR NATURAL X6")).toHaveAttribute("aria-checked", "false");
	await expect(line(page, "YOGUR NATURAL X6")).toContainText("Recordado");
	await expect(page.getByRole("button", { name: "Añadir a la despensa (5)" })).toBeEnabled();
	await shot(page, "receipt-remembered");

	// Discarding it writes nothing, and forgets the ticket.
	await page.getByRole("button", { name: "Descartar el ticket" }).click();
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();
	expect((await home(server)).cebolla).toBe("1500 g");
	await expect(ready(page)).toHaveCount(0);
	await request.delete("/api/receipt-aliases", { headers });
});

test("a ticket sent while leaving the pantry is read in the background and waits to be verified", async ({
	page,
	server,
	request,
}) => {
	test.skip(deployed, "reads with the real model: it would spend the daily allocation");
	test.slow();
	await request.delete("/api/receipt-aliases", { headers });
	// A made-up range for the chain: the yoghurt's pack comes from it.
	const range = await request.put("/api/catalogues/Mercadona", {
		headers,
		data: {
			chain: "Mercadona",
			generated_at: new Date().toISOString(),
			products: [{ key: "off:1", name: "Yogur natural pack 6", pack_size: 750, pack_unit: "g" }],
		},
	});
	expect(range.ok()).toBe(true);
	await page.goto("/despensa");
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();

	// The upload is held a moment, so leaving happens while it is still on its way.
	await page.route("**/api/receipts?chain=*", async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 600));
		await route.continue();
	});
	await page.getByRole("button", { name: "Escanear ticket" }).click();
	await expect(page.getByRole("button", { name: "Elegir de la galería" })).toBeInViewport();
	// The sheet rises on a spring: the picture waits for it to settle.
	if (process.env.SHOTS) await page.waitForTimeout(900);
	await shot(page, "receipt-upload-sheet");
	await page.getByRole("radio", { name: "Mercadona" }).click();
	await page.getByTestId("receipt-input").setInputFiles(await photo(page));

	// Straight to another tab: the app answers at once.
	await page.getByRole("radio", { name: "Hoy" }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.getByRole("radio", { name: "Semana" }).click();
	await expect(page).toHaveURL(/\/semana$/);
	await expect(page.getByText("Leyendo el ticket").first()).toBeVisible();

	// It finishes later, with nobody on the pantry.
	await expect
		.poll(async () => (await scansOnServer(request)).map((one) => one.status), {
			timeout: 15_000,
		})
		.toEqual(["done"]);

	// Back in the pantry it waits for a tap: nothing opens by itself.
	await page.getByRole("radio", { name: "Despensa" }).click();
	await expect(ready(page)).toBeVisible();
	await expect(ready(page)).toContainText("Ticket de Mercadona · 8 líneas");
	await expect(page.getByRole("heading", { name: "Revisa el ticket" })).toHaveCount(0);
	await expectNoSidewaysScroll(page);
	if (process.env.SHOTS) await page.waitForTimeout(900);
	await shot(page, "receipt-ready-entry");

	await verify(page);
	await expect(line(page, "YOGUR NATURAL X6")).toContainText("750 g");
	expect(await home(server)).toEqual({});
});

test("the sheet offers the camera and the photo library", async ({ page, request }) => {
	test.skip(deployed, "reads with the real model: it would spend the daily allocation");
	await page.goto("/despensa");
	await page.getByRole("button", { name: "Escanear ticket" }).click();
	await expect(page.getByRole("button", { name: "Hacer foto" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Elegir de la galería" })).toBeVisible();
	// The camera input asks for the camera; the library one leaves iOS free to offer the library.
	await expect(page.getByTestId("receipt-input")).toHaveAttribute("capture", "environment");
	expect(await page.getByTestId("receipt-library").getAttribute("capture")).toBeNull();
	// The shop picked is kept for next time.
	await page.getByRole("radio", { name: "Lidl" }).click();
	await page.getByTestId("receipt-library").setInputFiles(await photo(page));
	await expect(ready(page)).toContainText("Ticket de Lidl");
	await page.reload();
	await page.getByRole("button", { name: "Escanear ticket" }).click();
	await expect(page.getByRole("radio", { name: "Lidl" })).toHaveAttribute("aria-checked", "true");
	expect((await scansOnServer(request)).length).toBe(1);
});

test.describe("when the receipt cannot be read", () => {
	const answers = async (page: Page, status: number) => {
		await page.route("**/api/receipts?chain=*", (route) =>
			route.fulfill({ status, json: { error: "x" } }),
		);
		await page.goto("/despensa");
		await scan(page);
	};

	test("an unreadable photo says so and leaves the pantry as it was", async ({ page, server }) => {
		await answers(page, 415);
		await expect(page.getByText("No he podido leer el ticket").first()).toBeVisible();
		await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();
		expect(await home(server)).toEqual({});
	});

	test("too many tickets waiting says to verify them first", async ({ page }) => {
		await answers(page, 429);
		await expect(page.getByText("Hay demasiados tickets sin verificar").first()).toBeVisible();
	});

	test("the day's free readings running out says when to come back, and can be dismissed", async ({
		page,
	}) => {
		await page.route("**/api/receipts", (route) =>
			route.fulfill({
				json: {
					scans: [
						{
							id: "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b",
							chain: "Lidl",
							at: new Date().toISOString(),
							status: "failed",
							reason: "exhausted",
							receipt: null,
						},
					],
				},
			}),
		);
		await page.goto("/despensa");
		await expect(page.getByText("Se acabaron las lecturas de hoy")).toBeVisible();
		await page.getByRole("button", { name: "Descartar el ticket de Lidl" }).click();
		await expect(page.getByText("Se acabaron las lecturas de hoy")).toHaveCount(0);
	});

	test("without a connection it says that scanning needs one", async ({ page }) => {
		await page.route("**/api/receipts?chain=*", (route) => route.abort());
		await page.goto("/despensa");
		await scan(page);
		await expect(page.getByText("Escanear necesita conexión").first()).toBeVisible();
		await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();
	});
});
