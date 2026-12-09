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

const DIRECTIONS = ["Plato", "Fogón", "Lista", "Cristal"];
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
] as const;

export const page = () => `<!doctype html>
<html lang="es" data-dir="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Tanda: prototipo, ronda 2</title>
<meta name="claude:search" content="Prototipo navegable de Tanda, una app de móvil con el menú de la semana, la compra y un modo cocina paso a paso. Se puede tocar: abrir una receta, cocinar deslizando los pasos con temporizadores, tachar la compra e intercambiar comidas entre días. Arriba se cambia entre tres direcciones de diseño con fotos de los platos y datos de ejemplo.">
<style>${readFileSync(here("./app.css"), "utf8")}</style>
</head>
<body>
<div class="pick-dir" data-dir-pick><span>Maqueta. Dirección:</span>${DIRECTIONS.map((name, index) => `<button data-dir="${index + 1}" aria-pressed="${index === 0}">${name}</button>`).join("")}</div>
<div class="phone">
<div id="ambient" aria-hidden="true"></div>
<main id="screen"></main>
<nav class="tabbar" aria-label="Secciones">${TABS.map(([id, label, paths]) => `<button data-tab="${id}"><svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>${label}</button>`).join("")}</nav>
<section id="recipe" class="layer" aria-label="Receta"></section>
<section id="cook" class="layer" aria-label="Modo cocina"></section>
<div id="scrim"></div>
<section id="sheet" class="layer" aria-label="Cambiar comida"></section>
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
