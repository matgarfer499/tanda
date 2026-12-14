import { test as bare } from "@playwright/test";
import { expect, expectNoSidewaysScroll, test } from "./fixtures.ts";

bare("a phone without the token is sent to paste it, and can", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
	await expectNoSidewaysScroll(page);
});

test("a wrong token says so and offers the way to fix it", async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem("tanda.token", "wrong"));
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "El token no es válido" })).toBeVisible();
	await page.getByRole("link", { name: "Abrir Ajustes" }).click();
	await expect(page.getByLabel("Token de acceso")).toBeVisible();
	// The return key's word reaches the input itself, not the row Konsta wraps it in.
	await expect(page.getByLabel("Token de acceso")).toHaveAttribute("enterkeyhint", "done");
});

test("with no week published, Ajustes is still a tap away", async ({ page, server }) => {
	// Withdrawing every week would take a real one off the deployed app.
	test.skip(Boolean(process.env.E2E_BASE_URL), "local only");
	await server.withdrawLater();
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Todavía no hay ninguna semana" })).toBeVisible();
	await page.getByRole("link", { name: "Ajustes" }).click();
	await expect(page.getByLabel("Token de acceso")).toBeVisible();
});

test("the token is only saved: Ajustes stays open, and Volver leaves it", async ({ page }) => {
	await page.goto("/ajustes");
	await page.getByRole("button", { name: "Guardar", exact: true }).click();
	await expect(page.getByText("Token guardado en este teléfono.")).toBeVisible();
	await expect(page).toHaveURL(/\/ajustes$/);
	await page.getByRole("button", { name: "Volver" }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoy cocinas lentejas");
});

test("the four tabs open and fit the phone", async ({ page }) => {
	await page.goto("/");
	for (const name of ["Semana", "Compra", "Despensa", "Hoy"]) {
		await page.getByRole("radio", { name }).click();
		await expect(page.getByRole("radio", { name })).toBeChecked();
		await expectNoSidewaysScroll(page);
	}
});

for (const width of [393, 320]) {
	test(`the tab bar is sized like Apple Music's and its four tabs fit ${width} px wide`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 700 });
		// The week, not Today: the bar is the same, and Today is another screen's to fit.
		await page.goto("/semana");
		const bar = page.getByRole("radiogroup", { name: "Secciones" });
		await expect(bar).toBeVisible();
		const barBox = await bar.boundingBox();
		expect(barBox?.height).toBeCloseTo(64, 0);
		expect(barBox?.x).toBeGreaterThanOrEqual(0);
		expect((barBox?.x ?? 0) + (barBox?.width ?? 0)).toBeLessThanOrEqual(width);
		const tabs: { left: number; right: number }[] = [];
		for (const name of ["Hoy", "Semana", "Compra", "Despensa"]) {
			const tab = page.getByRole("radio", { name });
			const box = await tab.boundingBox();
			if (!box) throw new Error(`no box for ${name}`);
			expect(box.height).toBeGreaterThanOrEqual(44);
			expect(box.width).toBeGreaterThanOrEqual(44);
			tabs.push({ left: box.x, right: box.x + box.width });
			// A 26 px icon over an 11 px label, the word inside its tab with nothing cut.
			const icon = await tab.locator("svg").first().boundingBox();
			expect(icon?.width).toBeGreaterThanOrEqual(26);
			expect(icon?.width).toBeLessThanOrEqual(28);
			const word = tab.getByText(name, { exact: true });
			expect(
				Number.parseFloat(await word.evaluate((node) => getComputedStyle(node).fontSize)),
			).toBeCloseTo(11, 0);
			const text = await word.evaluate((node) => {
				const range = document.createRange();
				range.selectNodeContents(node);
				return range.getBoundingClientRect().width;
			});
			expect(text).toBeLessThanOrEqual(box.width);
			// Visible, not clipped sideways: its own box is no wider than what it shows.
			expect(await word.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
		}
		// Evenly distributed: four columns of the same width, inside the bar.
		const widths = tabs.map((tab) => tab.right - tab.left);
		for (const each of widths) expect(each).toBeCloseTo(widths[0] ?? 0, 0);
		expect(tabs[0]?.left).toBeGreaterThanOrEqual(barBox?.x ?? 0);
		expect(tabs[3]?.right).toBeLessThanOrEqual((barBox?.x ?? 0) + (barBox?.width ?? 0));
		await expectNoSidewaysScroll(page);
		if (process.env.SHOTS) {
			await page.screenshot({ path: `${process.env.SHOTS}/tabs-${width}.png` });
		}
	});
}

test.describe("dark", () => {
	test.use({ colorScheme: "dark" });
	test("the tab bar in the dark", async ({ page }) => {
		await page.goto("/semana");
		await expect(page.getByRole("radiogroup", { name: "Secciones" })).toBeVisible();
		await expect(page.getByRole("radio", { name: "Semana" })).toBeChecked();
		if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tabs-dark.png` });
	});
});
