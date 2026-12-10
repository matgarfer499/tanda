/**
 * Builds the round 2 prototype into test-results/design/ (git-ignored): one working page,
 * index.html, with the dish photos beside it. Run with `pnpm design`.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { model } from "./lib.ts";

const here = (path: string) => new URL(path, import.meta.url);
const out = here("../test-results/design/");

/** Recipe id -> photo file in design/photos/ and its credit line. Recipes without one get a tile. */
const credits: Record<string, { file: string; credit: string }> = JSON.parse(
	readFileSync(here("./photos/credits.json"), "utf8"),
);
const photos = Object.fromEntries(
	Object.entries(credits)
		.filter(([, photo]) => existsSync(here(`./photos/${photo.file}`)))
		.map(([id, photo]) => [id, { file: `photos/${photo.file}`, credit: photo.credit }]),
);

const TABS = [
	["hoy", "Hoy", '<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9.5h11V10"/>'],
	[
		"semana",
		"Semana",
		'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
	],
	[
		"compra",
		"Compra",
		'<path d="M4 5h2.2l2 10.5h9.6L20 8H7.2"/><circle cx="9.5" cy="19" r="1.2"/><circle cx="17" cy="19" r="1.2"/>',
	],
	[
		"despensa",
		"Despensa",
		'<path d="M3.5 20.5h17M3.5 11h17"/><rect x="6" y="5" width="4" height="6" rx="1"/><rect x="13" y="6.5" width="5" height="4.5" rx="1"/><rect x="5.5" y="14.5" width="6" height="6" rx="1"/><path d="M15 20.5v-4.5a1.5 1.5 0 0 1 3 0v4.5"/>',
	],
] as const;

export const page = () => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Tanda: prototipo Cristal</title>
<meta name="claude:search" content="Prototipo navegable de Tanda, una app de móvil con el menú de la semana, la compra, la despensa y un modo cocina paso a paso, en estilo de cristal translúcido. Se puede tocar: abrir una receta, elegir raciones, cocinar deslizando los pasos con temporizadores, tachar la compra, pasarla a la despensa e intercambiar comidas entre días. Fotos de los platos y datos de ejemplo.">
<style>${readFileSync(here("./app.css"), "utf8")}</style>
</head>
<body>
<div class="phone">
<div id="ambient" aria-hidden="true"></div>
<main id="screen"></main>
<nav class="tabbar" aria-label="Secciones">${TABS.map(([id, label, paths]) => `<button data-tab="${id}"><svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>${label}</button>`).join("")}</nav>
<section id="recipe" class="layer" aria-label="Receta"></section>
<section id="cook" class="layer" aria-label="Modo cocina"></section>
<div id="scrim"></div>
<section id="sheet" class="layer" aria-label="Cambiar comida"></section>
<section id="done" class="layer" aria-label="Receta terminada"></section>
<div id="toast" role="status"></div>
</div>
<script type="application/json" id="data">${JSON.stringify(model(photos)).replace(/</g, "\\u003c")}</script>
<script>${readFileSync(here("./app.js"), "utf8")}</script>
</body>
</html>
`;

if (import.meta.main) {
	mkdirSync(out, { recursive: true });
	if (existsSync(here("./photos/")))
		cpSync(here("./photos/"), new URL("photos/", out), { recursive: true });
	writeFileSync(new URL("index.html", out), page());
	console.log(`wrote test-results/design/index.html with ${Object.keys(photos).length} photos`);
}
