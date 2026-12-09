/**
 * Writes the prototypes from the sample week into test-results/design/ (git-ignored): one page per screen
 * (<direction>-<screen>.html, what the screenshots use) and index.html, every screen on one page
 * for reading on the phone. Run with `pnpm design`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { a } from "./a.ts";
import { b } from "./b.ts";
import { c } from "./c.ts";
import { type Direction, SCREEN_NAMES } from "./lib.ts";

export const directions: Direction[] = [a, b, c];

const base = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;-webkit-font-smoothing:antialiased}button{cursor:pointer}p{margin:0;text-wrap:pretty}h1,h2{text-wrap:balance}:focus-visible{outline:3px solid currentColor;outline-offset:2px}`;

export function page(direction: Direction, screen: keyof Direction["screens"]): string {
	return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="${direction.scheme}">
<title>${direction.name}: ${SCREEN_NAMES[screen]}</title>
${direction.fonts ?? ""}
<style>${base}${direction.css}</style>
</head>
<body>
${direction.screens[screen]()}
</body>
</html>
`;
}

const screens = Object.keys(SCREEN_NAMES) as (keyof typeof SCREEN_NAMES)[];

/** A direction's stylesheet, scoped to its own frames with CSS nesting so three can share a page. */
const scoped = (direction: Direction) =>
	`.frame.${direction.id}{color-scheme:${direction.scheme};${direction.css.replace(/(^|})\s*(:root|body)\{/g, "$1&{")}}`;

const overview = `
body{background:#ECECEF;color:#111;font:16px/1.4 -apple-system,system-ui,"Helvetica Neue",sans-serif}
.intro,.direction>header{max-width:68ch;padding:0 20px}
.intro{padding-top:24px}
.intro h1{font-size:26px;line-height:1.15;margin:0 0 8px}
.intro p{margin:0 0 10px;color:#3C3C43}
.jump{position:sticky;top:0;z-index:2;display:flex;gap:6px;padding:8px 20px;background:#ECECEF;overflow-x:auto}
.jump a{flex:none;min-height:44px;display:grid;place-items:center;padding:0 10px;font-size:14px;border-radius:8px;background:#fff;color:#111;font-weight:600;text-decoration:none}
.direction{padding:28px 0 8px;scroll-margin-top:60px}
.direction h2{font-size:22px;margin:0 0 4px}
.direction>header p{margin:0 0 16px;color:#3C3C43}
.frames{display:flex;flex-wrap:wrap;gap:28px 24px;align-items:flex-start}
figure{margin:0;width:393px;max-width:100%}
figcaption{padding:0 20px 8px;font-size:14px;font-weight:600;color:#3C3C43}
.frame{overflow:hidden}
.frame .tabs,.frame .pager{position:static}
@media (min-width:500px){.frames{padding:0 20px}figcaption{padding-left:0}.frame{border-radius:28px}}
`;

function index(): string {
	return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tanda: tres direcciones de diseño</title>
<meta name="claude:search" content="Tres propuestas de diseño para Tanda, una app de móvil con el menú de la semana, la compra y un modo cocina paso a paso. Cada propuesta enseña cuatro pantallas a tamaño real: Hoy, Modo cocina, Compra y Semana, con datos de ejemplo. Prototipos estáticos para comparar y elegir una dirección visual.">
${directions.map((direction) => direction.fonts ?? "").join("")}
<style>${base}${overview}${directions.map(scoped).join("")}</style>
</head>
<body>
<header class="intro">
<h1>Tanda: tres direcciones de diseño</h1>
<p>Cuatro pantallas por dirección, a tamaño real y con una semana inventada: Hoy, Modo cocina, Compra y Semana. Es miércoles 7, día de oficina, y esta noche toca cocinar una tanda de lentejas.</p>
<p>Son maquetas: los botones no hacen nada. Cada pantalla deja arriba y abajo el hueco que ocupan la hora y la barra de inicio del iPhone.</p>
</header>
<nav class="jump" aria-label="Direcciones">${directions.map((direction) => `<a href="#${direction.slug}">${direction.name}</a>`).join("")}</nav>
${directions
	.map(
		(direction) => `<section class="direction" id="${direction.slug}">
<header><h2>${direction.name}</h2><p>${direction.idea}</p></header>
<div class="frames">${screens.map((screen) => `<figure><figcaption>${SCREEN_NAMES[screen]}</figcaption><div class="frame ${direction.id}">${direction.screens[screen]().replace("<main ", "<div ").replace("</main>", "</div>")}</div></figure>`).join("")}</div>
</section>`,
	)
	.join("")}
</body>
</html>
`;
}

if (import.meta.main) {
	const out = new URL("../test-results/design/", import.meta.url);
	mkdirSync(out, { recursive: true });
	for (const direction of directions) {
		for (const screen of screens) {
			writeFileSync(new URL(`${direction.id}-${screen}.html`, out), page(direction, screen));
		}
	}
	writeFileSync(new URL("index.html", out), index());
	console.log(`wrote ${directions.length * 4} screens to test-results/design/`);
}
