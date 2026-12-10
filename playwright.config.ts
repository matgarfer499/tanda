import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT) || 4173;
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
	// One at a time: the tests share one database and each starts by clearing its state.
	workers: 1,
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
		deviceScaleFactor: 3,
		isMobile: true,
		hasTouch: true,
		locale: "es-ES",
		timezoneId: "Europe/Madrid",
	},
	projects: [
		{
			name: "webkit",
			use: {
				browserName: "webkit",
				// Optional wrapper for machines where WebKit's system libraries are not installed.
				launchOptions: process.env.TANDA_WEBKIT ? { executablePath: process.env.TANDA_WEBKIT } : {},
			},
		},
	],
	...(process.env.E2E_BASE_URL
		? {}
		: {
				webServer: {
					// The real Worker over a local D1, started empty: the app and the API as deployed.
					command: [
						"pnpm build",
						"rm -rf .wrangler/e2e",
						"wrangler d1 migrations apply tanda --local --persist-to .wrangler/e2e",
						`wrangler dev --local --var RECEIPT_READER:sample --port ${port} --inspector-port ${port + 1000} --persist-to .wrangler/e2e --var API_TOKEN:${LOCAL_TOKEN} --var VAPID_PUBLIC_KEY:${TEST_VAPID_PUBLIC_KEY} --show-interactive-dev-session=false`,
					].join(" && "),
					port,
					// Never reuse: a server left running would serve an old build and pass.
					reuseExistingServer: false,
					timeout: 120_000,
				},
			}),
});
