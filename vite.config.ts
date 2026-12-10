import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Emits sw.js with the list of files the build wrote, so the service worker can keep all of
 * them (lazy route chunks too) for opening the app without a connection.
 */
function serviceWorker(): Plugin {
	return {
		name: "tanda-service-worker",
		apply: "build",
		generateBundle(_options, bundle) {
			const files = [
				"/",
				...[...Object.keys(bundle), ...readdirSync("public")].map((f) => `/${f}`),
			];
			const list = JSON.stringify(files.sort());
			// A new build has new file names, so a new cache name: the old cache goes on activate.
			// public/ files keep their name when they change, so their content counts too.
			const hash = createHash("sha256").update(list);
			for (const f of readdirSync("public").sort()) hash.update(readFileSync(`public/${f}`));
			const version = hash.digest("hex").slice(0, 12);
			const source = readFileSync("src/app/sw.js", "utf8")
				.replace("__FILES__", list)
				.replace("__VERSION__", version);
			this.emitFile({ type: "asset", fileName: "sw.js", source });
		},
	};
}

export default defineConfig({
	plugins: [
		// Must come before react(), or route generation fails silently.
		tanstackRouter({ target: "react", autoCodeSplitting: true }),
		react(),
		tailwindcss(),
		serviceWorker(),
	],
	resolve: {
		alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
	},
	test: { include: ["src/**/*.test.ts?(x)", "worker/**/*.test.ts"] },
});
