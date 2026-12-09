import { defineConfig } from "@playwright/test";

const port = 4173;

export default defineConfig({
	testDir: "e2e",
	forbidOnly: Boolean(process.env.CI),
	use: {
		// E2E_BASE_URL points the same suite at a deployed app.
		baseURL: process.env.E2E_BASE_URL || `http://localhost:${port}`,
		// The phone this app is built for, in points.
		viewport: { width: 393, height: 852 },
		deviceScaleFactor: 3,
		isMobile: true,
		hasTouch: true,
		locale: "es-ES",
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
					command: `pnpm build && pnpm preview --port ${port} --strictPort`,
					port,
					// Never reuse: a preview left running would serve an old build and pass.
					reuseExistingServer: false,
				},
			}),
});
