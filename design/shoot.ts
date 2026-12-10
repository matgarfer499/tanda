/**
 * Drives the prototype in WebKit at the phone viewport, through every flow,
 * and screenshots each state into test-results/design/. Fails on any console error.
 *
 * This WebKit build has no Apple system fonts. STANDIN_FONT (a .woff2 path) replaces the system
 * face in the screenshots only. SCHEME=dark shoots the dark appearance.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page, webkit } from "@playwright/test";

const out = new URL("../test-results/design/", import.meta.url);
const scheme = process.env.SCHEME === "dark" ? "dark" : "light";
const standIn = process.env.STANDIN_FONT
	? `@font-face{font-family:StandIn;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(process.env.STANDIN_FONT).toString("base64")})}body,button{font-family:StandIn,sans-serif!important}`
	: "";

// WebKit is the phone's engine; ENGINE=chromium is for a machine whose WebKit draws no blur.
const engine = process.env.ENGINE === "chromium" ? chromium : webkit;
const executablePath =
	process.env.ENGINE === "chromium" ? process.env.CHROME_PATH : process.env.TANDA_WEBKIT;
const browser = await engine.launch(executablePath ? { executablePath } : {});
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
	// The phone clips its content, so the document never overflows: ask each scroller inside it.
	// Cook mode's pager is left out, it scrolls sideways by design.
	const sideways = await page.evaluate(() =>
		Math.max(
			...[...document.querySelectorAll("html, #screen, .scroll, .page, #sheet")].map(
				(el) => el.scrollWidth - el.clientWidth,
			),
		),
	);
	if (sideways) errors.push(`${name}: sideways overflow of ${sideways}px`);
	await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, out)) });
};

const tag = scheme === "dark" ? "dark-" : "";
await shot(`${tag}01-hoy`);

await page.click(".hero-open");
await shot(`${tag}02-receta`);
await page.click('#recipe [data-serv="1"]');
await page.click('#recipe [data-serv="1"]');
for (const fold of await page.locator("#recipe summary").all()) {
	if (!(await fold.evaluate((el) => (el.parentElement as HTMLDetailsElement).open)))
		await fold.click();
}
await page.locator("#recipe summary").first().scrollIntoViewIfNeeded();
await shot(`${tag}03-receta-abierta`);
await page.locator("#recipe .scroll").evaluate((el) => el.scrollTo(0, el.scrollHeight));
await shot(`${tag}04-receta-pasos`);

await page.click("#recipe .dock .primary");
await shot(`${tag}05-cocina-paso-1`);
await page.click("#cook .timer");
await page.click("#cook .use");
await page.waitForTimeout(2100);
await shot(`${tag}06-cocina-temporizador`);
await page.click('#cook [data-go="1"]');
await shot(`${tag}07-cocina-paso-2`);
await page.click('#cook [data-go="1"]');
await page.click('#cook [data-go="1"]');
await page.click('#cook [data-go="1"]');
await shot(`${tag}08-a-disfrutar`);
await page.click('#done [data-close="done"]');

// Before any swap: what tonight's dish still needs.
await page.click('[data-tab="despensa"]');
await shot(`${tag}13-despensa`);

// A recipe in the oven, for its drawing.
await page.click('[data-tab="semana"]');
await shot(`${tag}09-semana`);
await page.locator('.day [data-open="salmon-con-patatas"]').first().click();
await page.click("#recipe .dock .primary");
await page.click('#cook [data-go="1"]');
await shot(`${tag}10-cocina-horno`);
await page.click('#cook [data-close="cook"]');
await page.click('#recipe [data-close="recipe"]');

await page.locator(".day.now + .day [data-swap]").last().click();
await shot(`${tag}11-cambiar`);
await page.click("#sheet [data-do-swap]");
await shot(`${tag}12-cambiada`);

await page.click('[data-tab="compra"]');
await page.click(".pick:not(.on)");
await shot(`${tag}14-compra`);
await page.click("[data-hide]");
await shot(`${tag}15-compra-sin-tachados`);
await page.click("[data-finish]");
await shot(`${tag}16-compra-finalizada`);
await page.click('[data-tab="despensa"]');
await page.click(".stock [data-less]");
await page.fill('.add [name="name"]', "Arroz redondo");
await page.fill('.add [name="value"]', "500");
await page.press('.add [name="value"]', "Enter");
await page.fill('.add [name="name"]', "Garbanzos");
await page.fill('.add [name="value"]', "2");
await page.selectOption('.add [name="unit"]', "ud");
await page.click(".add button");
await page.locator("#screen").evaluate((el) => el.scrollTo(0, el.scrollHeight));
await shot(`${tag}17-despensa-llena`);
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
console.log(`drove the prototype (${scheme}, ${engine.name()}) with no console errors`);
