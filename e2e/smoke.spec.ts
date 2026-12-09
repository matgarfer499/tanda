import { expect, test } from "@playwright/test";

test("the app starts and fits the phone without sideways scroll", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Tanda" })).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
