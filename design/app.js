// The prototype's runtime: plain DOM, no framework, so it runs as-is in a published page.
// `DATA` is the model from lib.ts, inlined by build.ts.
const DATA = JSON.parse(document.getElementById("data").textContent);
const $ = (selector, root = document) => root.querySelector(selector);
const esc = (text) =>
	String(text).replace(
		/[&<>"]/g,
		(c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
	);
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const state = {
	tab: "hoy",
	days: DATA.days,
	ticked: new Set(
		DATA.shopping.sections.flatMap((s) => s.items.filter((i) => i.checked).map((i) => i.id)),
	),
	/** Days whose meals were swapped: their published totals no longer apply. */
	moved: new Set(),
	/** timer key -> { label, total, left, running } */
	timers: new Map(),
	/** recipe id -> servings chosen; a recipe not here is cooked at its own yield. */
	servings: {},
	/** Shopping lines already taken home: off the list, in the pantry. */
	bought: new Set(),
	hideTicked: false,
	pantry: DATA.pantry,
};
const todayIndex = state.days.findIndex((day) => day.isToday);

// ── Icons: one 24px stroke set, drawn here so each direction can restyle them with CSS. ──
const svg = (body, extra = "") =>
	`<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;
const ICON = {
	hoy: svg('<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9.5h11V10"/>'),
	semana: svg(
		'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
	),
	compra: svg(
		'<path d="M4 5h2.2l2 10.5h9.6L20 8H7.2"/><circle cx="9.5" cy="19" r="1.2"/><circle cx="17" cy="19" r="1.2"/>',
	),
	check: svg('<path class="tick" d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/>'),
	close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
	back: svg('<path d="M15 5l-7 7 7 7"/>'),
	next: svg('<path d="M9 5l7 7-7 7"/>'),
	swap: svg(
		'<path d="M7 4 3.5 7.5 7 11"/><path d="M3.5 7.5h13"/><path d="m17 13 3.5 3.5L17 20"/><path d="M20.5 16.500h-13"/>',
	),
	play: svg('<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>'),
	pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3"/>'),
	clock: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.500h5"/>'),
	eye: svg(
		'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
	),
	bulb: svg(
		'<path d="M9 18h6M10 21h4"/><path d="M8.5 15a6 6 0 1 1 7 0c-.600.5-1 1.2-1 2h-5c0-.800-.400-1.5-1-2z"/>',
	),
	box: svg(
		'<path d="M4 8h16v10.500a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 18.500z"/><path d="M3 5h18v3H3z"/>',
	),
	pot: svg(
		'<path d="M5 10h14v6.500a3.5 3.5 0 0 1-3.5 3.500h-7A3.5 3.5 0 0 1 5 16.500z"/><path d="M2.5 12H5M19 12h2.500M9 6.500c0-1 1-1 1-2M14 6.500c0-1 1-1 1-2"/>',
	),
	out: svg(
		'<path d="M7 3v8M4.5 3v4a2.5 2.5 0 0 0 5 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3zM17 10v11"/>',
	),
	despensa: svg(
		'<path d="M3.5 20.500h17M3.5 11h17"/><rect x="6" y="5" width="4" height="6" rx="1"/><rect x="13" y="6.500" width="5" height="4.500" rx="1"/><rect x="5.500" y="14.500" width="6" height="6" rx="1"/><path d="M15 20.500v-4.500a1.500 1.500 0 0 1 3 0v4.500"/>',
	),
	minus: svg('<path d="M6 12h12"/>'),
	plus: svg('<path d="M6 12h12M12 6v12"/>'),
	hat: svg(
		'<path d="M7 14a4 4 0 0 1-.500-7.900 5 5 0 0 1 9.800-.300A4 4 0 0 1 17 14z"/><path d="M7 14v5.500h10V14M7 17h10"/>',
	),
	oven: svg(
		'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M4 8.500h16M7.5 6h.010M11 6h.01"/><rect x="7.5" y="11.5" width="9" height="6" rx="1"/>',
	),
};
const recipe = (id) => DATA.recipes[id];
/** A dish photo, or a plain tile with the dish's initial when the recipe has none. */
function photo(id, cls = "") {
	const r = id && recipe(id);
	if (r?.photo) return `<img class="ph ${cls}" src="${r.photo.file}" alt="" loading="lazy">`;
	return `<span class="ph none ${cls}" aria-hidden="true">${id ? esc(r.title.charAt(0)) : ICON.out}</span>`;
}
const TAG = {
	cook: ["Cocinar", ICON.pot],
	batch: ["De tanda", ICON.box],
	assemble: ["Montar", ""],
	out: ["Fuera", ICON.out],
};
// The owner's call: a tupper is a batch portion like any other, so both read "De tanda".
function tag(meal) {
	const [label, icon] = TAG[meal.kind];
	return `<span class="tag ${meal.kind}">${icon}${label}</span>`;
}

/** Servings the cook chose for a recipe, or the recipe's own. */
const servingsOf = (id) => state.servings[id] ?? recipe(id).yields;
/** An amount that follows the servings selector: every option is in the markup, none computed. */
const amount = (item, id) =>
	`<b data-amounts="${esc(item.amounts.join("|"))}">${esc(item.amounts[servingsOf(id) - 1] || "al gusto")}</b>`;
const plural = (n, one, many) => `${n}\u00a0${n === 1 ? one : many}`;

// ── What the food is in, drawn: pot, pan, oven, air fryer or a bowl, with fire and steam. ──
const STEAM =
	'<g class="steam"><path d="M38 20c-3-3 3-5 0-9"/><path d="M48 18c-3-3 3-6 0-10"/><path d="M58 20c-3-3 3-5 0-9"/></g>';
const FIRE = `<g class="fire">${[36, 48, 60].map((x) => `<path d="M${x} 71c-6-4-4-9 0-15 4 6 6 11 0 15z"/>`).join("")}</g>`;
const VESSEL = {
	pot: `${STEAM}<path d="M26 30h44v14a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8z"/><path d="M22 30h52M19 37h7M70 37h7M44 25.500h8"/>${FIRE}`,
	pan: `${STEAM}<path d="M22 40h44v3a9 9 0 0 1-9 9H31a9 9 0 0 1-9-9z"/><path d="M66 42h24"/>${FIRE}`,
	oven: '<rect x="20" y="8" width="56" height="58" rx="9"/><path d="M20 23h56M29 15.500h.010M37 15.500h.010M61 15.500h8"/><rect class="glow" x="29" y="31" width="38" height="26" rx="5"/><path class="rack" d="M33 48h30"/>',
	fryer: `${STEAM}<rect x="28" y="24" width="40" height="44" rx="12"/><path d="M28 46h40M42 57h12"/><g class="fan"><circle cx="48" cy="35" r="6.500"/><path d="M48 28.500v13M41.500 35h13"/></g>`,
	bowl: '<path d="M20 34h56a28 24 0 0 1-56 0z"/><path d="M40 60h16"/>',
};
/** The top of a step: the vessel, alive at the step's heat, and the heat in words and pips. */
function stage(s) {
	const hob = s.heat && !s.heat.oven;
	const level = hob ? s.heat.level : 0;
	return `<div class="stage" data-vessel="${s.vessel.kind}" data-level="${level}"${s.heat ? " data-hot" : ""}>
<svg class="vessel" viewBox="0 0 96 72" width="96" height="72" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VESSEL[s.vessel.kind]}</svg>
<div><small>${esc(s.vessel.label)}</small><b>${esc(s.heat ? s.heat.label : "Sin fuego")}</b>${hob ? `<span class="pips" role="img" aria-label="Nivel ${level} de 5">${[1, 2, 3, 4, 5].map((n) => `<i${n <= level ? ' class="on"' : ""}></i>`).join("")}</span>` : ""}</div></div>`;
}
const UTENSIL = [
	["olla", "pot"],
	["cazo", "pot"],
	["sartén", "pan"],
	["horno", "oven"],
	["freidora", "fryer"],
];
/** A utensil chip, with the vessel's drawing when the name says which one it is. */
function utensil(name) {
	const kind = UTENSIL.find(([word]) => new RegExp(`(?<!\\p{L})${word}`, "iu").test(name))?.[1];
	return `<li>${kind ? `<svg class="ic" viewBox="0 18 96 54" width="34" height="20" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VESSEL[kind].replace(STEAM, "").replace(FIRE, "")}</svg>` : ICON.box}${esc(name)}</li>`;
}

// ── Screens ──
function hoy() {
	const day = state.days[todayIndex];
	const cook = day.meals.find((meal) => meal.kind === "cook");
	const rest = day.meals.filter((meal) => meal !== cook);
	const r = cook && recipe(cook.recipe);
	return `<header class="top"><p class="over">${esc(day.name)} ${day.number}${day.office ? ", oficina" : ""}</p><h1>${cook ? `Hoy cocinas ${esc(r.short)}` : "Hoy no se cocina"}</h1></header>
${
	cook
		? `<article class="hero">
<button class="hero-open" data-open="${cook.recipe}" aria-label="Ver la receta de ${esc(r.title)}">${photo(cook.recipe, "hero-ph")}<span class="hero-text"><small>${esc(cook.meal)}</small><b>${esc(r.title)}</b><span class="facts"><span>${ICON.clock}${r.minutes}&nbsp;min</span><span>${ICON.box}${r.yields}&nbsp;raciones</span></span></span></button>
<div class="hero-actions"><button class="btn primary" data-cook="${cook.recipe}">${ICON.play}Empezar a cocinar</button><button class="btn quiet icon" data-swap="${todayIndex}:${day.meals.indexOf(cook)}" aria-label="Cambiar la cena de hoy por otra">${ICON.swap}</button></div>
</article>`
		: ""
}
<h2>El resto del día</h2>
<div class="rows">${rest.map((meal) => mealRow(meal, todayIndex, day.meals.indexOf(meal), false)).join("")}</div>
${totals(day, todayIndex)}`;
}
function totals(day, index) {
	if (state.moved.has(index))
		return `<p class="sum moved">Has cambiado comidas de este día. El coach recalcula las calorías en la próxima publicación.</p>`;
	return `<p class="sum"><span><b>${day.totals.kcal}</b>&nbsp;kcal de ${DATA.targets.kcal}</span><span><b>${day.totals.protein_g}&nbsp;g</b> de proteína de ${DATA.targets.protein_g}</span></p>`;
}
function mealRow(meal, dayIndex, mealIndex, swappable) {
	const open = meal.recipe ? `data-open="${meal.recipe}"` : "disabled";
	return `<div class="row"><button class="row-main" ${open}>${photo(meal.recipe)}<span class="row-text"><small>${esc(meal.meal)}</small><b>${esc(meal.title)}</b><span class="row-sub">${tag(meal)}${meal.kind === "batch" ? `<span class="from">${esc(meal.detail.replace(/De la tanda del (...)\S*/, "del $1"))}</span>` : meal.kind === "out" ? "" : `<span>${recipe(meal.recipe).minutes}&nbsp;min</span>`}</span></span></button>${swappable ? `<button class="btn quiet icon" data-swap="${dayIndex}:${mealIndex}" aria-label="Cambiar ${esc(meal.meal.toLowerCase())} del ${esc(state.days[dayIndex].name.toLowerCase())}">${ICON.swap}</button>` : ""}</div>`;
}
function semana() {
	return `<header class="top"><p class="over">${esc(DATA.weekRange)}</p><h1>Semana</h1></header>
${state.days
	.map(
		(
			day,
			d,
		) => `<section class="day${day.isToday ? " now" : ""}${d < todayIndex ? " past" : ""}"><h2>${esc(day.name)} ${day.number}${day.isToday ? "<em>Hoy</em>" : ""}${day.office ? "<span>Oficina</span>" : ""}</h2>
<div class="rows">${day.meals.map((meal, m) => (meal.meal === "Desayuno" ? "" : mealRow(meal, d, m, d >= todayIndex))).join("")}</div></section>`,
	)
	.join("")}
<p class="foot">Desayuno toda la semana: yogur con fruta y nueces.</p>`;
}
function compra() {
	const sections = DATA.shopping.sections
		.map((s) => ({ ...s, items: s.items.filter((i) => !state.bought.has(i.id)) }))
		.filter((s) => s.items.length);
	const all = sections.flatMap((s) => s.items);
	const done = all.filter((item) => state.ticked.has(item.id)).length;
	const top = `<header class="top"><p class="over">${esc(DATA.shopping.chain)}, por pasillos</p><h1>Compra</h1>`;
	if (!all.length)
		return `${top}</header><div class="empty">${ICON.check}<b>Compra terminada</b><p>Todo lo que compraste está en la despensa.</p><button class="btn quiet" data-tab="despensa">${ICON.despensa}Ver la despensa</button></div>`;
	return `${top}
<div class="progress" role="img" aria-label="${done} de ${all.length} en el carro"><i style="transform:scaleX(${done / all.length})"></i></div>
<p class="count"><b>${done}</b> de ${all.length} en el carro</p>
<button class="toggle" data-hide role="switch" aria-checked="${state.hideTicked}"><span>Ocultar lo tachado</span><i></i></button></header>
<div class="aisles${state.hideTicked ? " hide-ticked" : ""}">${sections
		.map(
			(
				section,
			) => `<section class="aisle"><h2>${esc(section.section)}<span>${section.items.filter((i) => !state.ticked.has(i.id)).length || "Hecho"}</span></h2>
<div class="rows">${section.items.map((item) => `<button class="pick${state.ticked.has(item.id) ? " on" : ""}" data-tick="${item.id}" aria-pressed="${state.ticked.has(item.id)}"><span class="box">${ICON.check}</span><span class="pick-name">${esc(item.line)}</span><span class="pick-qty">${esc(item.amount)}</span></button>`).join("")}</div></section>`,
		)
		.join("")}</div>
<div class="dock finish"${done ? "" : " hidden"}><button class="btn primary" data-finish>${ICON.despensa}<span>${finishLabel(done)}</span></button></div>`;
}
const finishLabel = (n) => `Finalizar compra (${n})`;
/** Takes home what is ticked: off the list and into the pantry. */
function finishShopping() {
	const taken = DATA.shopping.sections.flatMap((s) =>
		s.items
			.filter((i) => state.ticked.has(i.id) && !state.bought.has(i.id))
			.map((i) => ({ name: i.line, value: i.value, unit: i.unit, section: s.section })),
	);
	for (const item of taken) {
		state.bought.add(item.id);
		state.ticked.delete(item.id);
		stock(item);
	}
	render();
	toast(`${plural(taken.length, "producto", "productos")} a la despensa`);
}

// ── Pantry: what is at home, and whether tonight's dish can be cooked with it. ──
// shortcut: names match by their text without plural or brackets, enough for sample data; the
// app needs a food id shared by recipes, shopping lines and the pantry.
const norm = (name) =>
	name
		.toLowerCase()
		.replace(/\s*\(.*\)/, "")
		.replace(/s$/, "");
const differs = (a, b) => norm(a) !== norm(b);
/** Adds to the pantry: on top of what is there when name and unit match, as a new line if not. */
function stock(item) {
	const there = state.pantry.find((p) => !differs(p.name, item.name) && p.unit === item.unit);
	if (there) there.value += item.value;
	else state.pantry.push(item);
}
// shortcut: three units and one rule each, enough for a mock-up; the app formats with
// src/shared/amounts.ts.
const STEP = { g: 50, ml: 50, ud: 1 };
function quantity(p) {
	if (!p.value) return "";
	if (p.unit === "ud") return String(p.value);
	const big = p.value >= 1000;
	return `${String(big ? p.value / 1000 : p.value).replace(".", ",")}\u00a0${big ? (p.unit === "g" ? "kg" : "l") : p.unit}`;
}
const has = (food) => state.pantry.some((p) => !differs(p.name, food));
/** Every product the app has seen: the pantry, the shopping list and the week's ingredients. */
const known = () =>
	[
		...new Set([
			...state.pantry.map((p) => p.name),
			...DATA.shopping.sections.flatMap((s) => s.items.map((i) => i.line)),
			...Object.values(DATA.recipes).flatMap((r) => r.ingredients.map((i) => i.food)),
		]),
	].sort((a, b) => a.localeCompare(b, "es"));
function despensa() {
	const cook = state.days[todayIndex].meals.find((meal) => meal.kind === "cook");
	const r = cook && recipe(cook.recipe);
	const missing = r ? r.ingredients.filter((i) => !has(i.food)) : [];
	const groups = [...new Set(state.pantry.map((p) => p.section))];
	return `<header class="top"><p class="over">Lo que tienes en casa</p><h1>Despensa</h1></header>
${
	r
		? `<article class="need${missing.length ? "" : " ok"}">${photo(cook.recipe)}<div><small>Para la ${esc(cook.meal.toLowerCase())} de hoy, ${esc(r.short)}</small>
<b>${missing.length ? `Te ${missing.length === 1 ? "falta" : "faltan"} ${missing.length} de ${r.ingredients.length} ingredientes` : "Tienes todo"}</b></div>
${missing.length ? `<ul class="missing">${missing.map((i) => `<li>${esc(i.food)}</li>`).join("")}</ul><button class="btn quiet" data-swap="${todayIndex}:${state.days[todayIndex].meals.indexOf(cook)}">${ICON.swap}Cambiar la ${esc(cook.meal.toLowerCase())} de hoy</button>` : ""}</article>`
		: ""
}
${groups
	.map(
		(group) =>
			`<section class="aisle"><h2>${esc(group)}<span>${state.pantry.filter((p) => p.section === group).length}</span></h2><div class="rows">${state.pantry
				.map((p, index) =>
					p.section === group
						? `<div class="stock"><span class="pick-name">${esc(p.name)}</span><span class="pick-qty">${esc(quantity(p))}</span><button class="btn quiet icon small" data-less="${index}" aria-label="${p.value > (STEP[p.unit] ?? 0) ? `Menos ${esc(p.name)}` : `Se acabó: ${esc(p.name)}`}">${ICON.minus}</button>${p.value ? `<button class="btn quiet icon small" data-more="${index}" aria-label="Más ${esc(p.name)}">${ICON.plus}</button>` : ""}</div>`
						: "",
				)
				.join("")}</div></section>`,
	)
	.join("")}
<form class="add" data-add><input name="name" list="known" required aria-label="Producto" placeholder="Añadir un producto" autocomplete="off"><datalist id="known">${known()
		.map((name) => `<option value="${esc(name)}">`)
		.join("")}</datalist>
<input name="value" type="number" inputmode="decimal" min="0" step="any" aria-label="Cantidad" placeholder="Cantidad"><select name="unit" aria-label="Unidad"><option value="g">g</option><option value="ml">ml</option><option value="ud">uds</option></select><button class="btn primary icon" aria-label="Añadir a la despensa">${ICON.plus}</button></form>
<p class="foot">El coach ve esta lista al preparar la semana y puede proponerte recetas con lo que tienes.</p>`;
}
const SCREENS = { hoy, semana, compra, despensa };
function render() {
	$("#screen").innerHTML = SCREENS[state.tab]();
	$(".tabbar").style.setProperty("--tab", Object.keys(SCREENS).indexOf(state.tab));
	for (const tab of document.querySelectorAll(".tabbar button")) {
		if (tab.dataset.tab === state.tab) tab.setAttribute("aria-current", "page");
		else tab.removeAttribute("aria-current");
	}
}

// ── Recipe: pushed from the right, back at the bottom-left where the thumb is. ──
function openRecipe(id) {
	const r = recipe(id);
	const n = r.nutrition;
	const stat = (value, unit, label) =>
		value == null ? "" : `<li><b>${value}${unit}</b><span>${label}</span></li>`;
	const fold = (title, body, open = false) =>
		`<details${open ? " open" : ""}><summary>${title}${ICON.next}</summary><div class="fold">${body}</div></details>`;
	$("#recipe").innerHTML = `<div class="scroll">
${photo(id, "cover")}
<div class="pad"><h1>${esc(r.title)}</h1>
<p class="facts"><span>${ICON.clock}${r.minutes}&nbsp;min${r.assembled ? "" : `, ${r.active} de trabajo`}</span></p>
<div class="servings"><span>${ICON.box}Raciones</span><button class="btn quiet icon small" data-serv="-1" aria-label="Una ración menos">${ICON.minus}</button><b aria-live="polite"></b><button class="btn quiet icon small" data-serv="1" aria-label="Una ración más">${ICON.plus}</button></div>
${fold("El plato", `${r.why ? `<p class="why">${esc(r.why)}</p>` : ""}<p class="why">${r.assembled ? `Se monta en ${r.minutes}&nbsp;min, sin cocinar.` : `${r.minutes}&nbsp;min en total, ${r.active} de ellos de trabajo.`} La receta está escrita para ${plural(r.yields, "ración", "raciones")}.</p>${r.equipment.length ? `<ul class="utensils">${r.equipment.map(utensil).join("")}</ul>` : ""}`)}
${fold("Nutrición por ración", `<ul class="stats">${stat(n.kcal, "", "kcal")}${stat(n.protein_g, "&nbsp;g", "proteína")}${stat(n.carbs_g, "&nbsp;g", "hidratos")}${stat(n.fat_g, "&nbsp;g", "grasa")}</ul>`)}
${fold("Ingredientes", `<ul class="ings">${r.ingredients.map((i) => `<li><span>${esc(i.food)}</span>${amount(i, id)}</li>`).join("")}</ul>`, true)}
${fold("Pasos", `<ol class="outline">${r.steps.map((s, k) => `<li><button data-cook="${id}" data-step="${k}"><svg class="mini" viewBox="0 0 96 72" width="40" height="30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VESSEL[s.vessel.kind].replace(STEAM, "").replace(s.heat?.level ? "" : FIRE, "")}</svg><span><b>${esc(s.title || "Montar")}</b><small>${esc(s.heat ? s.heat.label : s.vessel.label)}${s.timers.length ? `, ${s.timers.map((t) => t.range).join(" + ")}` : ""}</small></span>${ICON.next}</button></li>`).join("")}</ol>`)}
${r.photo ? `<p class="credit">Foto: ${esc(r.photo.credit)}</p>` : ""}</div></div>
<div class="dock"><button class="btn quiet icon" data-close="recipe" aria-label="Volver">${ICON.back}</button><button class="btn primary" data-cook="${id}">${ICON.play}Empezar a cocinar</button></div>`;
	$("#recipe").dataset.recipe = id;
	setServings(id, servingsOf(id));
	show("recipe");
}
/** Sets the servings of a recipe and reprints every amount on screen that follows them. */
function setServings(id, n) {
	const max = recipe(id).ingredients.reduce((most, i) => Math.max(most, i.amounts.length), 1);
	const servings = Math.min(max, Math.max(1, n));
	state.servings[id] = servings;
	for (const el of document.querySelectorAll("#recipe [data-amounts]"))
		el.textContent = el.dataset.amounts.split("|")[servings - 1] || "al gusto";
	$("#recipe .servings b").textContent = servings;
	$("#recipe [data-serv='-1']").disabled = servings === 1;
	$("#recipe [data-serv='1']").disabled = servings === max;
}

// ── Cook mode: one step per page, swiped sideways with the browser's own momentum. ──
let cooking = null;
function openCook(id, at = 0) {
	const r = recipe(id);
	cooking = { id, step: at };
	$("#cook").innerHTML =
		`<div class="cook-top"><div class="segs">${r.steps.map(() => "<i></i>").join("")}</div><button class="btn quiet icon small" data-close="cook" aria-label="Salir del modo cocina">${ICON.close}</button></div>
<div class="pages">${r.steps
			.map(
				(s, n) => `<section class="page" aria-label="Paso ${n + 1} de ${r.steps.length}">
<p class="over">Paso ${n + 1} de ${r.steps.length}, ${plural(servingsOf(id), "ración", "raciones")}</p><h1>${esc(s.title || r.title)}</h1>
${stage(s)}
<p class="do">${esc(s.text)}</p>
<div class="timers">${s.timers.map((t) => timerButton(`${id}/${t.id}`, t)).join("")}</div>
<ul class="uses">${s.uses.map((u) => `<li><button class="use" aria-pressed="false"><span class="box">${ICON.check}</span><span>${esc(u.food)}${u.half ? "<small>la mitad</small>" : ""}</span>${amount(u, id)}</button></li>`).join("")}</ul>
${s.cue ? `<p class="note">${ICON.eye}<span><b>Listo cuando</b> ${esc(s.cue.charAt(0).toLowerCase() + s.cue.slice(1))}</span></p>` : ""}
${s.tip ? `<p class="note tip">${ICON.bulb}<span>${esc(s.tip)}</span></p>` : ""}
</section>`,
			)
			.join("")}</div>
<div class="running" aria-live="polite"></div>
<div class="dock"><button class="btn quiet icon" data-go="-1" aria-label="Paso anterior">${ICON.back}</button><button class="btn primary" data-go="1"><span class="go-label"></span>${ICON.next}</button></div>`;
	show("cook");
	const pages = $("#cook .pages");
	pages.scrollTo({ left: at * pages.clientWidth, behavior: "instant" });
	// A touch or the wheel takes over from a button's scroll, which may then never reach its target.
	for (const type of ["pointerdown", "wheel"])
		pages.addEventListener(type, () => {
			if (cooking) cooking.target = undefined;
		});
	pages.addEventListener("scroll", () => {
		// The scroll can outlive cook mode: closed while a button's scroll is in flight.
		if (!cooking) return;
		const step = Math.round(pages.scrollLeft / pages.clientWidth);
		// While a button's own scroll is in flight the step is already set: quick taps must add up.
		if (cooking.target !== undefined) {
			if (step === cooking.target) cooking.target = undefined;
			return;
		}
		if (step !== cooking.step) {
			cooking.step = step;
			syncCook();
		}
	});
	syncCook();
}
function timerButton(key, t) {
	return `<button class="timer" data-timer="${key}" data-label="${esc(t.label)}" data-seconds="${t.seconds}"><span class="ring"><svg viewBox="0 0 44 44" width="52" height="52" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="arc" cx="22" cy="22" r="19" pathLength="1"/></svg><span class="state">${ICON.play}</span></span><span class="timer-text"><b class="left">${clock(t.seconds)}</b><small>${esc(t.label)}, ${t.range}</small></span></button>`;
}
function syncCook() {
	const r = recipe(cooking.id);
	const last = cooking.step === r.steps.length - 1;
	document.querySelectorAll("#cook .segs i").forEach((seg, n) => {
		seg.classList.toggle("on", n <= cooking.step);
	});
	$("#cook [data-go='-1']").disabled = cooking.step === 0;
	$("#cook .go-label").textContent = last
		? "Hecho"
		: r.steps[cooking.step + 1].title || "Siguiente";
	$("#cook [data-go='1']").classList.toggle("done", last);
	syncTimers();
}
function syncTimers() {
	for (const button of document.querySelectorAll("[data-timer]")) {
		const t = state.timers.get(button.dataset.timer);
		const total = Number(button.dataset.seconds);
		const left = t ? t.left : total;
		$(".left", button).textContent = left === 0 ? "Listo" : clock(left);
		$(".arc", button).style.strokeDashoffset = String(1 - left / total);
		$(".state", button).innerHTML = t?.running ? ICON.pause : ICON.play;
		button.classList.toggle("on", Boolean(t?.running));
		button.classList.toggle("over", left === 0);
	}
	// Timers started on another step stay in sight above the dock.
	const strip = $("#cook .running");
	if (!strip) return;
	const here = cooking
		? new Set(recipe(cooking.id).steps[cooking.step].timers.map((t) => `${cooking.id}/${t.id}`))
		: new Set();
	strip.innerHTML = [...state.timers]
		.filter(([key, t]) => !here.has(key) && (t.running || t.left === 0))
		.map(
			([, t]) =>
				`<span class="${t.left === 0 ? "over" : ""}">${ICON.clock}${esc(t.label)} <b>${t.left === 0 ? "listo" : clock(t.left)}</b></span>`,
		)
		.join("");
}
setInterval(() => {
	let changed = false;
	for (const t of state.timers.values()) {
		if (!t.running) continue;
		// From the clock, not by counting ticks: a locked phone or a hidden tab stops the interval.
		t.left = Math.max(0, Math.round((t.ends - Date.now()) / 1000));
		if (t.left === 0) t.running = false;
		changed = true;
	}
	if (changed) syncTimers();
}, 1000);

// ── Swapping a meal with the same meal of another day, in a bottom sheet. ──
/** Why `meal` cannot be eaten on day `to`, or "" when it can. */
// The owner's rule: a swap is just a swap, the two days trade that meal. No batch checks.
function openSwap(d, m) {
	const meal = state.days[d].meals[m];
	const options = state.days
		.map((day, index) => ({ day, index, other: day.meals.find((x) => x.meal === meal.meal) }))
		.filter(({ index, other }) => index !== d && index >= todayIndex && other);
	$("#sheet").innerHTML =
		`<div class="grab" aria-hidden="true"></div><h2>Cambiar ${esc(meal.meal.toLowerCase())} del ${esc(state.days[d].name.toLowerCase())}</h2><p class="sheet-sub">Ahora: ${esc(meal.title)}. Elige con qué día la intercambias.</p>
<div class="rows">${options
			.map(({ day, index, other }) => {
				return `<button class="row-main option" data-do-swap="${d}:${m}:${index}">${photo(other.recipe)}<span class="row-text"><small>${esc(day.name)} ${day.number}</small><b>${esc(other.title)}</b></span></button>`;
			})
			.join("")}</div>
<button class="btn quiet wide" data-close="sheet">Cancelar</button>`;
	show("sheet");
}
function doSwap(d, m, to) {
	const a = state.days[d].meals;
	const b = state.days[to].meals;
	const n = b.findIndex((x) => x.meal === a[m].meal);
	// The slot's own facts (which meal, tupper on office days) stay with the day.
	const keep = (slot, dish) => ({ ...dish, id: slot.id, meal: slot.meal, tupper: slot.tupper });
	[a[m], b[n]] = [keep(a[m], b[n]), keep(b[n], a[m])];
	state.moved.add(d).add(to);
	hide("sheet");
	render();
	toast("Comidas intercambiadas");
}
/** The end of a recipe: the dish on its plate, a chef's hat and a send-off. */
function celebrate(id) {
	const r = recipe(id);
	$("#done").innerHTML =
		`<div class="party" aria-hidden="true">${Array.from({ length: 14 }, (_, k) => `<i style="--a:${k * 25.7}deg;--d:${(k % 5) * 40}ms"></i>`).join("")}</div>
<div class="plate"><span class="hat">${ICON.hat}</span>${photo(id)}<svg class="vessel" viewBox="30 4 36 20" width="90" height="50" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">${STEAM}</svg></div>
<h1>¡A disfrutar, chef!</h1><p>${esc(r.title)}, ${plural(servingsOf(id), "ración lista", "raciones listas")}.</p>
<div class="dock"><button class="btn primary" data-close="done">Buen provecho</button></div>`;
	show("done");
}
function toast(text) {
	const el = $("#toast");
	el.textContent = text;
	el.classList.add("on");
	clearTimeout(toast.timer);
	toast.timer = setTimeout(() => el.classList.remove("on"), 2200);
}

// ── Layers and input ──
function show(id) {
	$(`#${id}`).classList.add("open");
	if (id === "sheet") $("#scrim").classList.add("open");
}
function hide(id) {
	$(`#${id}`).classList.remove("open");
	if (id === "sheet") $("#scrim").classList.remove("open");
	if (id === "cook") cooking = null;
}
document.addEventListener("click", (event) => {
	const el = event.target.closest("button");
	if (!el) return;
	const d = el.dataset;
	if (d.tab) {
		state.tab = d.tab;
		render();
		$("#screen").scrollTop = 0;
	} else if (d.serv)
		setServings(
			$("#recipe").dataset.recipe,
			servingsOf($("#recipe").dataset.recipe) + Number(d.serv),
		);
	else if ("hide" in d) {
		state.hideTicked = !state.hideTicked;
		el.setAttribute("aria-checked", String(state.hideTicked));
		$(".aisles").classList.toggle("hide-ticked", state.hideTicked);
	} else if ("finish" in d) finishShopping();
	else if (d.less || d.more) {
		const index = Number(d.less ?? d.more);
		const p = state.pantry[index];
		const step = STEP[p.unit] ?? 0;
		p.value += d.more ? step : -step;
		// Counting down to nothing, or a product kept without an amount: it is gone.
		if (p.value <= 0) state.pantry.splice(index, 1);
		const top = $("#screen").scrollTop;
		render();
		$("#screen").scrollTop = top;
	} else if (d.cook) openCook(d.cook, Number(d.step ?? 0));
	else if (d.open) openRecipe(d.open);
	else if (d.close) hide(d.close);
	else if (d.swap) openSwap(...d.swap.split(":").map(Number));
	else if (d.doSwap) doSwap(...d.doSwap.split(":").map(Number));
	else if (d.tick) {
		const on = !state.ticked.delete(d.tick);
		if (on) state.ticked.add(d.tick);
		// In place: a re-render swaps the nodes, so the tick and the bar would not animate.
		el.classList.toggle("on", on);
		el.setAttribute("aria-pressed", String(on));
		const left = el.parentElement.querySelectorAll(".pick:not(.on)").length;
		$("h2 span", el.closest(".aisle")).textContent = left || "Hecho";
		const all = document.querySelectorAll(".pick").length;
		const done = document.querySelectorAll(".pick.on").length;
		$(".progress i").style.transform = `scaleX(${done / all})`;
		$(".progress").setAttribute("aria-label", `${done} de ${all} en el carro`);
		$(".count b").textContent = done;
		$(".finish").hidden = done === 0;
		$(".finish span").textContent = finishLabel(done);
	} else if (d.go) {
		const pages = $("#cook .pages");
		const target = cooking.step + Number(d.go);
		if (target >= recipe(cooking.id).steps.length) {
			celebrate(cooking.id);
			hide("cook");
			hide("recipe");
		} else if (target >= 0) {
			cooking.step = cooking.target = target;
			syncCook();
			pages.scrollTo({
				left: target * pages.clientWidth,
				behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
			});
		}
	} else if (d.timer) {
		const t = state.timers.get(d.timer) ?? {
			label: d.label,
			left: Number(d.seconds),
			running: false,
		};
		if (t.left === 0) t.left = Number(d.seconds);
		else t.running = !t.running;
		t.ends = Date.now() + t.left * 1000;
		state.timers.set(d.timer, t);
		syncTimers();
	} else if (el.classList.contains("use"))
		el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
});
$("#scrim").addEventListener("click", () => hide("sheet"));
document.addEventListener("submit", (event) => {
	event.preventDefault();
	const form = new FormData(event.target);
	const name = form.get("name").trim();
	if (!name) return;
	const value = Number(form.get("value")) || 0;
	stock({ name, value, unit: value ? form.get("unit") : "", section: "Añadido a mano" });
	render();
	toast(`${name}, en la despensa`);
});
// "Cristal" needs colour behind its glass: tonight's dish, far out of focus.
const tonight = state.days[todayIndex].meals.find((meal) => meal.kind === "cook");
const ambient = tonight && recipe(tonight.recipe).photo;
if (ambient) $(".phone").style.setProperty("--ambient", `url("${ambient.file}")`);
render();
