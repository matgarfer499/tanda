import type { Page } from "@playwright/test";
import { day, expect, expectNoSidewaysScroll, test, week } from "./fixtures.ts";

/** Wednesday's dinner: the lentils, the slot "cooked" marks key on. */
const DINNER = week.days[2]?.meals[2]?.id ?? "";
const LENTILS = `/cocina/lentejas-con-verduras?servings=6&meal=${DINNER}`;
const SHOTS = "/tmp/claude-1000/s/180726819875/scratchpad/shots";

const stage = (page: Page) => page.getByRole("region", { name: "Utensilio y fuego" });
const next = (page: Page, label: string | RegExp) => page.getByRole("button", { name: label });
/** The dial of the first timer on the step on show. */
const dial = (page: Page) => page.getByRole("timer").first();
const sofrito = (page: Page) =>
	page.getByRole("button", { name: /(Iniciar|Pausar|Reanudar) el temporizador de Sofrito/ });

/** Seconds on a dial or a chip: "6:59" is 419. */
const seconds = (text: string) => {
	const [m = "0", s = "0"] = (/(\d+:\d\d)/.exec(text)?.[1] ?? "").split(":");
	return Number(m) * 60 + Number(s);
};
/** Waits for a dial to read about `expected` seconds: real time runs on while the test does. */
const expectAbout = (read: () => Promise<string | null>, expected: number) =>
	expect
		.poll(async () => Math.abs(seconds((await read()) ?? "") - expected), { timeout: 5000 })
		.toBeLessThanOrEqual(3);

/** Drags across the step's text with the pointer, as a finger would. */
async function swipe(page: Page, from: number, to: number, ms = 200) {
	// A drag that lands while the last page is still springing into place catches that spring
	// instead of turning a page, so wait for the step to come to rest first.
	const heading = page.getByRole("heading", { level: 1 });
	let last: number | undefined;
	await expect
		.poll(async () => {
			const x = (await heading.boundingBox())?.x;
			const still = x !== undefined && x === last;
			last = x;
			return still;
		})
		.toBe(true);
	const y = 420;
	await page.mouse.move(from, y);
	await page.mouse.down();
	const steps = 8;
	for (let i = 1; i <= steps; i++) {
		await page.mouse.move(from + ((to - from) * i) / steps, y);
		// A finger takes time: the release velocity is part of what a swipe means.
		await page.waitForTimeout(ms / steps);
	}
	await page.mouse.up();
}

// Time jumps (`fastForward`) and Motion's own clock do not agree, so what these tests check is
// behaviour: the animated paths have their own tests and screenshots below.
test.describe("cook mode", () => {
	test.use({ reducedMotion: "reduce" });

	test("step 1 shows the pot, the heat and the amounts for six servings", async ({ page }) => {
		await page.goto(LENTILS);
		await expect(page.getByText("Paso 1 de 4, 6 raciones")).toBeVisible();
		await expect(page.getByRole("heading", { level: 1, name: "Hacer el sofrito" })).toBeVisible();
		await expect(stage(page)).toContainText("Olla");
		await expect(stage(page)).toContainText("Fuego medio-bajo");
		await expect(stage(page).getByRole("img", { name: "Nivel 2 de 5" })).toBeVisible();
		await expect(page.locator("svg.vessel-svg[data-hot]")).toHaveCount(1);
		await expect(page.locator("svg.vessel-svg").first()).toHaveAttribute("data-level", "2");

		// 4 servings published, 6 cooked: oil 30 → 45 ml, onion 150 → 225 g, half of 200 g of carrot → 150 g.
		const rows = page.getByRole("list", { name: "Ingredientes de este paso" });
		await expect(rows.getByRole("checkbox", { name: /Aceite de oliva\s+45\sml/ })).toBeVisible();
		await expect(rows.getByRole("checkbox", { name: /Cebolla\s+225\sg/ })).toBeVisible();
		await expect(
			rows.getByRole("checkbox", { name: /Zanahoria\s+la mitad\s+150\sg/ }),
		).toBeVisible();
		await expect(rows.getByRole("checkbox", { name: /Ajo\s+3$/ })).toBeVisible();
		await expect(rows.getByRole("checkbox", { name: /Sal\s+al gusto/ })).toBeVisible();
		// The step's text states no amount; the cue and the tip follow.
		await expect(page.getByText("Listo cuando la cebolla está transparente")).toBeVisible();
		await expect(page.getByText("Si la cebolla se dora por los bordes")).toBeVisible();
		await expectNoSidewaysScroll(page);
	});

	test("the other half of the carrot is in step 3, and free seasoning is scaled", async ({
		page,
	}) => {
		await page.goto(`${LENTILS}&step=2`);
		await expect(
			page.getByRole("checkbox", { name: /Zanahoria\s+la mitad\s+150\sg/ }),
		).toBeVisible();
		await expect(page.getByRole("checkbox", { name: /Lentejas pardinas\s+480\sg/ })).toBeVisible();
		await page.goto(`${LENTILS}&step=1`);
		await expect(page.getByRole("checkbox", { name: /Pimentón dulce\s+3\scdta/ })).toBeVisible();
		await expect(stage(page)).toContainText("Fuera del fuego");
		await expect(stage(page).getByRole("img", { name: "Nivel 0 de 5" })).toBeVisible();
	});

	test("the dock goes forward and back, names the next step and keeps the place on reload", async ({
		page,
	}) => {
		await page.goto(LENTILS);
		await expect(next(page, "Paso anterior")).toBeDisabled();
		await expect(next(page, "Añadir el pimentón")).toBeVisible();

		await next(page, "Añadir el pimentón").click();
		await expect(page).toHaveURL(/step=1/);
		await expect(page.getByText("Paso 2 de 4, 6 raciones")).toBeVisible();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");
		await expect(next(page, "Paso anterior")).toBeEnabled();

		await page.reload();
		await expect(page).toHaveURL(/step=1/);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");

		await next(page, "Cocer las lentejas").click();
		await next(page, "Salar y terminar").click();
		await expect(page).toHaveURL(/step=3/);
		await expect(next(page, "Terminar")).toBeVisible();
		await next(page, "Paso anterior").click();
		await expect(page).toHaveURL(/step=2/);
		await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Paso 3 de 4");
		await expectNoSidewaysScroll(page);
	});

	test("the heading is the step's title, or its section, or Montar", async ({ page }) => {
		await page.goto("/cocina/pollo-al-limon?servings=4&step=2");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dorar el pollo");
		await expect(stage(page)).toContainText("Sartén");
		await expect(stage(page)).toContainText("Fuego medio-alto");
		await expect(stage(page).getByRole("img", { name: "Nivel 4 de 5" })).toBeVisible();
	});

	test("the oven and the air fryer show their temperature", async ({ page }) => {
		await page.goto("/cocina/salmon-con-patatas?servings=2&step=1");
		await expect(stage(page)).toContainText("Horno a 200 °C");
		await expect(stage(page).getByRole("img", { name: /Nivel/ })).toHaveCount(0);
		await expect(page.locator("svg.vessel-svg[data-hot]")).toHaveCount(1);

		await page.goto("/cocina/pollo-al-limon?method=freidora-de-aire&servings=4&step=2");
		await expect(stage(page)).toContainText("Freidora de aire");
		await expect(stage(page)).toContainText("Freidora a 200 °C");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Pollo y calabacín a la freidora",
		);
		await expectNoSidewaysScroll(page);
	});

	test("a recipe that is not in the week says so", async ({ page }) => {
		await page.goto("/cocina/no-existe");
		await expect(page.getByRole("heading", { name: "No encuentro esta receta" })).toBeVisible();
	});

	test("ticks follow the cook across steps and stay for the cooking", async ({ page }) => {
		await page.goto(LENTILS);
		const onion = page.getByRole("checkbox", { name: /Cebolla/ });
		await expect(onion).not.toBeChecked();
		await onion.click();
		await expect(onion).toBeChecked();
		await next(page, "Añadir el pimentón").click();
		await next(page, "Paso anterior").click();
		await expect(page.getByRole("checkbox", { name: /Cebolla/ })).toBeChecked();
		await page.getByRole("checkbox", { name: /Cebolla/ }).click();
		await expect(page.getByRole("checkbox", { name: /Cebolla/ })).not.toBeChecked();
	});

	test("the close button goes back to the recipe", async ({ page }) => {
		await page.goto(`${LENTILS}&step=2`);
		await page.getByRole("link", { name: "Salir del modo cocina" }).click();
		await expect(page).toHaveURL(new RegExp(`/receta/lentejas-con-verduras\\?.*meal=${DINNER}`));
		expect(page.url()).toContain("servings=6");
		expect(page.url()).not.toContain("step=");
	});
});

test.describe("timers", () => {
	test.use({ reducedMotion: "reduce" });

	test("a timer is its end time: right after time passes, in the next step and after a reload", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			(window as unknown as { buzzes: unknown[] }).buzzes = [];
			navigator.vibrate = (pattern) => {
				(window as unknown as { buzzes: unknown[] }).buzzes.push(pattern);
				return true;
			};
		});
		await page.goto(LENTILS);
		await expect(dial(page)).toHaveText("8:00");
		await expect(page.getByText("Sofrito, 8–10 min")).toBeVisible();
		await sofrito(page).click();
		await expect(sofrito(page)).toHaveAccessibleName(/Pausar/);

		// The screen "slept" for a minute: nothing counted, the clock says what is left.
		await page.clock.fastForward(60_000);
		await expectAbout(() => dial(page).textContent(), 420);

		// Another step: the timer keeps running, in a strip that is always in sight.
		await next(page, "Añadir el pimentón").click();
		const chip = page.getByRole("button", { name: /^Sofrito: \d:\d\d\. Ir a su paso$/ });
		await expect(chip).toBeVisible();
		await expectAbout(async () => (await chip.getAttribute("aria-label")) ?? "", 420);
		await page.clock.fastForward(60_000);
		await expectAbout(async () => (await chip.getAttribute("aria-label")) ?? "", 360);

		// A reload keeps it too: it was stored as the moment it ends.
		await page.reload();
		await expect(chip).toBeVisible();
		await expectAbout(async () => (await chip.getAttribute("aria-label")) ?? "", 360);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");

		// Tapping the chip goes to its step.
		await page.getByRole("button", { name: /^Sofrito: .*Ir a su paso$/ }).click();
		await expect(page).toHaveURL(/step=0/);
		await expectAbout(() => dial(page).textContent(), 360);

		// It runs out: "listo", a buzz, and it stays done until dismissed.
		await page.clock.fastForward(8 * 60_000);
		await expect(dial(page)).toHaveText("Listo");
		await expect(sofrito(page)).toHaveCount(0);
		await expect(page.getByRole("button", { name: /Quitar el aviso de Sofrito/ })).toBeVisible();
		await expect(page.locator("p[role=status]")).toHaveText("Temporizador de Sofrito: listo.");
		expect(
			await page.evaluate(() => (window as unknown as { buzzes: unknown[] }).buzzes.length),
		).toBe(1);
		await next(page, "Añadir el pimentón").click();
		await expect(page.getByRole("button", { name: "Sofrito: listo. Ir a su paso" })).toBeVisible();

		// A reload does not ring it again, and a tap on the done timer dismisses it.
		await page.reload();
		await expect(page.getByRole("button", { name: "Sofrito: listo. Ir a su paso" })).toBeVisible();
		expect(
			await page.evaluate(() => (window as unknown as { buzzes: unknown[] }).buzzes.length),
		).toBe(0);
		await page.getByRole("button", { name: "Sofrito: listo. Ir a su paso" }).click();
		await page.getByRole("button", { name: /Quitar el aviso de Sofrito/ }).click();
		await expect(dial(page)).toHaveText("8:00");
		await expect(page.getByRole("button", { name: /Ir a su paso/ })).toHaveCount(0);
	});

	test("pause keeps what is left, resume goes on from it", async ({ page }) => {
		await page.goto(LENTILS);
		await sofrito(page).click();
		await page.clock.fastForward(90_000);
		await expectAbout(() => dial(page).textContent(), 390);
		await sofrito(page).click();
		await expect(sofrito(page)).toHaveAccessibleName(/Reanudar/);
		// Paused for ten minutes: the same time, also after a reload.
		const paused = (await dial(page).textContent()) ?? "";
		await page.clock.fastForward(10 * 60_000);
		await expect(dial(page)).toHaveText(paused);
		await page.reload();
		await expect(dial(page)).toHaveText(paused);
		await sofrito(page).click();
		await page.clock.fastForward(30_000);
		await expectAbout(() => dial(page).textContent(), seconds(paused) - 30);
	});

	test("the system timer is a link to the owner's Shortcut, in minutes rounded up", async ({
		page,
	}) => {
		await page.goto(LENTILS);
		const links = page.getByRole("link", { name: "Temporizador del sistema" });
		await expect(links.first()).toHaveAttribute(
			"href",
			"shortcuts://run-shortcut?name=Temporizador%20Tanda&input=text&text=8",
		);
		await expect(links.nth(1)).toHaveAttribute("href", /text=1$/);
		// Started and 90 s gone: 6.5 minutes left, so 7.
		await sofrito(page).click();
		await page.clock.fastForward(90_000);
		await expect(links.first()).toHaveAttribute("href", /text=7$/);
	});

	test("timers of another recipe do not show here", async ({ page }) => {
		await page.goto(LENTILS);
		await sofrito(page).click();
		await page.goto("/cocina/salmon-con-patatas?servings=2");
		await expect(page.getByRole("button", { name: /Ir a su paso/ })).toHaveCount(0);
	});
});

test.describe("wake lock", () => {
	test("is requested while cook mode is open and released on leaving", async ({ page }) => {
		await page.addInitScript(() => {
			const log: string[] = [];
			const sentinels: { released: boolean }[] = [];
			(window as unknown as { lockLog: string[] }).lockLog = log;
			// What a browser does: a hidden page loses its lock.
			document.addEventListener("visibilitychange", () => {
				if (document.visibilityState === "hidden") for (const s of sentinels) s.released = true;
			});
			Object.defineProperty(navigator, "wakeLock", {
				configurable: true,
				value: {
					request: async (type: string) => {
						log.push(`request ${type}`);
						const lock = {
							released: false,
							release: async () => {
								lock.released = true;
								log.push("release");
							},
						};
						sentinels.push(lock);
						return lock;
					},
				},
			});
		});
		await page.goto(LENTILS);
		const log = () => page.evaluate(() => (window as unknown as { lockLog: string[] }).lockLog);
		await expect.poll(log).toEqual(["request screen"]);
		// Hidden and back: the browser dropped the lock, so it is asked for again.
		await page.evaluate(() => {
			const show = (state: string) => {
				Object.defineProperty(document, "visibilityState", {
					configurable: true,
					get: () => state,
				});
				document.dispatchEvent(new Event("visibilitychange"));
			};
			show("hidden");
			show("visible");
		});
		await expect.poll(log).toEqual(["request screen", "request screen"]);
		await page.getByRole("link", { name: "Salir del modo cocina" }).click();
		await expect.poll(log).toContain("release");
	});

	test("a phone without Wake Lock cooks all the same", async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, "wakeLock", { configurable: true, value: undefined });
		});
		await page.goto(LENTILS);
		await expect(page.getByRole("heading", { level: 1, name: "Hacer el sofrito" })).toBeVisible();
	});
});

test.describe("the send-off", () => {
	test.use({ reducedMotion: "reduce" });

	test("marks the dish cooked, takes a rating and reminds what to keep", async ({
		page,
		server,
	}) => {
		await page.goto(`${LENTILS}&step=3`);
		await next(page, "Terminar").click();
		await expect(page).toHaveURL(/step=4/);
		await expect(page.getByRole("heading", { level: 1, name: "¡A disfrutar!" })).toBeVisible();
		await expect(
			page.getByText("Lentejas estofadas con verduras, 6 raciones listas."),
		).toBeVisible();

		// The cooked mark reaches the API, keyed on the meal and the recipe.
		await expect
			.poll(async () => (await server.writeBacks()).cooked)
			.toEqual([
				expect.objectContaining({
					meal: DINNER,
					recipe: "lentejas-con-verduras",
					cooked: true,
				}),
			]);

		// What to do with what is left.
		await expect(page.getByRole("heading", { name: "Para guardar" })).toBeVisible();
		await expect(page.getByText("En la nevera o el congelador")).toBeVisible();
		await expect(page.getByText("Cazo a fuego medio con un chorrito de agua")).toBeVisible();
		await expect(page.getByText("Unas gotas de vinagre al servir.")).toBeVisible();

		// Five stars, one tap each; the last one stands. (Each test starts from a week nobody has
		// rated.)
		const star = (n: number) => page.getByRole("radio", { name: `${n} de 5 estrellas` });
		const group = page.getByRole("radiogroup", { name: "Valoración del plato" });
		await expect(group.getByRole("radio")).toHaveCount(5);
		await expect(group).toHaveAccessibleDescription("Toca una estrella");
		await star(3).click();
		await expect(star(3)).toBeChecked();
		await expect(group).toHaveAccessibleDescription("Correcto");
		await star(5).click();
		await expect(star(5)).toBeChecked();
		await expect(star(3)).not.toBeChecked();
		await expect(group).toHaveAccessibleDescription("Excelente");
		await expect
			.poll(async () => (await server.writeBacks()).ratings)
			.toEqual([
				expect.objectContaining({
					recipe: "lentejas-con-verduras",
					stars: 5,
					note: "",
					date: day(2),
				}),
			]);
		await expectNoSidewaysScroll(page);

		// A reload stays on the send-off with the stars it was given, and writes nothing new.
		await page.reload();
		await expect(page.getByRole("heading", { level: 1, name: "¡A disfrutar!" })).toBeVisible();
		await expect(page.getByRole("radio", { name: "5 de 5 estrellas" })).toBeChecked();
		expect((await server.writeBacks()).cooked).toHaveLength(1);

		await page.getByRole("link", { name: "Volver a hoy" }).click();
		await expect(page).toHaveURL(/\/$/);
	});

	test("without a meal there is nothing to mark cooked", async ({ page, server }) => {
		await page.goto("/cocina/salmon-con-patatas?servings=2&step=2");
		await expect(page.getByRole("heading", { level: 1, name: "¡A disfrutar!" })).toBeVisible();
		await page.getByRole("radio", { name: "4 de 5 estrellas" }).click();
		await expect
			.poll(async () => (await server.writeBacks()).ratings)
			.toContainEqual(expect.objectContaining({ recipe: "salmon-con-patatas", stars: 4 }));
		expect((await server.writeBacks()).cooked.filter((mark) => mark.cooked)).toEqual([]);
	});

	test("a dish that is only assembled has no storage card", async ({ page }) => {
		await page.goto("/cocina/yogur-con-fruta?step=1");
		await expect(page.getByRole("heading", { level: 1, name: "¡A disfrutar!" })).toBeVisible();
		await expect(page.getByRole("heading", { name: "Para guardar" })).toHaveCount(0);
	});
});

test.describe("swiping", () => {
	test("a swipe pages through the steps, resists at the ends and keeps vertical scroll", async ({
		page,
	}) => {
		await page.goto(LENTILS);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hacer el sofrito");

		// Right on the first step: nothing before it, the pages spring back.
		await swipe(page, 120, 320);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hacer el sofrito");
		await expect(page).not.toHaveURL(/step=/);

		// A short drag is not a page: it returns.
		await swipe(page, 250, 210, 480);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hacer el sofrito");

		// A swipe to the left turns to the next step; the URL follows.
		await swipe(page, 330, 60);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");
		await expect(page).toHaveURL(/step=1/);
		await expect(page.getByText("Paso 2 de 4, 6 raciones")).toBeVisible();
		await expect(stage(page)).toContainText("Fuera del fuego");

		// And one to the right goes back.
		await swipe(page, 60, 330);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hacer el sofrito");
		await expect(page).toHaveURL(/step=0/);

		// A reload keeps the place a swipe reached.
		await swipe(page, 330, 60);
		await expect(page).toHaveURL(/step=1/);
		await page.reload();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");

		// The last step cannot be swiped past: the send-off comes from "Terminar".
		await swipe(page, 330, 60);
		await swipe(page, 330, 60);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Salar y terminar");
		await swipe(page, 330, 60);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Salar y terminar");
		await expect(page).toHaveURL(/step=3/);
		await expectNoSidewaysScroll(page);
	});

	test("nothing locks while the pages settle: quick taps and a catch mid-flight end where the last input says", async ({
		page,
	}) => {
		await page.goto(LENTILS);
		const dock = next(page, /^(Añadir el pimentón|Cocer las lentejas|Salar y terminar)$/);
		// Three taps with no waiting: each one counts, none is queued or dropped.
		await dock.click({ delay: 0 });
		await dock.click({ delay: 0 });
		await dock.click({ delay: 0 });
		await expect(page).toHaveURL(/step=3/);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Salar y terminar");

		// Back, then a finger on the pages straight away: it takes over and its own release decides.
		await next(page, "Paso anterior").click();
		await page.mouse.move(60, 420);
		await page.mouse.down();
		await page.mouse.move(330, 420, { steps: 6 });
		await page.mouse.up();
		await expect(page).toHaveURL(/step=1/);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");
		const track = page.getByRole("region", { name: "Paso 2 de 4" }).locator("xpath=..");
		await expect
			.poll(() => track.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41))
			.toBeCloseTo(-393, 0);
	});

	test("a swipe that starts on a control pages, and does not press it", async ({ page }) => {
		await page.goto(LENTILS);
		await sofrito(page).scrollIntoViewIfNeeded();
		const card = await sofrito(page).boundingBox();
		if (!card) throw new Error("the timer card has no box");
		const y = card.y + card.height / 2;
		await page.mouse.move(card.x + card.width - 20, y);
		await page.mouse.down();
		for (let i = 1; i <= 8; i++) {
			await page.mouse.move(card.x + card.width - 20 - (i * 280) / 8, y);
			await page.waitForTimeout(25);
		}
		await page.mouse.up();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");
		await page.getByRole("button", { name: "Paso anterior" }).click();
		await expect(dial(page)).toHaveText("8:00");
		await expect(
			page.getByRole("button", { name: /Iniciar el temporizador de Sofrito/ }),
		).toBeVisible();

		// The link to the system timer is a link, not something to drag.
		await expect(
			page.getByRole("link", { name: "Temporizador del sistema" }).first(),
		).toHaveAttribute("draggable", "false");
	});

	test("the pages follow the finger one to one", async ({ page }) => {
		await page.goto(`${LENTILS}&step=1`);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");
		const track = page.getByRole("region", { name: "Paso 2 de 4" }).locator("xpath=..");
		const offset = () =>
			track.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);
		const rest = await offset();
		expect(rest).toBeCloseTo(-393, 0);

		await page.mouse.move(300, 420);
		await page.mouse.down();
		for (const to of [280, 250, 200, 160]) {
			await page.mouse.move(to, 420);
			await page.waitForTimeout(20);
		}
		// 140 px of finger, 140 px of pages: no easing while the finger is down.
		await expect.poll(offset).toBeCloseTo(rest - 140, -1);
		await page.mouse.up();
	});

	test("a step taller than the screen scrolls inside the page, and the pages leave vertical to the browser", async ({
		page,
	}) => {
		await page.goto(LENTILS);
		const pageOnShow = page.getByRole("region", { name: "Paso 1 de 4" });
		const box = await pageOnShow.evaluate((el) => ({
			scrolls: el.scrollHeight > el.clientHeight,
			overflowY: getComputedStyle(el).overflowY,
			// The pages' own track hands vertical gestures to the browser: only sideways is a swipe.
			touchAction: getComputedStyle(el.parentElement as HTMLElement).touchAction,
		}));
		expect(box).toEqual({ scrolls: true, overflowY: "auto", touchAction: "pan-y" });
		await pageOnShow.evaluate((el) => el.scrollTo({ top: 300 }));
		await expect.poll(() => pageOnShow.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
		// Scrolled down, a step still pages sideways.
		await swipe(page, 330, 60);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Añadir el pimentón");
		await expectNoSidewaysScroll(page);
	});
});

// One `goto` per screenshot: after a clock jump Motion's own timeline and the faked one disagree.
const LOOKS = [
	{ name: "step", url: LENTILS, ready: (page: Page) => stage(page).getByText("Fuego medio-bajo") },
	{
		name: "oven",
		url: "/cocina/salmon-con-patatas?servings=2&step=1",
		ready: (page: Page) => stage(page).getByText("Horno a 200 °C"),
	},
	{
		name: "sendoff",
		url: `${LENTILS}&step=4`,
		ready: (page: Page) => page.getByRole("heading", { level: 1, name: "¡A disfrutar!" }),
	},
] as const;

test.describe("looks", () => {
	for (const scheme of ["light", "dark"] as const) {
		test.describe(scheme, () => {
			test.use({ colorScheme: scheme });
			for (const look of LOOKS) {
				test(`${look.name} in ${scheme}`, async ({ page }) => {
					await page.goto(look.url);
					await expect(look.ready(page)).toBeVisible();
					await expectNoSidewaysScroll(page);
					await page.waitForTimeout(2500);
					await page.screenshot({ path: `${SHOTS}/cook-e2e-${scheme}-${look.name}.png` });
				});
			}
		});
	}
});

test.describe("a method chosen in the recipe", () => {
	test.use({ reducedMotion: "reduce" });

	test("is remembered for the dish, cooked in cook mode and recorded with the cooked mark", async ({
		page,
		server,
	}) => {
		const MEAL = week.days
			.flatMap((d) => d.meals)
			.find((meal) => meal.dishes.some((dish) => dish.recipe === "pollo-al-limon"))?.id;
		if (!MEAL) throw new Error("no meal holds the chicken");
		await page.goto(`/receta/pollo-al-limon?meal=${MEAL}`);
		const methods = page.getByRole("radiogroup", { name: "Cómo cocinarlo" });
		await expect(methods.getByRole("radio")).toHaveCount(3);
		await expect(methods.getByRole("radio", { name: "Sartén" })).toBeChecked();
		await methods.getByRole("radio", { name: "Horno" }).click();
		await expect(methods.getByRole("radio", { name: "Horno" })).toBeChecked();
		await expect(page.locator("header").getByText("50 min, 20 de trabajo")).toBeVisible();

		// Opened again with nothing in the URL, the dish keeps the oven.
		await page.goto(`/receta/pollo-al-limon?meal=${MEAL}`);
		await expect(methods.getByRole("radio", { name: "Horno" })).toBeChecked();

		await page.getByRole("link", { name: "Empezar a cocinar" }).click();
		await expect(page).toHaveURL(/method=horno/);
		await expect(
			page.getByRole("heading", { level: 1, name: "Preparar el pollo y el calabacín" }),
		).toBeVisible();
		// The mise en place lists what it readies, each whole: 600 g of chicken for 4.
		await expect(page.getByRole("checkbox", { name: /Pechuga de pollo/ })).toContainText("600");

		// Straight to the last step: cook mode stays on the oven's steps without the URL's help.
		await page.goto(`/cocina/pollo-al-limon?meal=${MEAL}&step=5`);
		await expect(page.getByRole("heading", { level: 1, name: "Terminar con limón" })).toBeVisible();
		await next(page, "Terminar").click();
		await expect
			.poll(async () => (await server.writeBacks()).cooked)
			.toEqual([
				expect.objectContaining({ meal: MEAL, recipe: "pollo-al-limon", method: "horno" }),
			]);
	});
});
