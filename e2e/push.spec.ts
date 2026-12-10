/**
 * Timer notifications and the icon badge, as far as a browser without Web Push can go: this
 * WebKit has no push service, so the browser's side (permission, PushManager, the badge) is
 * stood in and what is checked is the app and the API. That a notification really arrives on a
 * locked phone is checked by hand on the iPhone; what the server sends is tested in
 * worker/api.test.ts and what a tap on it opens in src/app/sw.test.ts.
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { LOCAL_TOKEN } from "../playwright.config.ts";
import { day, expect, expectNoSidewaysScroll, test, WEEK_ID, week } from "./fixtures.ts";

const SHOTS = "/tmp/claude-1000/s/180726819875/scratchpad/shots";
const headers = { authorization: `Bearer ${process.env.E2E_TOKEN || LOCAL_TOKEN}` };
/** Shaped like Safari's, so the server takes it; no timer of the test week ever ends, so nothing is sent to it. */
const ENDPOINT = "https://web.push.apple.com/tanda-e2e";
const DINNER = week.days[2]?.meals[2]?.id ?? "";
const LENTILS = `/cocina/lentejas-con-verduras?servings=6&meal=${DINNER}`;

/**
 * A browser with Web Push, whose owner answers the permission question with `answer`. The app
 * is `installed` (opened from its icon) unless the test says it runs in a tab.
 */
async function withPush(page: Page, answer: "granted" | "denied", installed = true) {
	await page.addInitScript(
		([answer, endpoint, installed]) => {
			Object.defineProperty(navigator, "standalone", { value: installed });
			const kept = (key: string) => localStorage.getItem(`e2e.${key}`);
			const FakeNotification = {
				permission: kept("permission") ?? "default",
				async requestPermission() {
					localStorage.setItem("e2e.permission", answer);
					FakeNotification.permission = answer;
					return answer;
				},
			};
			const subscription = {
				endpoint,
				toJSON: () => ({ endpoint, keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } }),
				async unsubscribe() {
					localStorage.removeItem("e2e.subscribed");
					return true;
				},
			};
			const pushManager = {
				async subscribe(options: PushSubscriptionOptionsInit) {
					if (!options.userVisibleOnly || !options.applicationServerKey) throw new Error("refused");
					localStorage.setItem("e2e.subscribed", "1");
					return subscription;
				},
				getSubscription: async () => (kept("subscribed") ? subscription : null),
			};
			Object.defineProperty(window, "Notification", { value: FakeNotification });
			Object.defineProperty(window, "PushManager", { value: class {} });
			Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", {
				get: () => pushManager,
			});
			Object.assign(navigator, {
				setAppBadge: async (count: number) => localStorage.setItem("e2e.badge", String(count)),
				clearAppBadge: async () => localStorage.setItem("e2e.badge", "none"),
			});
		},
		[answer, ENDPOINT, installed] as const,
	);
}

const scheduled = async (request: APIRequestContext) => {
	const response = await request.get("/api/push", { headers });
	const { timers } = (await response.json()) as { timers: { id: string; ends_at: string }[] };
	// Only this test week's: a deployed server may hold a real timer.
	return timers.filter((timer) => timer.id.startsWith(WEEK_ID));
};
const notices = (page: Page) => page.getByRole("switch", { name: "Avisos de temporizador" });
const sofrito = (page: Page) =>
	page.getByRole("button", { name: /(Iniciar|Pausar|Reanudar) el temporizador de Sofrito/ });
const badge = (page: Page) => page.evaluate(() => localStorage.getItem("e2e.badge"));

async function turnOn(page: Page) {
	await page.goto("/ajustes");
	const stored = page.waitForResponse(
		(response) =>
			response.url().endsWith("/api/push/subscription") && response.request().method() === "PUT",
	);
	await notices(page).click();
	expect((await stored).status()).toBe(204);
	await expect(page.getByText(/^Activados\./)).toBeVisible();
}

test.afterEach(async ({ request }) => {
	for (const { id } of await scheduled(request)) {
		await request.delete("/api/push/timers", { headers, data: { id } });
	}
	await request.delete("/api/push/subscription", { headers, data: { endpoint: ENDPOINT } });
});

test.describe("timer notifications", () => {
	test.use({ reducedMotion: "reduce" });

	test("a browser without Web Push says how to get it, and the switch stays off", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			Reflect.deleteProperty(window, "PushManager");
		});
		await page.goto("/ajustes");
		await expect(notices(page)).toBeDisabled();
		await expect(notices(page)).not.toBeChecked();
		await expect(page.getByText(/instala Tanda desde Safari/)).toBeVisible();
		await expectNoSidewaysScroll(page);
		await page.screenshot({ path: `${SHOTS}/push-unsupported.png` });
	});

	test("in a browser tab the switch waits for the app to be installed", async ({ page }) => {
		await withPush(page, "granted", false);
		await page.goto("/ajustes");
		await expect(notices(page)).toBeDisabled();
		await expect(page.getByText(/instala Tanda desde Safari/)).toBeVisible();
	});

	test("a cook who says no to the question is told where to change it", async ({ page }) => {
		await withPush(page, "denied");
		await page.goto("/ajustes");
		await expect(page.getByText(/^Desactivados\./)).toBeVisible();
		await notices(page).click();
		await expect(page.getByText(/^Bloqueados\./)).toBeVisible();
		await expect(notices(page)).toBeDisabled();
		await expect(notices(page)).not.toBeChecked();
	});

	test("the switch subscribes the phone, and each timer tells the server when it ends", async ({
		page,
		request,
	}) => {
		await withPush(page, "granted");
		await turnOn(page);
		await expect(notices(page)).toBeChecked();
		await page.waitForTimeout(600);
		await page.screenshot({ path: `${SHOTS}/push-on.png` });
		await page.reload();
		await expect(notices(page)).toBeChecked();

		await page.goto(LENTILS);
		await sofrito(page).click();
		// Eight minutes from the phone's "now", Wednesday evening of the test week.
		await expect.poll(() => scheduled(request)).toHaveLength(1);
		const [timer] = await scheduled(request);
		expect(timer?.id).toContain("/lentejas-con-verduras/");
		const now = await page.evaluate(() => Date.now());
		expect(Math.abs(Date.parse(timer?.ends_at ?? "") - (now + 8 * 60_000))).toBeLessThan(10_000);
		expect(timer?.ends_at.slice(0, 10)).toBe(day(2));

		// Paused: nothing is to ring. Resumed: it is again, at the new end.
		await sofrito(page).click();
		await expect.poll(() => scheduled(request)).toHaveLength(0);
		await page.clock.fastForward(60_000);
		await sofrito(page).click();
		await expect.poll(() => scheduled(request)).toHaveLength(1);
		const later = Date.parse((await scheduled(request))[0]?.ends_at ?? "");
		expect(later - Date.parse(timer?.ends_at ?? "")).toBeGreaterThan(50_000);

		// It runs out with the app in sight: the app rings, and the server is told not to.
		await page.clock.fastForward(8 * 60_000);
		await expect(page.getByRole("button", { name: "Quitar el aviso de Sofrito" })).toBeVisible();
		await expect.poll(() => scheduled(request)).toHaveLength(0);
	});

	test("switched off, the phone unsubscribes and timers stay on the phone", async ({
		page,
		request,
	}) => {
		await withPush(page, "granted");
		await turnOn(page);
		const removed = page.waitForResponse(
			(response) =>
				response.url().endsWith("/api/push/subscription") &&
				response.request().method() === "DELETE",
		);
		await notices(page).click();
		expect((await removed).status()).toBe(204);
		await expect(page.getByText(/^Desactivados\./)).toBeVisible();
		await expect(notices(page)).not.toBeChecked();
		expect(await page.evaluate(() => localStorage.getItem("e2e.subscribed"))).toBeNull();

		const calls: string[] = [];
		page.on("request", (sent) => {
			if (sent.url().includes("/api/push/timers")) calls.push(sent.method());
		});
		await page.goto(LENTILS);
		await sofrito(page).click();
		await expect(
			page.getByRole("button", { name: /Pausar el temporizador de Sofrito/ }),
		).toBeVisible();
		await page.clock.fastForward(1000);
		expect(calls).toEqual([]);
		expect(await scheduled(request)).toEqual([]);
	});

	test("the icon shows how many lines of the list are still to buy", async ({ page, server }) => {
		await withPush(page, "granted");
		// Without the switch there is no badge: iOS would not show it.
		await page.goto("/");
		await expect(page.getByRole("radio", { name: "Compra" })).toBeVisible();
		expect(await badge(page)).toBeNull();

		await turnOn(page);
		const lines = week.shopping.length;
		await expect.poll(() => badge(page)).toBe(String(lines));

		const [first, second] = week.shopping;
		const at = new Date().toISOString();
		await server.write({
			ticks: [
				{ week_id: WEEK_ID, item: first?.id ?? "", checked: true, bought: false, at },
				{ week_id: WEEK_ID, item: second?.id ?? "", checked: true, bought: true, at },
			],
		});
		await page.goto("/");
		await expect.poll(() => badge(page)).toBe(String(lines - 2));
	});
});

test.describe("in the dark", () => {
	test.use({ colorScheme: "dark" });
	test("the switch reads in dark mode", async ({ page }) => {
		await withPush(page, "granted");
		await turnOn(page);
		await page.waitForTimeout(600);
		await page.screenshot({ path: `${SHOTS}/push-on-dark.png` });
	});
});
