/**
 * Cook-mode timers as pure functions of a stored record and the clock.
 *
 * A running timer stores the moment it ends, never a countdown: what is left is always
 * `endsAt - now`, so it is right after the screen slept, the app was in the background or the
 * page reloaded. A paused timer stores what was left.
 */

export type TimerRecord =
	| {
			status: "running";
			endsAt: number;
			/** The alarm (sound and buzz) has gone off for this end, so a reload does not repeat it. */
			alerted: boolean;
	  }
	| { status: "paused"; leftMs: number };

export type Timers = Record<string, TimerRecord>;
export type Phase = "idle" | "running" | "paused" | "done";

/**
 * The name of the shortcut the owner creates in the Shortcuts app on the iPhone: one that starts
 * a timer for as many minutes as its text input says. Tanda hands a timer to it so it rings
 * with the phone locked.
 */
export const SYSTEM_TIMER_SHORTCUT = "Temporizador Tanda";

/** Timers of one cooking: week, recipe, method and the timer's id. */
export const timerKey = (week: string, recipe: string, method: string, timer: string) =>
	`${week}/${recipe}/${method}/${timer}`;

export function phase(record: TimerRecord | undefined, now: number): Phase {
	if (!record) return "idle";
	if (record.status === "paused") return "paused";
	return record.endsAt <= now ? "done" : "running";
}

/** Milliseconds left: the whole duration for a timer not started, 0 once done. */
export function remainingMs(record: TimerRecord | undefined, seconds: number, now: number): number {
	if (!record) return seconds * 1000;
	if (record.status === "paused") return record.leftMs;
	return Math.max(0, record.endsAt - now);
}

/** Whole seconds shown on the dial: rounded up, so "0:00" means done and not "almost". */
export const secondsLeft = (ms: number) => Math.ceil(ms / 1000);

/** How much of the duration has gone, from 0 to 1: the ring's arc. */
export function elapsed(record: TimerRecord | undefined, seconds: number, now: number): number {
	const left = remainingMs(record, seconds, now);
	return Math.min(1, Math.max(0, 1 - left / (seconds * 1000)));
}

/**
 * What a tap on the timer does: start it, pause it, resume it, or dismiss it once it has rung.
 * Returns the new record, or undefined for "not started".
 */
export function tap(
	record: TimerRecord | undefined,
	seconds: number,
	now: number,
): TimerRecord | undefined {
	switch (phase(record, now)) {
		case "idle":
			return { status: "running", endsAt: now + seconds * 1000, alerted: false };
		case "running":
			return { status: "paused", leftMs: remainingMs(record, seconds, now) };
		case "paused":
			return { status: "running", endsAt: now + remainingMs(record, seconds, now), alerted: false };
		case "done":
			return undefined;
	}
}

/** Timers that ended long ago are dropped when the store is read, so it does not grow. */
const STALE_MS = 12 * 3_600_000;
export function prune(timers: Timers, now: number): Timers {
	return Object.fromEntries(
		Object.entries(timers).filter(
			([, record]) => record.status === "paused" || record.endsAt > now - STALE_MS,
		),
	);
}

/** "8:00", "30:00", "1:05:00": a dial, so minutes are never cut. */
export function clock(totalSeconds: number): string {
	const seconds = Math.max(0, totalSeconds);
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = String(seconds % 60).padStart(2, "0");
	return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

const NBSP = " ";
const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/** "8–10 min" when the time depends on the hob, "1 min", "20 s". */
export function rangeLabel(seconds: number, maxSeconds?: number): string {
	const asMinutes = seconds >= 60 && (maxSeconds ?? seconds) >= 60;
	const part = (value: number) => number.format(asMinutes ? value / 60 : value);
	const unit = asMinutes ? "min" : "s";
	return maxSeconds && maxSeconds !== seconds
		? `${part(seconds)}–${part(maxSeconds)}${NBSP}${unit}`
		: `${part(seconds)}${NBSP}${unit}`;
}

/** The link that hands a timer to the owner's Shortcut: whole minutes, rounded up. */
export function systemTimerUrl(seconds: number): string {
	const minutes = Math.max(1, Math.ceil(seconds / 60));
	return `shortcuts://run-shortcut?name=${encodeURIComponent(SYSTEM_TIMER_SHORTCUT)}&input=text&text=${minutes}`;
}
