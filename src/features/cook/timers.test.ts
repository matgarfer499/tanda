import { describe, expect, it } from "vitest";
import {
	clock,
	elapsed,
	phase,
	prune,
	rangeLabel,
	remainingMs,
	secondsLeft,
	systemTimerUrl,
	type TimerRecord,
	tap,
} from "./timers.ts";

const T0 = 1_000_000;

describe("a timer is the clock, not a countdown", () => {
	it("starts with the end time stored", () => {
		expect(tap(undefined, 480, T0)).toEqual({
			status: "running",
			endsAt: T0 + 480_000,
			alerted: false,
		});
	});

	it("is right after the screen slept: only the clock matters", () => {
		const record = tap(undefined, 480, T0);
		// Nothing ran for 5 minutes; the remaining time still follows the clock.
		expect(remainingMs(record, 480, T0 + 300_000)).toBe(180_000);
		expect(phase(record, T0 + 300_000)).toBe("running");
		expect(phase(record, T0 + 480_000)).toBe("done");
		expect(remainingMs(record, 480, T0 + 9_000_000)).toBe(0);
	});

	it("pauses with what was left and resumes from it", () => {
		const running = tap(undefined, 480, T0);
		const paused = tap(running, 480, T0 + 100_000) as TimerRecord;
		expect(paused).toEqual({ status: "paused", leftMs: 380_000 });
		// A pause does not run down, however long it lasts.
		expect(remainingMs(paused, 480, T0 + 9_000_000)).toBe(380_000);
		const resumed = tap(paused, 480, T0 + 200_000);
		expect(resumed).toEqual({ status: "running", endsAt: T0 + 580_000, alerted: false });
	});

	it("is dismissed by a tap once it is done", () => {
		const record = tap(undefined, 20, T0);
		expect(tap(record, 20, T0 + 25_000)).toBeUndefined();
	});

	it("shows the whole duration before it starts and rounds the dial up", () => {
		expect(remainingMs(undefined, 480, T0)).toBe(480_000);
		expect(secondsLeft(479_001)).toBe(480);
		expect(secondsLeft(1)).toBe(1);
		expect(secondsLeft(0)).toBe(0);
	});

	it("measures the ring from 0 to 1", () => {
		const record = tap(undefined, 100, T0);
		expect(elapsed(undefined, 100, T0)).toBe(0);
		expect(elapsed(record, 100, T0 + 25_000)).toBeCloseTo(0.25);
		expect(elapsed(record, 100, T0 + 500_000)).toBe(1);
	});

	it("forgets what ended long ago and keeps the rest", () => {
		const day = 24 * 3_600_000;
		const kept: Record<string, TimerRecord> = {
			old: { status: "running", endsAt: T0 - day, alerted: true },
			recent: { status: "running", endsAt: T0 - 1000, alerted: true },
			paused: { status: "paused", leftMs: 5000 },
		};
		expect(Object.keys(prune(kept, T0))).toEqual(["recent", "paused"]);
	});
});

describe("labels", () => {
	it("writes the dial", () => {
		expect(clock(480)).toBe("8:00");
		expect(clock(59)).toBe("0:59");
		expect(clock(1800)).toBe("30:00");
		expect(clock(3905)).toBe("1:05:05");
		expect(clock(-3)).toBe("0:00");
	});

	it("writes the range with an en dash and a no-break space", () => {
		expect(rangeLabel(480, 600)).toBe("8–10 min");
		expect(rangeLabel(60)).toBe("1 min");
		expect(rangeLabel(720)).toBe("12 min");
		expect(rangeLabel(20)).toBe("20 s");
		expect(rangeLabel(30, 45)).toBe("30–45 s");
		expect(rangeLabel(90)).toBe("1,5 min");
		expect(rangeLabel(60, 60)).toBe("1 min");
	});

	it("hands a timer to the Shortcut in minutes rounded up", () => {
		expect(systemTimerUrl(480)).toBe(
			"shortcuts://run-shortcut?name=Temporizador%20Tanda&input=text&text=8",
		);
		expect(systemTimerUrl(481)).toContain("text=9");
		expect(systemTimerUrl(20)).toContain("text=1");
	});
});
