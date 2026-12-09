import {
	batches,
	batchOf,
	cook,
	type Direction,
	dayName,
	dayNumber,
	dayShort,
	days,
	duration,
	esc,
	icons,
	kcal,
	type MealView,
	shopping,
	step,
	targets,
	today,
	weekRange,
} from "./lib.ts";

/** One pale tint per batch, with a darker ink of the same hue for its label. */
const TINTS = [
	["#F6E7A6", "#5C4A00"],
	["#BFE3DA", "#0E4A40"],
	["#F9CFC6", "#6E2417"],
] as const;
const tint = (recipe: string | null) => TINTS[batchOf(recipe) % TINTS.length] ?? null;
const tinted = (recipe: string | null) => {
	const pair = batchOf(recipe) >= 0 ? tint(recipe) : null;
	return pair ? ` style="--tint:${pair[0]};--tint-ink:${pair[1]}"` : "";
};

const css = `
:root{--paper:#F6F8FA;--sheet:#FFFFFF;--ink:#15181C;--ink2:#565D66;--line:#DDE2E8;--pen:#1F43A8;--serif:"Literata",Georgia,serif}
body{background:var(--paper);color:var(--ink);font:15px/1.35 -apple-system,system-ui,"SF Pro Text","Helvetica Neue",sans-serif}
.screen{padding:59px 20px 0;min-height:852px;display:flex;flex-direction:column}
h1{font-family:var(--serif);font-size:30px;line-height:1.1;font-weight:600;letter-spacing:-.01em;margin:10px 0 2px}
.lead{color:var(--ink2);margin-bottom:18px}
h2{font-size:13px;font-weight:600;margin:0 0 8px}
/* The strip: the week as tuppers, one column per day, lunch over dinner. */
.strip{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:8px}
.strip .day{font-size:12px;text-align:center;color:var(--ink2);padding-bottom:2px}
.strip .day b{display:block;font-size:15px;font-weight:600;color:var(--ink)}
.strip .day.now b{color:#fff;background:var(--pen);border-radius:6px}
.tub{display:grid;place-items:center;padding-top:5px;font-size:13px;font-weight:600;color:var(--tint-ink,var(--ink2));height:40px;border-radius:5px 5px 9px 9px;background:var(--tint,transparent);border:1.5px solid var(--tint,var(--line));position:relative}
.tub::before{content:"";position:absolute;left:-1.5px;right:-1.5px;top:-1.5px;height:7px;border-radius:5px 5px 0 0;background:var(--tint-ink,var(--line));opacity:.28}
.tub.cook{border-color:var(--pen);box-shadow:inset 0 0 0 1.5px var(--pen)}
.tub.out{border-style:dashed;background:none;padding-top:0;font-size:11px;font-weight:400}
.tub.out::before{display:none}
.strip-key{font-size:12px;line-height:1.5;color:var(--ink2);margin-bottom:18px}
.strip-key b{color:var(--pen)}
.strip-key i{display:inline-block;width:10px;height:10px;border-radius:2px 2px 4px 4px;background:var(--tint);margin:0 4px 0 10px;vertical-align:-1px}
.strip-key i:first-child{margin-left:0}
.label{background:var(--tint,var(--sheet));border:1px solid var(--tint,var(--line));border-radius:6px 6px 12px 12px;padding:12px 14px 13px;margin-bottom:8px;color:var(--ink)}
.label.cook{border:2px solid var(--pen)}
.label .meal{font-size:12px;font-weight:600;color:var(--tint-ink,var(--ink2))}
.label .title{font-family:var(--serif);font-size:20px;line-height:1.2;font-weight:600;margin:1px 0 3px}
.label .detail{font-size:14px;color:var(--tint-ink,var(--ink2))}
.button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;margin-top:11px;border:0;border-radius:8px;background:var(--pen);color:#fff;font-family:inherit;font-weight:600;font-size:16px;line-height:1;width:100%}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
td,th{padding:7px 0;border-bottom:1px solid var(--line);text-align:right;font-weight:400;font-size:14px}
th{font-size:12px;color:var(--ink2);border-bottom-color:var(--ink)}
td:first-child,th:first-child{text-align:left}
tr.now td{font-weight:600}
.tabs{margin:auto -20px 0;padding:0 20px 34px;display:grid;grid-template-columns:repeat(3,1fr);background:var(--paper);border-top:1px solid var(--line);position:sticky;bottom:0}
.tabs a{min-height:48px;display:grid;place-items:center;font-size:15px;color:var(--ink2);text-decoration:none;border-top:2px solid transparent;margin-top:-1px}
.tabs a[aria-current]{color:var(--pen);font-weight:600;border-top-color:var(--pen)}
.batch{display:grid;grid-template-columns:14px 1fr;gap:2px 10px;padding:9px 0;border-bottom:1px solid var(--line)}
.batch i{width:14px;height:14px;border-radius:3px 3px 5px 5px;background:var(--tint);margin-top:4px}
.batch .title{font-family:var(--serif);font-size:17px;font-weight:600;line-height:1.25}
.batch .detail{grid-column:2;font-size:13px;color:var(--ink2)}
.section{margin-bottom:14px}
.item{display:flex;align-items:center;gap:12px;min-height:44px;border-bottom:1px solid var(--line)}
.box{flex:none;width:22px;height:22px;border:1.5px solid var(--ink2);border-radius:4px;display:grid;place-items:center;color:var(--pen)}
.box svg{width:18px;height:18px;stroke-width:2.6}
.item .name{flex:1;font-size:16px}
.item .for{display:block;font-size:12px;color:var(--ink2)}
.item .qty{font-size:15px;font-variant-numeric:tabular-nums;white-space:nowrap}
.item.checked .box{border-color:var(--pen)}
.item.checked .name>span:first-child{text-decoration:line-through;text-decoration-color:var(--pen);text-decoration-thickness:1.5px;color:var(--ink2)}
.item.checked .qty{color:var(--ink2)}
.dot{display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--tint,var(--line));margin-right:4px}
/* Cook mode drops the serif: one big sans paragraph and what it needs. */
.cookmode{flex:1;display:flex;flex-direction:column;background:var(--sheet);margin:-59px -20px 0;padding:59px 20px 0}
.cook-top{display:flex;align-items:center;gap:10px;min-height:44px;font-size:14px;color:var(--ink2)}
.cook-top button{border:0;background:none;color:var(--pen);width:44px;height:44px;margin-left:-10px;display:grid;place-items:center}
.cook-top h1{font-size:16px;line-height:1.25;letter-spacing:0;color:var(--ink);margin:0;flex:1}
.step-title{font-size:16px;font-weight:600;color:var(--pen);margin:10px 0 6px}
.step-text{font-size:23px;line-height:1.3;font-weight:600;letter-spacing:-.01em;margin-bottom:14px}
.uses{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:14px}
.uses div{background:var(--paper);border-radius:6px;padding:7px 10px;font-size:16px;line-height:1.25}
.uses b{display:block;font-size:21px;font-variant-numeric:tabular-nums}
.uses small{color:var(--ink2);font-size:12px}
.cue{font-size:17px;color:var(--ink2);margin-bottom:12px}
.cue b{color:var(--ink)}
.timers{display:flex;gap:8px}
.timer{flex:1;min-height:48px;border:1.5px solid var(--pen);border-radius:8px;background:none;color:var(--pen);font-family:inherit;font-weight:600;font-size:15px;line-height:1.2;display:flex;align-items:center;justify-content:center;gap:6px;font-variant-numeric:tabular-nums}
.timer svg{width:16px;height:16px}
.pager{margin-top:auto;position:sticky;bottom:0;background:var(--sheet);display:grid;grid-template-columns:64px 1fr;gap:10px;padding:14px 0 42px}
.pager button{min-height:64px;border:0;border-radius:10px;font-family:inherit;font-weight:600;font-size:18px;line-height:1.2;background:var(--paper);color:var(--ink);display:grid;place-items:center}
.pager .next{background:var(--pen);color:#fff;text-align:left;padding:0 18px;justify-items:start}
.pager .next small{display:block;font-size:13px;font-weight:400;opacity:.85}
.pager :disabled{color:#A9B0B8}
`;

const tabs = (current: string) => `
<nav class="tabs" aria-label="Secciones">${["Hoy", "Semana", "Compra"].map((label) => `<a href="#"${label === current ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;

const lunchAndDinner = (meals: MealView[]) => meals.filter((meal) => meal.meal !== "Desayuno");

/** The signature: every lunch and dinner of the week as a tupper, tinted by the batch it comes from. */
function strip() {
	const cell = (index: number) =>
		days
			.map((day) => {
				const meal = lunchAndDinner(day.meals)[index];
				if (!meal) return "<div></div>";
				const kind = meal.kind === "cook" ? " cook" : meal.kind === "out" ? " out" : "";
				return `<div class="tub${kind}"${tinted(meal.recipe)} title="${esc(meal.title)}">${meal.kind === "out" ? "Fuera" : batchOf(meal.recipe) >= 0 ? esc(meal.title.charAt(0)) : ""}</div>`;
			})
			.join("");
	return `<div class="strip" role="img" aria-label="Comidas y cenas de la semana, por tanda">
${days.map((day) => `<div class="day${day.isToday ? " now" : ""}">${dayShort(day.date)}<b>${dayNumber(day.date)}</b></div>`).join("")}
${cell(0)}${cell(1)}
</div>
<p class="strip-key">${batches.map((batch) => `<i${tinted(batch.id)}></i>${esc(batch.short.charAt(0).toUpperCase() + batch.short.slice(1))}`).join("")}<br>Arriba la comida, abajo la cena. <b>Borde azul</b>: ese día se cocina.</p>`;
}

function todayScreen() {
	return `<main class="screen">
<h1>${dayName(today.date)} ${dayNumber(today.date)}</h1>
<p class="lead">${today.office ? "Oficina. " : ""}${esc(today.notes[0] ?? "")}</p>
${strip()}
${today.meals
	.map(
		(
			meal,
		) => `<article class="label${meal.kind === "cook" ? " cook" : ""}"${meal.kind === "batch" ? tinted(meal.recipe) : ""}>
<div class="meal">${meal.meal}${meal.tupper ? ", en tupper" : ""}</div>
<div class="title">${esc(meal.title)}</div>
<div class="detail">${esc(meal.detail)}</div>
${meal.kind === "cook" ? `<button class="button">Empezar a cocinar</button>` : ""}
</article>`,
	)
	.join("")}
${tabs("Hoy")}
</main>`;
}

function weekScreen() {
	return `<main class="screen">
<h1>Semana</h1>
<p class="lead">${weekRange}. ${batches.length} tandas cubren ${batches.reduce((sum, batch) => sum + batch.uses.length, 0)} de las ${days.length * 2} comidas y cenas.</p>
${strip()}
<h2>Tandas</h2>
<div class="section">${batches
		.map(
			(
				batch,
			) => `<div class="batch"${tinted(batch.id)}><i></i><div class="title">${esc(batch.title)}</div>
<div class="detail">${batch.yields} raciones${batch.cooked ? `, cocinadas el ${dayName(batch.cooked).toLowerCase()} ${dayNumber(batch.cooked)}` : ""}: ${batch.uses.map((use) => `${dayShort(use.date).toLowerCase()} ${use.meal.meal.toLowerCase()}`).join(", ")}.</div></div>`,
		)
		.join("")}</div>
<h2>Cada día contra el objetivo (${kcal(targets.kcal)}&nbsp;kcal, ${targets.protein_g}&nbsp;g de proteína)</h2>
<table>
<tr><th>Día</th><th>kcal</th><th>Proteína</th></tr>
${days.map((day) => `<tr${day.isToday ? ' class="now"' : ""}><td>${dayName(day.date)} ${dayNumber(day.date)}${day.office ? ", oficina" : ""}</td><td>${kcal(day.totals.kcal)}</td><td>${day.totals.protein_g}&nbsp;g</td></tr>`).join("")}
</table>
${tabs("Semana")}
</main>`;
}

function shoppingScreen() {
	return `<main class="screen">
<h1>Compra</h1>
<p class="lead">${esc(shopping.chain)}. Quedan ${shopping.total - shopping.done} de ${shopping.total}.</p>
${shopping.sections
	.map(
		(section) =>
			`<div class="section"><h2>${esc(section.section)}</h2>${section.items
				.map(
					(item) =>
						`<label class="item${item.checked ? " checked" : ""}"><span class="box">${item.checked ? icons.check : ""}</span><span class="name"><span>${esc(item.line)}</span><span class="for">${item.recipes.map((recipe, index) => `<i class="dot"${tinted(recipe)}></i>${esc(item.for[index] ?? "")}`).join(", ")}</span></span><span class="qty">${item.amount}</span></label>`,
				)
				.join("")}</div>`,
	)
	.join("")}
${tabs("Compra")}
</main>`;
}

function cookScreen() {
	const next = cook.steps[step.n];
	return `<main class="screen"><div class="cookmode">
<div class="cook-top"><button aria-label="Salir del modo cocina">${icons.close}</button><h1>${esc(cook.title)}</h1><span>Paso ${step.n} de ${step.total}</span></div>
<p class="step-title">${esc(step.title)}. ${step.heat}.</p>
<p class="step-text">${esc(step.text)}</p>
<div class="uses">${step.uses.map((use) => `<div><b>${use.amount || "Al gusto"}</b>${esc(use.food)}${use.split ? " <small>(la mitad)</small>" : ""}</div>`).join("")}</div>
<p class="cue"><b>Listo cuando</b> ${esc(step.cue.charAt(0).toLowerCase() + step.cue.slice(1))}</p>
<div class="timers">${step.timers.map((timer) => `<button class="timer">${icons.play}${esc(timer.label)}, ${duration(timer.seconds, timer.max_seconds)}</button>`).join("")}</div>
<div class="pager"><button disabled aria-label="Paso anterior">${icons.back}</button><button class="next"><span>Siguiente<small>${esc(next?.title ?? "")}</small></span></button></div>
</div></main>`;
}

export const b: Direction = {
	id: "b",
	slug: "libreta",
	name: "Libreta de tandas",
	idea: "La semana es una fila de tuppers: cada tanda tiene su color y se ve de un vistazo qué sale de dónde. Papel frío, tinta azul de bolígrafo, serif solo en los nombres de los platos.",
	scheme: "light",
	fonts: `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,600&display=swap">`,
	css,
	screens: { today: todayScreen, cook: cookScreen, shopping: shoppingScreen, week: weekScreen },
};
