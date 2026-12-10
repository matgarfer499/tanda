import { beforeEach, describe, expect, it, vi } from "vitest";

// The queue reads localStorage as its module loads, so the stand-in has to exist before the imports.
vi.hoisted(() => {
	const kept = new Map<string, string>();
	const storage = {
		getItem: (key: string) => kept.get(key) ?? null,
		setItem: (key: string, value: string) => void kept.set(key, value),
		removeItem: (key: string) => void kept.delete(key),
		clear: () => kept.clear(),
	};
	Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
});

import { sampleWeek } from "../../contract/fixtures/sample-week.ts";
import { Week } from "../../contract/week.ts";
import { amend, read } from "./api.ts";
import { applySwaps, localDate, pickWeeks } from "./week.ts";
import { flush, merge, queued, resetQueue, write } from "./writes.ts";

const WEEK = "2026-01-05";
const tick = (checked: boolean, at: string, item = "super-cebolla") => ({
	week_id: WEEK,
	item,
	checked,
	at,
});

beforeEach(() => {
	localStorage.clear();
	resetQueue();
	vi.restoreAllMocks();
});

describe("merge", () => {
	it("keeps the later write per key, as the server does", () => {
		const stored = [tick(false, "2026-01-05T12:00:00.000Z")];
		expect(merge("ticks", stored, [tick(true, "2026-01-05T11:00:00.000Z")])).toEqual(stored);
		expect(merge("ticks", stored, [tick(true, "2026-01-05T12:00:01.000Z")])[0]?.checked).toBe(true);
		expect(merge("ticks", stored, [tick(true, "2026-01-05T09:00:00.000Z", "otra")])).toHaveLength(
			2,
		);
	});
});

describe("the write queue", () => {
	const offline = () => vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
	const online = (status = 204) =>
		vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, { status }));

	it("keeps writes made offline, across a reload, and sends them once online", async () => {
		offline();
		const sent = vi.fn();
		write({ ticks: [tick(true, "2026-01-05T10:00:00.000Z")] }, sent);
		await flush(sent);
		expect(queued.size()).toBe(1);
		expect(JSON.parse(localStorage.getItem("tanda.queue") ?? "").ticks).toHaveLength(1);
		expect(sent).not.toHaveBeenCalled();

		const fetched = online();
		await flush(sent);
		expect(queued.size()).toBe(0);
		expect(sent).toHaveBeenCalledOnce();
		expect(JSON.parse(String(fetched.mock.calls[0]?.[1]?.body)).ticks).toHaveLength(1);
	});

	it("replaces a queued write when the same thing is written again", async () => {
		offline();
		write({ ticks: [tick(true, "2026-01-05T10:00:00.000Z")] }, vi.fn());
		write({ ticks: [tick(false, "2026-01-05T10:00:05.000Z")] }, vi.fn());
		await flush(vi.fn());
		expect(queued.get().ticks).toEqual([tick(false, "2026-01-05T10:00:05.000Z")]);
	});

	it("keeps everything while the token is refused", async () => {
		online(401);
		write({ ticks: [tick(true, "2026-01-05T10:00:00.000Z")] }, vi.fn());
		await flush(vi.fn());
		expect(queued.size()).toBe(1);
	});

	it("drops a batch the server calls malformed, without counting it as sent", async () => {
		online(400);
		const sent = vi.fn();
		write({ ticks: [tick(true, "2026-01-05T10:00:00.000Z")] }, sent);
		await flush(sent);
		expect(queued.size()).toBe(0);
		expect(sent).not.toHaveBeenCalled();
	});
});

describe("read", () => {
	it("gives the last answer when the connection fails, and the refusal when the server refuses", async () => {
		const fetched = vi
			.spyOn(globalThis, "fetch")
			.mockImplementation(async () => Response.json({ weeks: [] }));
		expect(await read("/weeks")).toEqual({ weeks: [] });
		fetched.mockRejectedValue(new TypeError("offline"));
		expect(await read("/weeks")).toEqual({ weeks: [] });
		await expect(read("/pantry")).rejects.toThrow(TypeError);
		fetched.mockImplementation(async () => new Response(null, { status: 503 }));
		expect(await read("/weeks")).toEqual({ weeks: [] });
		fetched.mockImplementation(async () => new Response(null, { status: 401 }));
		await expect(read("/weeks")).rejects.toMatchObject({ status: 401 });
	});
});

describe("amend", () => {
	it("changes the kept answer, and makes none where nothing was read", async () => {
		vi.stubGlobal("fetch", async () => Response.json({ items: [1] }));
		await read("/pantry");
		amend<{ items: number[] }>("/pantry", (kept) => ({ items: [...kept.items, 2] }));
		amend<{ items: number[] }>("/weeks", () => ({ items: [3] }));
		vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
		expect(await read("/pantry")).toEqual({ items: [1, 2] });
		await expect(read("/weeks")).rejects.toThrow(TypeError);
	});
});

describe("pickWeeks", () => {
	it("takes the week under way and the one after", () => {
		const ids = ["2026-01-12", "2025-12-29", "2026-01-05"];
		expect(pickWeeks(ids, "2026-01-07")).toEqual({ current: "2026-01-05", next: "2026-01-12" });
		expect(pickWeeks(ids, "2026-01-20")).toEqual({ current: "2026-01-12" });
		expect(pickWeeks(ids, "2025-12-01")).toEqual({ current: "2025-12-29", next: "2026-01-05" });
		expect(pickWeeks([], "2026-01-07")).toEqual({});
		// A week far ahead is not the next one.
		expect(pickWeeks(["2026-01-05", "2035-12-24"], "2026-01-07")).toEqual({
			current: "2026-01-05",
		});
	});

	it("reads today from the wall clock, not from UTC", () => {
		expect(localDate(new Date(2026, 0, 7, 0, 30))).toBe("2026-01-07");
	});
});

describe("applySwaps", () => {
	const days = Week.parse(sampleWeek).days;
	const at = "2026-01-05T10:00:00.000Z";

	it("trades what two slots hold and keeps each slot's own id, name and tupper flag", () => {
		const swapped = applySwaps(days, [
			{ week_id: WEEK, meal: "2026-01-05-comida", shows: "2026-01-06-comida", at },
			{ week_id: WEEK, meal: "2026-01-06-comida", shows: "2026-01-05-comida", at },
		]);
		const monday = swapped[0]?.meals[1];
		expect(monday).toMatchObject({ id: "2026-01-05-comida", meal: "Comida", tupper: true });
		expect(monday?.dishes).toEqual(days[1]?.meals[1]?.dishes);
		expect(swapped.map((day) => day.swapped)).toEqual([
			true,
			true,
			false,
			false,
			false,
			false,
			false,
		]);
	});

	it("a slot told to show itself is back as published", () => {
		const back = applySwaps(days, [
			{ week_id: WEEK, meal: "2026-01-05-cena", shows: "2026-01-05-cena", at },
		]);
		expect(back[0]).toEqual({ ...days[0], swapped: false });
	});

	it("carries the note of a meal eaten out to its new day and leaves none behind", () => {
		const swapped = applySwaps(days, [
			{ week_id: WEEK, meal: "2026-01-09-comida", shows: "2026-01-10-comida", at },
			{ week_id: WEEK, meal: "2026-01-10-comida", shows: "2026-01-09-comida", at },
		]);
		expect(swapped[4]?.meals[1]).toMatchObject({ eat_out: true, dishes: [] });
		expect(swapped[4]?.meals[1]?.note).toContain("Fuera");
		expect(swapped[5]?.meals[1]?.note).toBeUndefined();
	});
});
