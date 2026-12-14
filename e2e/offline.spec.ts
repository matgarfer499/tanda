import type { WeekInput } from "../src/contract/week.ts";
import { expect, test, week } from "./fixtures.ts";

const addDays = (date: string, days: number) => {
	const moved = new Date(`${date}T12:00:00Z`);
	moved.setUTCDate(moved.getUTCDate() + days);
	return moved.toISOString().slice(0, 10);
};
/** The week after the sample one, as the coach publishes it on Sunday. */
const nextWeek = JSON.parse(
	JSON.stringify(week).replace(/\d{4}-\d{2}-\d{2}(?!T)/g, (date) => addDays(date, 7)),
) as WeekInput;

test("this week and the next read, cook and take writes with no connection", async ({
	page,
	context,
	server,
}) => {
	await server.publish(nextWeek);
	// Listed, never opened: not on the phone.
	const laterWeek = JSON.parse(
		JSON.stringify(week).replace(/\d{4}-\d{2}-\d{2}(?!T)/g, (date) => addDays(date, 14)),
	) as WeekInput;
	await server.publish(laterWeek);
	// One visit with a connection: the service worker keeps the app, the app keeps both weeks.
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	await page.evaluate(() => navigator.serviceWorker.ready);
	await expect
		.poll(() =>
			page.evaluate(
				(id) =>
					Boolean(navigator.serviceWorker.controller) &&
					localStorage.getItem(`tanda.read:/weeks/${id}`) !== null &&
					localStorage.getItem(`tanda.read:/weeks/${id}/write-backs`) !== null,
				nextWeek.week_id,
			),
		)
		.toBe(true);

	await context.setOffline(true);
	await page.reload();
	await expect(page.getByText("Lentejas estofadas con verduras").first()).toBeVisible();

	// The next week, never opened while there was a connection.
	await page.goto("/semana");
	await page.getByLabel("Semana en pantalla").selectOption(nextWeek.week_id);
	await expect(page.getByText("Lentejas estofadas con verduras").first()).toBeVisible();

	// A week never read says it is not kept, and the picker stays to choose another.
	const picker = page.getByLabel("Semana en pantalla");
	await picker.selectOption(laterWeek.week_id);
	await expect(
		page.getByText("Esta semana no está guardada en el teléfono.", { exact: false }),
	).toBeVisible();
	await picker.selectOption(week.week_id);
	await expect(page.getByText("Lentejas estofadas con verduras").first()).toBeVisible();

	// A screen whose code was never loaded: the recipe, then cook mode.
	await page.goto("/receta/lentejas-con-verduras");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Lentejas estofadas/);
	await page.goto("/cocina/lentejas-con-verduras");
	await expect(page.getByText(/Paso 1 de 4/)).toBeVisible();

	// A tick made offline waits in the queue, and survives the app closing.
	await page.goto("/compra");
	await page.getByRole("checkbox", { name: /^Cebolla,/ }).click();
	await page.goto("/ajustes");
	await expect(page.getByText("1 cambio por enviar")).toBeVisible();
	expect((await server.writeBacks()).ticks.filter((tick) => tick.checked)).toEqual([]);

	// The connection is back: the queue goes out by itself.
	await context.setOffline(false);
	await page.goto("/compra");
	await expect
		.poll(async () => (await server.writeBacks()).ticks.filter((tick) => tick.checked))
		.toMatchObject([{ item: "super-cebolla", checked: true }]);
	await page.goto("/ajustes");
	await expect(page.getByText(/por enviar/)).toHaveCount(0);
});
