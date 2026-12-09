import {
	cook,
	type Direction,
	dayName,
	dayNumber,
	days,
	duration,
	esc,
	icons,
	kcal,
	shopping,
	step,
	targets,
	today,
	weekRange,
} from "./lib.ts";

const css = `
:root{--bg:#F2F2F7;--surface:#FFFFFF;--ink:#000000;--ink2:#636366;--line:#D1D1D6;--accent:#2B6A41;--accent-soft:#E3EFE6;--done:#6C6C70}
body{background:var(--bg);color:var(--ink);font:17px/1.3 -apple-system,system-ui,"SF Pro Text","Helvetica Neue",sans-serif}
.screen{padding:59px 16px 0;min-height:852px;display:flex;flex-direction:column}
h1{font-size:34px;line-height:1.15;font-weight:700;letter-spacing:-.02em;margin:12px 4px 4px}
.lead{font-size:17px;line-height:1.35;color:var(--ink2);margin:0 4px 20px}
.group{background:var(--surface);border-radius:12px;margin-bottom:24px;overflow:hidden}
.group-title{font-size:13px;color:var(--ink2);margin:0 16px 7px}
.group-head{display:flex;justify-content:space-between;align-items:baseline;margin:0 16px 7px}
.group-head b{font-size:20px;font-weight:600}
.group-head span{font-size:13px;color:var(--ink2)}
.row{display:flex;gap:12px;align-items:center;min-height:44px;padding:11px 16px;position:relative}
.row + .row::before{content:"";position:absolute;left:16px;right:0;top:0;border-top:.5px solid var(--line)}
.row .main{flex:1;min-width:0}
.row .label{font-size:13px;color:var(--ink2)}
.row .title{font-size:17px;line-height:1.25}
.row .sub{font-size:15px;line-height:1.3;color:var(--ink2);margin-top:1px}
.row .trail{font-size:15px;color:var(--ink2);font-variant-numeric:tabular-nums;white-space:nowrap}
.cooking .sub,.cooking .trail{color:var(--accent);font-weight:600}
.button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;border:0;border-radius:12px;background:var(--accent);color:#fff;font-family:inherit;font-weight:600;font-size:17px;line-height:1;width:100%}
.row.action{padding-top:4px;padding-bottom:14px}
.row.action::before{display:none}
.figures{display:grid;grid-template-columns:1fr 1fr}
.figures div{padding:12px 16px}
.figures div + div{border-left:.5px solid var(--line)}
.figures b{display:block;font-size:22px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.figures span{font-size:13px;color:var(--ink2)}
.tabs{margin:auto -16px 0;padding:6px 0 34px;display:grid;grid-template-columns:repeat(3,1fr);background:#F9F9F9;border-top:.5px solid var(--line);position:sticky;bottom:0}
.tabs a{display:flex;flex-direction:column;align-items:center;gap:2px;min-height:44px;justify-content:center;font-size:11px;font-weight:500;color:var(--ink2);text-decoration:none}
.tabs a[aria-current]{color:var(--accent)}
.check{flex:none;width:26px;height:26px;border-radius:50%;border:1.5px solid #8E8E93;display:grid;place-items:center;color:#fff}
.check svg{width:16px;height:16px;stroke-width:2.6}
.checked .check{background:var(--accent);border-color:var(--accent)}
.checked .title{color:var(--done);text-decoration:line-through}
.today-mark{color:var(--accent)}
/* Cook mode: the tab bar and titles go away, the step takes the screen. */
.cook{background:var(--surface);margin:-59px -16px 0;padding:59px 20px 0;flex:1;display:flex;flex-direction:column}
.cook-top{display:flex;align-items:center;justify-content:space-between;min-height:44px}
.cook-top button{min-width:44px;text-align:left;border:0;background:none;color:var(--accent);font-family:inherit;font-weight:400;font-size:17px;line-height:1;min-height:44px;padding:0}
.cook-top span{font-size:15px;color:var(--ink2);font-variant-numeric:tabular-nums}
.progress{display:grid;grid-auto-flow:column;gap:4px;margin:4px 0 18px}
.progress i{height:4px;border-radius:2px;background:#E5E5EA}
.progress i.on{background:var(--accent)}
.step-title{font-size:15px;line-height:1.3;font-weight:400;letter-spacing:0;color:var(--ink2);margin:0 0 6px}
.step-text{font-size:24px;line-height:1.28;font-weight:600;letter-spacing:-.01em;margin:0 0 16px}
.uses{list-style:none;margin:0 0 14px;padding:0;border-top:.5px solid var(--line)}
.uses li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:.5px solid var(--line);font-size:17px}
.uses b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.uses small{font-size:13px;color:var(--ink2);margin-left:6px}
.cue{font-size:15px;line-height:1.35;color:var(--ink2);margin:0 0 14px}
.cue b{color:var(--ink);font-weight:600}
.timers{display:flex;gap:8px;margin-bottom:14px}
.timer{flex:1;display:flex;align-items:center;gap:8px;min-height:52px;padding:0 14px;border:0;border-radius:12px;background:var(--accent-soft);color:var(--accent);font-family:inherit;text-align:left}
.timer svg{width:18px;height:18px;flex:none}
.timer b{display:block;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;font-family:ui-rounded,"SF Pro Rounded",inherit;line-height:1.1}
.timer span{font-size:15px}
.pager{margin-top:auto;position:sticky;bottom:0;background:var(--surface);display:grid;grid-template-columns:1fr 1.6fr;gap:10px;padding-bottom:42px}
.pager button{min-height:64px;border:0;border-radius:14px;font-family:inherit;font-weight:600;font-size:19px;line-height:1;background:#E5E5EA;color:var(--ink)}
.pager .next{background:var(--accent);color:#fff}
.pager :disabled{color:#AEAEB2}
`;

const tabs = (current: "today" | "week" | "shopping") => `
<nav class="tabs" aria-label="Secciones">
	${(
		[
			["today", "Hoy"],
			["week", "Semana"],
			["shopping", "Compra"],
		] as const
	)
		.map(
			([id, label]) =>
				`<a href="#"${id === current ? ' aria-current="page"' : ""}>${icons[id]}${label}</a>`,
		)
		.join("")}
</nav>`;

const trail = { cook: "Cocinar", assemble: "", batch: "", out: "Fuera" } as const;

function todayScreen() {
	const cooking = today.meals.find((meal) => meal.kind === "cook");
	return `<main class="screen">
<h1>${dayName(today.date)} ${dayNumber(today.date)}</h1>
<p class="lead">${today.office ? "Día de oficina: la comida va en tupper. " : ""}${esc(today.notes[0] ?? "")}</p>
<section class="group">
${today.meals
	.map(
		(meal) => `<div class="row${meal.kind === "cook" ? " cooking" : ""}">
	<div class="main"><div class="label">${meal.meal}${meal.tupper ? ", tupper" : ""}</div><div class="title">${esc(meal.title)}</div><div class="sub">${esc(meal.kind === "cook" ? `Cocinas hoy. ${meal.detail}` : meal.detail)}</div></div>
</div>${meal === cooking ? `<div class="row action"><button class="button">${icons.play}Empezar a cocinar</button></div>` : ""}`,
	)
	.join("")}
</section>
<p class="group-title">El día suma</p>
<section class="group figures">
	<div><b>${kcal(today.totals.kcal)}</b><span>kcal, de ${kcal(targets.kcal)}</span></div>
	<div><b>${today.totals.protein_g}&nbsp;g</b><span>proteína, de ${targets.protein_g}&nbsp;g</span></div>
</section>
${tabs("today")}
</main>`;
}

function cookScreen() {
	return `<main class="screen"><div class="cook">
<div class="cook-top"><button>Salir</button><span>Paso ${step.n} de ${step.total}</span></div>
<div class="progress" role="img" aria-label="Paso ${step.n} de ${step.total}">${cook.steps.map((_, index) => `<i${index < step.n ? ' class="on"' : ""}></i>`).join("")}</div>
<h1 class="step-title">${esc(step.title)}, ${step.heat.toLowerCase()}</h1>
<p class="step-text">${esc(step.text)}</p>
<ul class="uses">${step.uses.map((use) => `<li><span>${esc(use.food)}${use.split ? "<small>la mitad</small>" : ""}</span><b>${use.amount || "al gusto"}</b></li>`).join("")}</ul>
<p class="cue"><b>Listo cuando</b> ${esc(step.cue.charAt(0).toLowerCase() + step.cue.slice(1))}</p>
<div class="timers">${step.timers.map((timer) => `<button class="timer">${icons.play}<div><b>${duration(timer.seconds, timer.max_seconds)}</b><span>${esc(timer.label)}</span></div></button>`).join("")}</div>
<div class="pager"><button disabled>Anterior</button><button class="next">Siguiente</button></div>
</div></main>`;
}

function shoppingScreen() {
	return `<main class="screen">
<h1>Compra</h1>
<p class="lead">${shopping.done} de ${shopping.total} en el carro. ${esc(shopping.chain)}, por pasillos.</p>
${shopping.sections
	.map(
		(section) => `<p class="group-title">${esc(section.section)}</p>
<section class="group">${section.items
			.map(
				(item) =>
					`<label class="row${item.checked ? " checked" : ""}"><span class="check">${item.checked ? icons.check : ""}</span><span class="main"><span class="title">${esc(item.line)}</span></span><span class="trail">${item.amount}</span></label>`,
			)
			.join("")}</section>`,
	)
	.join("")}
${tabs("shopping")}
</main>`;
}

function weekScreen() {
	return `<main class="screen">
<h1>Semana</h1>
<p class="lead">${weekRange}. Desayuno toda la semana: yogur con fruta y nueces.</p>
${days
	.map(
		(
			day,
		) => `<div class="group-head"><b${day.isToday ? ' class="today-mark"' : ""}>${dayName(day.date)} ${dayNumber(day.date)}${day.isToday ? ", hoy" : ""}</b><span>${day.office ? "Oficina" : ""}</span></div>
<section class="group">${day.meals
			.filter((meal) => meal.meal !== "Desayuno")
			.map(
				(meal) =>
					`<div class="row${meal.kind === "cook" ? " cooking" : ""}"><div class="main"><div class="label">${meal.meal}</div><div class="title">${esc(meal.title)}</div></div><span class="trail">${meal.tupper ? "Tupper" : trail[meal.kind] || (meal.kind === "batch" ? `Tanda del ${dayNumber(meal.cookedOn ?? "")}` : "")}</span></div>`,
			)
			.join("")}</section>`,
	)
	.join("")}
${tabs("week")}
</main>`;
}

export const a: Direction = {
	id: "a",
	slug: "nativa",
	name: "Nativa y callada",
	idea: "Parece una app de Apple y desaparece: listas del sistema, un solo color (verde laurel) para lo que se cocina hoy.",
	scheme: "light",
	css,
	screens: { today: todayScreen, cook: cookScreen, shopping: shoppingScreen, week: weekScreen },
};
