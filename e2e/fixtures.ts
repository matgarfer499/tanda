/**
 * What every spec starts from: the synthetic sample week published to the API under test, the
 * cook's state cleared, the token on the phone and the phone's clock on that week's Wednesday.
 *
 * The week is moved ten years ahead, so it never collides with a real week in a deployed
 * database, and a real phone never shows it (the app only looks at this week and the next).
 */
import { type APIRequestContext, test as base, expect } from "@playwright/test";
import { LOCAL_TOKEN, port } from "../playwright.config.ts";
import { sampleWeek } from "../src/contract/fixtures/sample-week.ts";
import type { WeekInput } from "../src/contract/week.ts";
import type { Pantry, WriteBacks, WriteBatchInput } from "../src/contract/write-back.ts";

const WEEKS_AHEAD = 520;
const shift = (date: string) => {
	const moved = new Date(`${date}T12:00:00Z`);
	moved.setUTCDate(moved.getUTCDate() + WEEKS_AHEAD * 7);
	return moved.toISOString().slice(0, 10);
};
/** Every date in the week, also inside ids ("2026-01-05-comida"), moved by the same days. */
export const week = JSON.parse(
	JSON.stringify(sampleWeek).replace(/\d{4}-\d{2}-\d{2}(?!T)/g, shift),
) as WeekInput;
export const WEEK_ID = week.week_id;
/** The date of a weekday of the test week: 0 is Monday. */
export const day = (index: number) => week.days[index]?.date ?? "";
/** Wednesday at seven in the evening: an office day, with lentils to cook for dinner. */
const NOW = `${day(2)}T19:00:00+01:00`;

const token = process.env.E2E_TOKEN || LOCAL_TOKEN;
const headers = { authorization: `Bearer ${token}` };

/** The API under test, for arranging state and for checking what the app wrote. */
export function api(request: APIRequestContext) {
	const get = async <T>(path: string) => {
		const response = await request.get(`/api${path}`, { headers });
		expect(response.ok(), `GET ${path}`).toBe(true);
		return (await response.json()) as T;
	};
	return {
		writeBacks: () => get<WriteBacks>(`/weeks/${WEEK_ID}/write-backs`),
		pantry: () => get<Pantry>("/pantry"),
		async write(batch: WriteBatchInput) {
			const response = await request.post("/api/writes", { headers, data: batch });
			expect(response.status(), "POST /writes").toBe(204);
		},
		/**
		 * Takes back the sample week and any a test published after it, with their state: a
		 * rating cannot be unwritten, so each test starts from a week nobody has touched.
		 */
		async withdrawLater() {
			const { weeks } = await get<{ weeks: { week_id: string }[] }>("/weeks");
			// Only the synthetic weeks: a real week is never that far ahead.
			for (const { week_id } of weeks.filter((w) => w.week_id >= WEEK_ID)) {
				await request.delete(`/api/weeks/${week_id}`, { headers });
			}
		},
		async publish(document: WeekInput = week) {
			const response = await request.put(`/api/weeks/${document.week_id}`, {
				headers,
				data: document,
			});
			expect(response.ok(), "PUT week").toBe(true);
		},
	};
}

/** Puts back everything a write can change: nothing ticked, cooked or swapped, an empty pantry. */
let pantryChecked = false;
async function clear(request: APIRequestContext) {
	const server = api(request);
	const get = async <T>(path: string) =>
		(await (await request.get(`/api${path}`, { headers })).json()) as T;
	const [state, pantry] = await Promise.all([server.writeBacks(), server.pantry()]);
	// The pantry belongs to no week: against the deployed app it is the cook's own, and this
	// suite empties it. It runs there only while the pantry is empty.
	if (
		process.env.E2E_BASE_URL &&
		!pantryChecked &&
		pantry.items.some((item) => item.amount.value > 0)
	)
		throw new Error("The deployed pantry holds stock and this suite would empty it: not run.");
	pantryChecked = true;
	// Tickets an earlier test sent: none left to verify. Locally only: deployed, they are his.
	if (!process.env.E2E_BASE_URL) {
		const scans = await get<{ scans: { id: string }[] }>("/receipts");
		for (const { id } of scans.scans) await request.delete(`/api/receipts/${id}`, { headers });
	}
	const at = new Date().toISOString();
	await server.write({
		ticks: state.ticks.map((tick) => ({ ...tick, checked: false, bought: false, at })),
		cooked: state.cooked.map((mark) => ({ ...mark, cooked: false, at })),
		swaps: state.swaps.map((swap) => ({ ...swap, shows: swap.meal, at })),
		pantry: pantry.items.map((item) => ({ ...item, amount: { ...item.amount, value: 0 }, at })),
	});
}

export const test = base.extend<{ server: ReturnType<typeof api> }>({
	// Each Playwright worker has a local Worker and a database to itself; a deployed app is one.
	baseURL: async ({ baseURL }, use, testInfo) => {
		await use(
			process.env.E2E_BASE_URL ? baseURL : `http://localhost:${port + testInfo.parallelIndex}`,
		);
	},
	server: async ({ request }, use) => {
		await use(api(request));
	},
	page: async ({ page, request }, use) => {
		await api(request).withdrawLater();
		await api(request).publish();
		await clear(request);
		// Time runs from that Wednesday evening, so timers count and each write is later than the last.
		await page.clock.install({ time: new Date(NOW) });
		await page.addInitScript((value) => localStorage.setItem("tanda.token", value), token);
		const errors: string[] = [];
		page.on("pageerror", (error) => {
			// WebKit's words for a request cut short by leaving the page: not the app's doing.
			if (!/due to access control checks/.test(String(error))) errors.push(String(error));
		});
		await use(page);
		expect(errors, "uncaught errors in the page").toEqual([]);
	},
});

export { expect };

/** Fails when the page scrolls sideways: the first sign of a layout that does not fit the phone. */
export async function expectNoSidewaysScroll(page: import("@playwright/test").Page) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow, "sideways scroll in px").toBe(0);
}
