import { defineConfig } from "@playwright/test";

/** The first local Worker's port: Playwright worker n talks to the Worker on `port + n`. */
export const port = Number(process.env.E2E_PORT) || 4173;
/**
 * How many tests run at once, each against a Worker and a database of its own. A deployed app
 * is one database, so there they go one at a time.
 */
const workers = process.env.E2E_BASE_URL ? 1 : Number(process.env.E2E_WORKERS) || 4;
/** Says the build of this run is ready: the other Workers wait for it before they start. */
const built = `.wrangler/e2e-built-${Date.now()}`;
/** The token of the local Worker; a deployed one takes its own from E2E_TOKEN. */
export const LOCAL_TOKEN = "e2e-token";
/**
 * The public half of a VAPID pair whose private half was thrown away: the local Worker hands it
 * to the app so the notifications switch works, and can sign nothing with it (e2e/push.spec.ts).
 */
const TEST_VAPID_PUBLIC_KEY =
	"BNqkopP3O8xeR2lQ2VrKmZk6tP4wFTrsHnbp92oKa_QawetJb1JVB3l0PP1Tfo5x5IVQo8IKIrfRO0goMFarCjs";

export default defineConfig({
	testDir: "e2e",
	forbidOnly: Boolean(process.env.CI),
	// Each test starts by clearing its state, so any of them can run beside any other as long
	// as each Playwright worker has a database of its own (e2e/fixtures.ts picks its Worker).
	workers,
	fullyParallel: true,
	// "The later write wins" reads the machine's clock, and WSL2 steps it back now and then: one
	// retry keeps a clock jump from failing the run. A real failure fails twice.
	retries: 1,
	// The glass draws in WebGL, which is software here and in CI: a long screen needs the room.
	// CI's runner takes about three times as long as a laptop for the same suite.
	timeout: process.env.CI ? 180_000 : 60_000,
	expect: { timeout: process.env.CI ? 15_000 : 5_000 },
	use: {
		// E2E_BASE_URL points the same suite at a deployed app (with E2E_TOKEN): see docs/dev-setup.md.
		baseURL: process.env.E2E_BASE_URL || `http://localhost:${port}`,
		// The phone this app is built for, in points.
		viewport: { width: 393, height: 852 },
		// The phone has three pixels per point; CI draws one, which software WebGL does nine times
		// faster. Layout, the thing the tests assert on, is in points either way.
		deviceScaleFactor: process.env.CI ? 1 : 3,
		isMobile: true,
		hasTouch: true,
		locale: "es-ES",
		timezoneId: "Europe/Madrid",
	},
	projects: [
		{
			name: "webkit",
			testIgnore: /perf\.spec\.ts/,
			use: {
				browserName: "webkit",
				// Optional wrapper for machines where WebKit's system libraries are not installed.
				launchOptions: process.env.TANDA_WEBKIT ? { executablePath: process.env.TANDA_WEBKIT } : {},
			},
		},
		// The fluidity check needs Chromium's tracing and CPU throttling (e2e/perf.spec.ts). CI
		// installs WebKit only and its runner's timings mean nothing, so it runs on a laptop.
		...(process.env.CI
			? []
			: [{ name: "perf", testMatch: /perf\.spec\.ts/, use: { browserName: "chromium" as const } }]),
	],
	...(process.env.E2E_BASE_URL
		? {}
		: {
				// The real Worker over a local D1, started empty: the app and the API as deployed.
				// The first one builds the app; the others wait for that build.
				webServer: Array.from({ length: workers }, (_, n) => ({
					command: [
						n === 0
							? `pnpm build && mkdir -p .wrangler && touch ${built}`
							: `until [ -f ${built} ]; do sleep 0.2; done`,
						`rm -rf .wrangler/e2e-${n}`,
						`wrangler d1 migrations apply tanda --local --persist-to .wrangler/e2e-${n}`,
						`wrangler dev --local --var RECEIPT_READER:sample --port ${port + n} --inspector-port ${port + 1000 + n} --persist-to .wrangler/e2e-${n} --var API_TOKEN:${LOCAL_TOKEN} --var VAPID_PUBLIC_KEY:${TEST_VAPID_PUBLIC_KEY} --show-interactive-dev-session=false`,
					].join(" && "),
					port: port + n,
					// Never reuse: a server left running would serve an old build and pass.
					reuseExistingServer: false,
					timeout: 180_000,
				})),
			}),
});
