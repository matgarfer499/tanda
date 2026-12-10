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
});

test("the four tabs open and fit the phone", async ({ page }) => {
	await page.goto("/");
	for (const name of ["Semana", "Compra", "Despensa", "Hoy"]) {
		await page.getByRole("tab", { name }).click();
		await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
		await expectNoSidewaysScroll(page);
	}
});
