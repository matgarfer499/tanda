import {
	clock,
	type Direction,
	dayName,
	dayNumber,
	dayShort,
	days,
	duration,
	esc,
	icons,
	kcal,
	shopping,
	shortName,
	step,
	targets,
	today,
	weekRange,
} from "./lib.ts";

const css = `
:root{--bg:#000000;--panel:#161616;--ink:#F2F2F2;--ink2:#A6A6A6;--line:#2A2A2A;--yolk:#FFC633}
body{background:var(--bg);color:var(--ink);font:19px/1.3 -apple-system,system-ui,"SF Pro Display","Helvetica Neue",sans-serif}
.screen{padding:59px 20px 0;min-height:852px;display:flex;flex-direction:column}
.kicker{font-size:17px;color:var(--ink2);margin-top:14px}
h1{font-size:38px;line-height:1.06;font-weight:800;letter-spacing:-.03em;margin:6px 0 10px}
.lead{font-size:19px;color:var(--ink2);margin-bottom:18px}
.button{display:flex;align-items:center;justify-content:center;gap:10px;min-height:68px;border:0;border-radius:16px;background:var(--yolk);color:#000;font-family:inherit;font-weight:700;font-size:21px;line-height:1;width:100%;margin-bottom:26px}
.big-row{padding:14px 0;border-top:1px solid var(--line)}
.big-row .when{font-size:15px;color:var(--ink2)}
.big-row .what{font-size:23px;line-height:1.18;font-weight:700;letter-spacing:-.015em;margin:2px 0}
.big-row .how{font-size:16px;color:var(--ink2)}
.sum{margin-top:6px;padding:14px 0;border-top:1px solid var(--line);font-size:16px;color:var(--ink2);font-variant-numeric:tabular-nums}
.sum b{color:var(--ink);font-weight:700}
.tabs{margin:auto -20px 0;padding:0 8px 34px;display:grid;grid-template-columns:repeat(3,1fr);background:var(--bg);border-top:1px solid var(--line);position:sticky;bottom:0}
.tabs a{min-height:60px;display:grid;place-items:center;font-size:19px;font-weight:700;color:var(--ink2);text-decoration:none}
.tabs a[aria-current]{color:var(--ink);text-decoration:underline 3px;text-underline-offset:8px}
/* Week: one line per day, read from across the kitchen. */
.wk{display:grid;grid-template-columns:96px 1fr;gap:0 12px;align-items:center;padding:11px 12px;margin:0 -12px;border-radius:14px;min-height:78px}
.wk + .wk{margin-top:2px}
.wk .d{white-space:nowrap;font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1}
.wk .d small{display:block;font-size:14px;font-weight:500;color:var(--ink2);letter-spacing:0;margin-top:5px}
.wk .m{font-size:17px;line-height:1.3;color:var(--ink2)}
.wk .m b{color:var(--ink);font-weight:600}
.wk .m .cookline b{color:var(--yolk)}
.wk.now{background:var(--ink);color:#000}
.wk.now .d small,.wk.now .m{color:#3A3A3A}
.wk.now .m b{color:#000}
.wk.now .m .cookline b{color:#000;text-decoration:underline;text-decoration-thickness:3px;text-decoration-color:#B88600;text-underline-offset:3px}
/* Shopping: one aisle at a time, rows a thumb cannot miss. */
.aisle{display:flex;justify-content:space-between;align-items:baseline;margin:14px 0 10px}
.aisle h1{margin:0;font-size:36px}
.aisle span{font-size:19px;color:var(--ink2);font-variant-numeric:tabular-nums}
.pick{display:flex;align-items:center;gap:16px;min-height:66px;border-top:1px solid var(--line)}
.pick .sq{flex:none;width:34px;height:34px;border:2px solid #6E6E6E;border-radius:9px;display:grid;place-items:center;color:#000}
.pick .sq svg{stroke-width:3}
.pick .n{flex:1;font-size:22px;font-weight:600;letter-spacing:-.01em}
.pick .q{font-size:20px;color:var(--ink2);font-variant-numeric:tabular-nums;white-space:nowrap}
.pick.checked .sq{background:var(--ink2);border-color:var(--ink2)}
.pick.checked .n{color:#7C7C7C;text-decoration:line-through}
.pick.checked .q{color:#7C7C7C}
.aisles{margin-top:auto;padding:14px 0 14px;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.aisles button{min-height:64px;border:0;border-radius:14px;background:var(--panel);color:var(--ink);font-family:inherit;font-weight:600;font-size:17px;line-height:1.2;text-align:left;padding:0 16px}
.aisles small{display:block;font-size:14px;font-weight:400;color:var(--ink2)}
.aisles :disabled{color:#6E6E6E}
/* Cook mode: the step is the poster, the countdown is the only colour. */
.cook-top{display:flex;justify-content:space-between;align-items:center;min-height:44px;font-size:17px;color:var(--ink2);font-variant-numeric:tabular-nums}
.cook-top h1,.wk-title{font-size:17px;line-height:1.3;font-weight:400;letter-spacing:0;color:var(--ink2);margin:0}
.wk-title{margin:8px 0 6px}
.cook-top button{min-width:44px;text-align:left;border:0;background:none;color:var(--ink2);font:inherit;font-family:inherit;min-height:44px;padding:0}
.step-text{font-size:26px;line-height:1.16;font-weight:700;letter-spacing:-.02em;margin:8px 0 16px}
.uses{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin-bottom:12px;font-size:19px}
.uses b{font-weight:800;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.uses span{color:var(--ink2)}
.cue{font-size:16px;color:var(--ink2);margin-bottom:12px}
.cue b{color:var(--ink)}
.clockface{display:flex;align-items:center;gap:14px;background:var(--panel);border-radius:18px;padding:10px 16px;margin-bottom:8px;border:0;width:100%;font-family:inherit;text-align:left;color:var(--ink)}
.clockface .t{font-size:50px;line-height:1;font-weight:800;letter-spacing:-.03em;color:var(--yolk);font-variant-numeric:tabular-nums}
.clockface .l{flex:1;font-size:17px;line-height:1.25;color:var(--ink2)}
.clockface .l b{display:block;color:var(--ink);font-size:20px}
.clockface .go{width:52px;height:52px;border-radius:50%;background:var(--yolk);color:#000;display:grid;place-items:center}
.clockface.small{padding:8px 16px}
.clockface.small .t{font-size:30px;color:var(--ink)}
.clockface.small .go{width:40px;height:40px;background:#333;color:var(--ink)}
.pager{margin-top:auto;position:sticky;bottom:0;background:var(--bg);display:grid;grid-template-columns:1fr 2fr;gap:10px;padding:10px 0 40px}
.pager button{min-height:68px;border:0;border-radius:18px;font-family:inherit;font-weight:700;font-size:22px;line-height:1;background:var(--panel);color:var(--ink)}
.pager .next{background:var(--ink);color:#000}
.pager :disabled{color:#5A5A5A}
`;

const tabs = (current: string) => `
<nav class="tabs" aria-label="Secciones">${["Hoy", "Semana", "Compra"].map((label) => `<a href="#"${label === current ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;

function todayScreen() {
	const cooking = today.meals.find((meal) => meal.kind === "cook");
	const rest = today.meals.filter((meal) => meal !== cooking);
	return `<main class="screen">
<p class="kicker">${dayName(today.date)} ${dayNumber(today.date)}${today.office ? ", oficina" : ""}</p>
<h1>Esta noche cocinas ${shortName(cooking?.title ?? "")}.</h1>
<p class="lead">${esc(cooking?.detail ?? "")}.</p>
<button class="button">${icons.play}Empezar a cocinar</button>
${rest
	.map(
		(meal) =>
			`<div class="big-row"><div class="when">${meal.meal}${meal.tupper ? ", en tupper" : ""}</div><div class="what">${esc(meal.title)}</div><div class="how">${esc(meal.detail)}</div></div>`,
	)
	.join("")}
<p class="sum">El día suma <b>${kcal(today.totals.kcal)}&nbsp;kcal</b> de ${kcal(targets.kcal)} y <b>${today.totals.protein_g}&nbsp;g</b> de proteína de ${targets.protein_g}.</p>
${tabs("Hoy")}
</main>`;
}

function weekScreen() {
	return `<main class="screen">
<h1 class="wk-title">Semana ${weekRange.toLowerCase()}</h1>
${days
	.map((day) => {
		const lines = day.meals
			.filter((meal) => meal.meal !== "Desayuno")
			.map((meal) => {
				const short =
					meal.kind === "out" ? "Fuera" : esc(meal.title.split(" con ")[0] ?? meal.title);
				return meal.kind === "cook"
					? `<div class="cookline"><b>Cocinas ${short.toLowerCase()}</b></div>`
					: `<div>${meal.meal}: <b>${short}</b>${meal.tupper ? ", tupper" : ""}</div>`;
			})
			.join("");
		return `<div class="wk${day.isToday ? " now" : ""}"><div class="d">${dayShort(day.date)} ${dayNumber(day.date)}<small>${day.isToday ? "Hoy" : day.office ? "Oficina" : "En casa"}</small></div><div class="m">${lines}</div></div>`;
	})
	.join("")}
${tabs("Semana")}
</main>`;
}

function shoppingScreen() {
	const [aisle, next] = shopping.sections;
	if (!aisle) return "";
	return `<main class="screen">
<div class="aisle"><h1>${esc(aisle.section)}</h1><span>${aisle.done} de ${aisle.items.length}</span></div>
${aisle.items
	.map(
		(item) =>
			`<label class="pick${item.checked ? " checked" : ""}"><span class="sq">${item.checked ? icons.check : ""}</span><span class="n">${esc(item.line)}</span><span class="q">${item.amount}</span></label>`,
	)
	.join("")}
<div class="aisles"><button disabled>Anterior</button><button>Siguiente pasillo<small>${esc(next?.section ?? "")}, ${next?.items.length ?? 0}</small></button></div>
${tabs("Compra")}
</main>`;
}

function cookScreen() {
	const [main, ...others] = step.timers;
	return `<main class="screen">
<div class="cook-top"><button>Salir</button><h1>${esc(step.title)}, ${step.n} de ${step.total}</h1></div>
<p class="step-text">${esc(step.text)}</p>
<div class="uses">${step.uses.map((use) => `<b>${use.amount || "al gusto"}</b><span>${esc(use.food)}${use.split ? ", la mitad" : ""}</span>`).join("")}</div>
<p class="cue"><b>${step.heat}.</b> ${esc(step.cue)}</p>
${main ? `<button class="clockface"><span class="t">${clock(main.seconds)}</span><span class="l"><b>${esc(main.label)}</b>${main.max_seconds ? `hasta ${duration(main.max_seconds)}` : ""}</span><span class="go">${icons.play}</span></button>` : ""}
${others.map((timer) => `<button class="clockface small"><span class="t">${clock(timer.seconds)}</span><span class="l"><b>${esc(timer.label)}</b></span><span class="go">${icons.play}</span></button>`).join("")}
<div class="pager"><button disabled>Atrás</button><button class="next">Siguiente</button></div>
</main>`;
}

export const c: Direction = {
	id: "c",
	slug: "encimera",
	name: "Encimera de noche",
	idea: "El móvil apoyado en la encimera se lee de reojo, como el reloj del horno: negro real, letra de cartel y un solo color, amarillo yema, para el temporizador y para cocinar.",
	scheme: "dark",
	css,
	screens: { today: todayScreen, cook: cookScreen, shopping: shoppingScreen, week: weekScreen },
};
