/**
 * Screenshots every prototype with WebKit at the phone viewport, into
 * test-results/design/. Prints each screen's full height, to spot what does not fit.
 *
 * This WebKit build has no Apple system fonts. STANDIN_FONT (a .woff2 path) replaces the system
 * face in the screenshots only; the prototypes themselves keep the system stack.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { webkit } from "@playwright/test";

const out = new URL("../test-results/design/", import.meta.url);

const standIn = process.env.STANDIN_FONT
	? `@font-face{font-family:StandIn;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(process.env.STANDIN_FONT).toString("base64")})}body,button{font-family:StandIn,sans-serif!important}`
	: "";

const browser = await webkit.launch(
	process.env.TANDA_WEBKIT ? { executablePath: process.env.TANDA_WEBKIT } : {},
);
for (const file of readdirSync(out).filter((name) => /^[a-z]-\w+\.html$/.test(name))) {
	const html = readFileSync(new URL(file, out), "utf8");
	const page = await browser.newPage({
		viewport: { width: 393, height: 852 },
		deviceScaleFactor: 2,
		colorScheme: html.includes('content="dark"') ? "dark" : "light",
	});
	await page.goto(new URL(file, out).href);
	if (standIn) await page.addStyleTag({ content: standIn });
	await page.evaluate(() => document.fonts.ready);
	const height = await page.evaluate(() => document.documentElement.scrollHeight);
	const overflowX = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	const name = file.replace(".html", "");
	await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, out)) });
	console.log(`${name}: height ${height}${overflowX ? `, SIDEWAYS OVERFLOW ${overflowX}` : ""}`);
	await page.close();
}
await browser.close();
