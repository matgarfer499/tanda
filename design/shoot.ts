/**
 * Drives the prototype in WebKit at the phone viewport, through every flow in each direction,
 * and screenshots each state into test-results/design/. Fails on any console error.
 *
 * This WebKit build has no Apple system fonts. STANDIN_FONT (a .woff2 path) replaces the system
 * face in the screenshots only. SCHEME=dark shoots the dark appearance.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Page, webkit } from "@playwright/test";

const out = new URL("../test-results/design/", import.meta.url);
const scheme = process.env.SCHEME === "dark" ? "dark" : "light";
const standIn = process.env.STANDIN_FONT
	? `@font-face{font-family:StandIn;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(process.env.STANDIN_FONT).toString("base64")})}body,button{font-family:StandIn,sans-serif!important}`
	: "";

const browser = await webkit.launch(
	process.env.TANDA_WEBKIT ? { executablePath: process.env.TANDA_WEBKIT } : {},
);
const errors: string[] = [];

async function open(width: number, height: number): Promise<Page> {
	const page = await browser.newPage({
		viewport: { width, height },
		deviceScaleFactor: 2,
		colorScheme: scheme,
		hasTouch: true,
	});
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	page.on("pageerror", (error) => errors.push(String(error)));
	await page.goto(new URL("index.html", out).href);
	if (standIn) await page.addStyleTag({ content: standIn });
	await page.evaluate(() => document.fonts.ready);
	return page;
}

const page = await open(393, 852);
const shot = async (name: string) => {
	// Let transitions settle so a screenshot never catches a layer mid-flight.
	await page.waitForTimeout(900);
	const sideways = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	if (sideways) errors.push(`${name}: sideways overflow of ${sideways}px`);
	await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, out)) });
};

for (const dir of [1, 2, 3, 4]) {
	const tag = `${scheme === "dark" ? "dark-" : ""}${dir}`;
	await page.click(`button[data-dir="${dir}"]`);
	await page.click('[data-tab="hoy"]');
	await shot(`${tag}-1-hoy`);

	await page.click(".hero-open");
	await shot(`${tag}-2-receta`);
	await page.locator("#recipe .scroll").evaluate((el) => el.scrollTo(0, el.scrollHeight));
	await shot(`${tag}-3-receta-pasos`);

	await page.click("#recipe .dock .primary");
	await shot(`${tag}-4-cocina-paso-1`);
	await page.click("#cook .timer");
	await page.click("#cook .use");
	await page.waitForTimeout(2100);
	await shot(`${tag}-5-cocina-temporizador`);
	await page.click('#cook [data-go="1"]');
	await shot(`${tag}-6-cocina-paso-2`);
	await page.click('#cook [data-go="1"]');
	await page.click('#cook [data-go="1"]');
	await shot(`${tag}-7-cocina-ultimo`);
	await page.click('#cook [data-go="1"]');

	await page.click('[data-tab="semana"]');
	await shot(`${tag}-8-semana`);
	// Thursday's dinner: one option is free and others show why they are not.
	await page.locator(".day.now + .day [data-swap]").last().click();
	await shot(`${tag}-9-cambiar`);
	await page.click("#sheet [data-do-swap]");
	await shot(`${tag}-10-cambiada`);

	await page.click('[data-tab="compra"]');
	await page.click(".pick:not(.on)");
	await shot(`${tag}-11-compra`);
	// Every direction starts from the same week.
	await page.reload();
	if (standIn) await page.addStyleTag({ content: standIn });
}
await page.close();

// A wide screen shows one centred phone that works with a mouse.
const wide = await open(1280, 900);
await wide.screenshot({ path: fileURLToPath(new URL(`wide-${scheme}.png`, out)) });
await wide.close();
await browser.close();

if (errors.length) {
	console.error(errors.join("\n"));
	process.exit(1);
}
console.log(`drove 4 directions (${scheme}) with no console errors`);
