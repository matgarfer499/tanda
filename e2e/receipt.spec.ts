/**
 * Scanning a receipt into the pantry. The Worker answers the same synthetic receipt to every
 * photo sent to localhost and never calls the model there. Against a deployed app the scan is
 * skipped: it would spend the owner's daily allocation.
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
const scan = async (page: Page) => {
	await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();
	await page.getByTestId("receipt-input").setInputFiles(await photo(page));
};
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

	// The wait is said in words while the photo is read.
	await page.route("**/api/receipts", async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 700));
		await route.continue();
	});
	await scan(page);
	await expect(page.getByRole("status").filter({ hasText: "Leyendo" })).toContainText(
		"Leyendo el ticket",
	);
	await shot(page, "receipt-reading");

	await expect(page.getByRole("heading", { name: "Revisa el ticket", level: 1 })).toBeVisible();
	await page.unroute("**/api/receipts");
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

	// The same receipt again, after a reload: what he corrected comes filled in.
	await page.reload();
	await scan(page);
	await expect(page.getByRole("heading", { name: "Revisa el ticket", level: 1 })).toBeVisible();
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("Jamón serrano");
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("Recordado");
	await expect(line(page, "JAMON CURADO LONCH")).toContainText("120 g");
	await expect(line(page, "HUEVOS L DOCENA")).toContainText("12");
	await expect(ticked(page, "YOGUR NATURAL X6")).toHaveAttribute("aria-checked", "false");
	await expect(line(page, "YOGUR NATURAL X6")).toContainText("Recordado");
	await expect(page.getByRole("button", { name: "Añadir a la despensa (5)" })).toBeEnabled();
	await shot(page, "receipt-remembered");

	// Discarding it writes nothing.
	await page.getByRole("button", { name: "Descartar el ticket" }).click();
	await expect(page.getByRole("heading", { name: "Despensa", level: 1 })).toBeVisible();
	expect((await home(server)).cebolla).toBe("1500 g");
	await request.delete("/api/receipt-aliases", { headers });
});

test.describe("when the receipt cannot be read", () => {
	const answers = async (page: Page, status: number) => {
		await page.route("**/api/receipts", (route) => route.fulfill({ status, json: { error: "x" } }));
		await page.goto("/despensa");
		await scan(page);
	};

	test("an unreadable photo says so and leaves the pantry as it was", async ({ page, server }) => {
		await answers(page, 422);
		await expect(page.getByText("No he podido leer el ticket").first()).toBeVisible();
		await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();
		expect(await home(server)).toEqual({});
	});

	test("the day's free readings running out says when to come back", async ({ page }) => {
		await answers(page, 429);
		await expect(page.getByText("Se acabaron las lecturas de hoy").first()).toBeVisible();
	});

	test("without a connection it says that scanning needs one", async ({ page }) => {
		await page.route("**/api/receipts", (route) => route.abort());
		await page.goto("/despensa");
		await scan(page);
		await expect(page.getByText("Escanear necesita conexión").first()).toBeVisible();
		await expect(page.getByRole("button", { name: "Escanear ticket" })).toBeVisible();
	});
});
