/**
 * The fluidity check: Chromium at 393×852 with the CPU slowed four times, a trace recorded while
 * every tab is switched, a recipe opened and closed, the cook-mode pager swiped and Shopping
 * scrolled. It fails on any main-thread task over 50 ms inside those interactions, and reports
 * the frames dropped in each.
 *
 * A dropped frame here is one the page did not produce: for every gap between two animation
 * frames, `round(gap / 16.7 ms) - 1`. The same count before and after a change is what compares;
 * a laptop is not an iPhone, so the absolute numbers say little.
 *
 * Runs with `pnpm e2e --project=perf` (not in CI, which only installs WebKit). `PERF_OUT=file`
 * also writes the table as JSON.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { CDPSession, Page } from "@playwright/test";
import { LOCAL_TOKEN } from "../playwright.config.ts";
import { api, day, expect, test } from "./fixtures.ts";

const LONG_TASK_MS = 50;
/** A screen fills in and settles for a moment after its heading shows: that counts too. */
const SETTLE = 500;
const FRAME_MS = 1000 / 60;
/** What a spring needs to come to rest, inside the measured window. */
const SETTLE_MS = 700;
const DINNER = `${day(2)}-cena`;
const COOK = `/cocina/lentejas-con-verduras?meal=${encodeURIComponent(DINNER)}`;

type Row = { interaction: string; frames: number; dropped: number; longTasks: number[] };
type TraceEvent = {
	name: string;
	ph: string;
	ts: number;
	dur?: number;
	pid: number;
	tid: number;
};

/** One measured interaction: marked in the trace, with the gaps between its animation frames. */
async function measure(page: Page, interaction: string, run: () => Promise<void>) {
	await page.evaluate((name) => {
		performance.mark(`perf:${name}:start`);
		(window as unknown as { __from: number }).__from = performance.now();
	}, interaction);
	await run();
	await page.waitForTimeout(SETTLE_MS);
	const gaps = await page.evaluate((name) => {
		performance.mark(`perf:${name}:end`);
		const state = window as unknown as { __from: number; __frames: number[] };
		const frames = state.__frames.filter((at) => at >= state.__from);
		return frames.slice(1).map((at, index) => at - (frames[index] ?? at));
	}, interaction);
	return {
		interaction,
		frames: gaps.length,
		dropped: gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / FRAME_MS) - 1), 0),
	};
}

/** A finger across the screen, as touch events with travel: what the pager's drag listens to. */
async function swipe(page: Page, cdp: CDPSession, fromX: number, toX: number, y: number) {
	await cdp.send("Input.dispatchTouchEvent", {
		type: "touchStart",
		touchPoints: [{ x: fromX, y }],
	});
	for (let step = 1; step <= 8; step++) {
		await cdp.send("Input.dispatchTouchEvent", {
			type: "touchMove",
			touchPoints: [{ x: fromX + ((toX - fromX) * step) / 8, y }],
		});
		await page.waitForTimeout(16);
	}
	await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** The main-thread tasks over the limit inside each marked interaction, in ms. */
function longTasks(events: TraceEvent[], interaction: string): number[] {
	const mark = (edge: string) => events.find((e) => e.name === `perf:${interaction}:${edge}`);
	const [start, end] = [mark("start"), mark("end")];
	if (!start || !end) throw new Error(`The trace has no marks for "${interaction}"`);
	return events
		.filter(
			(e) =>
				e.name === "RunTask" &&
				e.ph === "X" &&
				e.pid === start.pid &&
				e.tid === start.tid &&
				(e.dur ?? 0) > LONG_TASK_MS * 1000 &&
				e.ts < end.ts &&
				e.ts + (e.dur ?? 0) > start.ts,
		)
		.map((e) => Math.round((e.dur ?? 0) / 1000));
}

test("no long task while switching tabs, opening a recipe, swiping cook mode and scrolling Shopping", async ({
	browser,
	request,
	baseURL,
}, testInfo) => {
	test.skip(Boolean(process.env.E2E_BASE_URL), "measures a local build, not a deployed app");
	test.setTimeout(240_000);
	const server = api(request);
	await server.withdrawLater();
	await server.publish();

	const context = await browser.newContext({ ...(baseURL ? { baseURL } : {}) });
	// The sample week's Wednesday evening without stopping the clock: timers and frames run true.
	await context.addInitScript(
		({ now, token }) => {
			localStorage.setItem("tanda.token", token);
			const real = Date.now.bind(Date);
			const offset = now - real();
			Date.now = () => real() + offset;
			window.Date = new Proxy(Date, {
				construct: (target, args: ConstructorParameters<typeof Date>) =>
					args.length ? new target(...args) : new target(target.now()),
			});
			const frames: number[] = [];
			(window as unknown as { __frames: number[] }).__frames = frames;
			const tick = (at: number) => {
				frames.push(at);
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		},
		{ now: new Date(`${day(2)}T19:00:00+01:00`).getTime(), token: LOCAL_TOKEN },
	);
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	const tab = (name: string) => page.getByLabel("Secciones").getByText(name, { exact: true });
	const h1 = (name: string | RegExp) => page.getByRole("heading", { level: 1, name });

	await page.goto("/");
	await expect(h1(/^Hoy/)).toBeVisible({ timeout: 30_000 });
	await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
	const trace = testInfo.outputPath("trace.json");
	await browser.startTracing(page, {
		path: trace,
		categories: [
			"toplevel",
			"blink.user_timing",
			"devtools.timeline",
			"disabled-by-default-devtools.timeline",
			"disabled-by-default-devtools.timeline.frame",
		],
	});

	const rows: Omit<Row, "longTasks">[] = [];
	const long = { timeout: 60_000 };
	for (const [name, title] of [
		["Semana", "Semana"],
		["Compra", "Compra"],
		["Despensa", "Despensa"],
		["Hoy", /^Hoy/],
	] as const) {
		rows.push(
			await measure(page, `tab ${name}`, async () => {
				await tab(name).tap();
				await expect(h1(title)).toBeVisible(long);
				await page.waitForTimeout(SETTLE);
			}),
		);
	}
	rows.push(
		await measure(page, "recipe open", async () => {
			await page.getByRole("link", { name: /^Ver la receta de/ }).tap();
			await expect(h1(/^Lentejas/)).toBeVisible(long);
			await page.waitForTimeout(SETTLE);
		}),
	);
	rows.push(
		await measure(page, "recipe close", async () => {
			await page.getByRole("button", { name: "Volver" }).tap();
			await expect(h1(/^Hoy/)).toBeVisible(long);
			await page.waitForTimeout(SETTLE);
		}),
	);

	await page.goto(COOK);
	await expect(page.getByText(/^Paso 1 de/)).toBeVisible(long);
	await page.waitForTimeout(1500);
	for (const [name, fromX, toX, step] of [
		["cook swipe forward", 330, 60, 2],
		["cook swipe forward again", 330, 60, 3],
		["cook swipe back", 60, 330, 2],
	] as const) {
		rows.push(
			await measure(page, name, async () => {
				await swipe(page, cdp, fromX, toX, 560);
				await expect(page.getByText(new RegExp(`^Paso ${step} de`))).toBeVisible(long);
				await page.waitForTimeout(SETTLE);
			}),
		);
	}

	await page.goto("/compra");
	await expect(h1("Compra")).toBeVisible(long);
	await page.waitForTimeout(1500);
	for (const [name, distance] of [
		["shopping scroll down", -1400],
		["shopping scroll up", 1400],
	] as const) {
		rows.push(
			await measure(page, name, async () => {
				await cdp.send("Input.synthesizeScrollGesture", {
					x: 196,
					y: 480,
					yDistance: distance,
					speed: 1600,
					gestureSourceType: "touch",
				});
			}),
		);
	}

	await browser.stopTracing();
	await context.close();
	const events = (JSON.parse(readFileSync(trace, "utf8")) as { traceEvents: TraceEvent[] })
		.traceEvents;
	const table: Row[] = rows.map((row) => ({
		...row,
		longTasks: longTasks(events, row.interaction),
	}));
	console.log(
		[
			"interaction                 frames  dropped  long tasks (ms)",
			...table.map(
				(row) =>
					`${row.interaction.padEnd(27)} ${String(row.frames).padStart(6)}  ${String(row.dropped).padStart(7)}  ${row.longTasks.join(", ") || "none"}`,
			),
		].join("\n"),
	);
	if (process.env.PERF_OUT) writeFileSync(process.env.PERF_OUT, JSON.stringify(table, null, "\t"));

	expect(
		table.filter((row) => row.longTasks.length).map((row) => [row.interaction, row.longTasks]),
		`main-thread tasks over ${LONG_TASK_MS} ms during an interaction`,
	).toEqual([]);
});
