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
	oven: svg(
		'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M4 8.500h16M7.5 6h.010M11 6h.01"/><rect x="7.5" y="11.5" width="9" height="6" rx="1"/>',
	),
};
const FLAME =
	"M12 2.500c.800 3.6 5.5 5.8 5.5 11.200a5.5 5.5 0 0 1-11 0c0-2.6 1.3-4 2.3-5.4.300 1.7 1.2 2.7 2.2 2.9.200-2.9-.400-5.8 1-8.700z";
let flameId = 0;
/** A flame that fills from the bottom with the heat level (0 to 5), beside five pips. */
function heat(h) {
	if (!h) return "";
	if (h.oven) return `<div class="heat">${ICON.oven}<b>${esc(h.label)}</b></div>`;
	const id = `flame${flameId++}`;
	const top = 21 - (h.level / 5) * 18.5;
	return `<div class="heat" data-level="${h.level}">
<svg class="flame" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${top}" width="24" height="24"/></clipPath></defs><path class="flame-fill" d="${FLAME}" clip-path="url(#${id})"/><path class="flame-line" d="${FLAME}" fill="none"/></svg>
<div><b>${esc(h.label)}</b><span class="pips" role="img" aria-label="Nivel ${h.level} de 5">${[1, 2, 3, 4, 5].map((n) => `<i${n <= h.level ? ' class="on"' : ""}></i>`).join("")}</span></div></div>`;
}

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
function tag(meal) {
	const [label, icon] = TAG[meal.kind];
	const text = meal.kind === "batch" && meal.tupper ? "Tupper" : label;
	return `<span class="tag ${meal.kind}">${icon}${text}</span>`;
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
	return `<div class="row"><button class="row-main" ${open}>${photo(meal.recipe)}<span class="row-text"><small>${esc(meal.meal)}</small><b>${esc(meal.title)}</b><span class="row-sub">${tag(meal)}${meal.kind === "batch" ? `<span>${esc(meal.detail.replace("De la tanda del", "del"))}</span>` : meal.kind === "out" ? "" : `<span>${recipe(meal.recipe).minutes}&nbsp;min</span>`}</span></span></button>${swappable ? `<button class="btn quiet icon" data-swap="${dayIndex}:${mealIndex}" aria-label="Cambiar ${esc(meal.meal.toLowerCase())} del ${esc(state.days[dayIndex].name.toLowerCase())}">${ICON.swap}</button>` : ""}</div>`;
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
	const all = DATA.shopping.sections.flatMap((s) => s.items);
	const done = all.filter((item) => state.ticked.has(item.id)).length;
	return `<header class="top"><p class="over">${esc(DATA.shopping.chain)}, por pasillos</p><h1>Compra</h1>
<div class="progress" role="img" aria-label="${done} de ${all.length} en el carro"><i style="transform:scaleX(${done / all.length})"></i></div><p class="count"><b>${done}</b> de ${all.length} en el carro</p></header>
${DATA.shopping.sections
	.map(
		(
			section,
		) => `<section class="aisle"><h2>${esc(section.section)}<span>${section.items.filter((i) => !state.ticked.has(i.id)).length || "Hecho"}</span></h2>
<div class="rows">${section.items.map((item) => `<button class="pick${state.ticked.has(item.id) ? " on" : ""}" data-tick="${item.id}" aria-pressed="${state.ticked.has(item.id)}"><span class="box">${ICON.check}</span><span class="pick-name">${esc(item.line)}</span><span class="pick-qty">${item.amount}</span></button>`).join("")}</div></section>`,
	)
	.join("")}`;
}
const SCREENS = { hoy, semana, compra };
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
	$("#recipe").innerHTML = `<div class="scroll">
${photo(id, "cover")}
<div class="pad"><h1>${esc(r.title)}</h1>
<p class="facts"><span>${ICON.clock}${r.minutes}&nbsp;min${r.assembled ? "" : `, ${r.active} de trabajo`}</span><span>${ICON.box}${r.yields}&nbsp;${r.yields === 1 ? "ración" : "raciones"}</span><span><b>${r.nutrition.kcal}</b>&nbsp;kcal</span><span><b>${r.nutrition.protein_g}&nbsp;g</b> proteína</span></p>
${r.why ? `<p class="why">${esc(r.why)}</p>` : ""}
<h2>Ingredientes</h2><ul class="ings">${r.ingredients.map((i) => `<li><span>${esc(i.food)}</span><b>${i.amount || "al gusto"}</b></li>`).join("")}</ul>
<h2>Pasos</h2><ol class="outline">${r.steps.map((s, n) => `<li><button data-cook="${id}" data-step="${n}">${s.heat && !s.heat.oven ? `<span class="mini" data-level="${s.heat.level}">${heat(s.heat)}</span>` : s.heat ? ICON.oven : ICON.out}<span><b>${esc(s.title || "Montar")}</b><small>${s.timers.map((t) => t.range).join(" + ") || "Sin tiempo"}</small></span>${ICON.next}</button></li>`).join("")}</ol>
${r.photo ? `<p class="credit">Foto: ${esc(r.photo.credit)}</p>` : ""}</div></div>
<div class="dock"><button class="btn quiet icon" data-close="recipe" aria-label="Volver">${ICON.back}</button><button class="btn primary" data-cook="${id}">${ICON.play}Empezar a cocinar</button></div>`;
	show("recipe");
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
<p class="over">Paso ${n + 1} de ${r.steps.length}</p><h1>${esc(s.title || r.title)}</h1>
${heat(s.heat)}
<p class="do">${esc(s.text)}</p>
<div class="timers">${s.timers.map((t) => timerButton(`${id}/${t.id}`, t)).join("")}</div>
<ul class="uses">${s.uses.map((u) => `<li><button class="use" aria-pressed="false"><span class="box">${ICON.check}</span><span>${esc(u.food)}${u.half ? "<small>la mitad</small>" : ""}</span><b>${u.amount || "al gusto"}</b></button></li>`).join("")}</ul>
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
	pages.addEventListener("scroll", () => {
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
		t.left = Math.max(0, t.left - 1);
		if (t.left === 0) t.running = false;
		changed = true;
	}
	if (changed) syncTimers();
}, 1000);

// ── Swapping a meal with the same meal of another day, in a bottom sheet. ──
const dayIndexOf = (date) => state.days.findIndex((day) => day.date === date);
/** Why `meal` cannot be eaten on day `to`, or "" when it can. */
// A swap that breaks a batch is allowed with a warning: whether to forbid it is the owner's call.
function blocked(meal, from, to) {
	if (meal.kind === "batch" && dayIndexOf(meal.cookedOn) > to)
		return `Ojo: la tanda se cocina el ${state.days[dayIndexOf(meal.cookedOn)].name.toLowerCase()}`;
	if (meal.kind === "cook" && to > from) {
		// Same day counts too: lunch comes before the dinner that would cook it.
		const early = state.days.findIndex(
			(day, d) =>
				d <= to &&
				day.meals.some((other) => other.kind === "batch" && other.recipe === meal.recipe),
		);
		if (early >= 0) return `Ojo: el ${state.days[early].name.toLowerCase()} ya comes de esta tanda`;
	}
	return "";
}
function openSwap(d, m) {
	const meal = state.days[d].meals[m];
	const options = state.days
		.map((day, index) => ({ day, index, other: day.meals.find((x) => x.meal === meal.meal) }))
		.filter(({ index, other }) => index !== d && index >= todayIndex && other);
	$("#sheet").innerHTML =
		`<div class="grab" aria-hidden="true"></div><h2>Cambiar ${esc(meal.meal.toLowerCase())} del ${esc(state.days[d].name.toLowerCase())}</h2><p class="sheet-sub">Ahora: ${esc(meal.title)}. Elige con qué día la intercambias.</p>
<div class="rows">${options
			.map(({ day, index, other }) => {
				const why = blocked(meal, d, index) || blocked(other, index, d);
				return `<button class="row-main option" data-do-swap="${d}:${m}:${index}">${photo(other.recipe)}<span class="row-text"><small>${esc(day.name)} ${day.number}</small><b>${esc(other.title)}</b>${why ? `<span class="row-sub why-not">${esc(why)}</span>` : ""}</span></button>`;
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
	} else if (d.dir) {
		document.documentElement.dataset.dir = d.dir;
		for (const b of document.querySelectorAll("[data-dir-pick] button"))
			b.setAttribute("aria-pressed", String(b === el));
	} else if (d.cook) openCook(d.cook, Number(d.step ?? 0));
	else if (d.open) openRecipe(d.open);
	else if (d.close) hide(d.close);
	else if (d.swap) openSwap(...d.swap.split(":").map(Number));
	else if (d.doSwap) doSwap(...d.doSwap.split(":").map(Number));
	else if (d.tick) {
		state.ticked.has(d.tick) ? state.ticked.delete(d.tick) : state.ticked.add(d.tick);
		render();
	} else if (d.go) {
		const pages = $("#cook .pages");
		const target = cooking.step + Number(d.go);
		if (target >= recipe(cooking.id).steps.length) {
			hide("cook");
			hide("recipe");
			toast("Receta terminada");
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
		state.timers.set(d.timer, t);
		syncTimers();
	} else if (el.classList.contains("use"))
		el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
});
$("#scrim").addEventListener("click", () => hide("sheet"));
// "Cristal" needs colour behind its glass: tonight's dish, far out of focus.
const tonight = state.days[todayIndex].meals.find((meal) => meal.kind === "cook");
const ambient = tonight && recipe(tonight.recipe).photo;
if (ambient) $(".phone").style.setProperty("--ambient", `url("${ambient.file}")`);
render();
