/**
 * The cook's running timers, kept in localStorage so they outlive a reload and are shared by
 * every screen. A timer is its end time (see `timers.ts`): nothing here counts.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { pushTimer } from "@/shared/data/push";
import { prune, type TimerRecord, type Timers, tap } from "./timers.ts";

const KEY = "tanda.timers";
const listeners = new Set<() => void>();

let seen: string | null | undefined;
let timers: Timers = {};

function read(): Timers {
	let raw: string | null = null;
	try {
		raw = localStorage.getItem(KEY);
	} catch {
		// Storage can be blocked (private mode): the timers then live in this page only.
		return timers;
	}
	if (raw === seen) return timers;
	seen = raw;
	try {
		timers = raw ? prune(JSON.parse(raw) as Timers, Date.now()) : {};
	} catch {
		timers = {};
	}
	return timers;
}

function write(next: Timers) {
	timers = next;
	try {
		seen = JSON.stringify(next);
		localStorage.setItem(KEY, seen);
	} catch {
		seen = undefined;
	}
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	// Another tab, or the home-screen app, wrote it.
	const onStorage = (event: StorageEvent) => {
		if (event.key === KEY) listener();
	};
	window.addEventListener("storage", onStorage);
	return () => {
		listeners.delete(listener);
		window.removeEventListener("storage", onStorage);
	};
}

function set(key: string, record: TimerRecord | undefined, label = "Temporizador") {
	const { [key]: _gone, ...rest } = read();
	write(record ? { ...rest, [key]: record } : rest);
	// The server sends a notification at the end, for a phone that is locked by then.
	if (record?.status !== "running") pushTimer(key);
	else if (!record.alerted) {
		// A timer is tapped on its own step, so this page is where the notification leads.
		const url = location.pathname + location.search;
		pushTimer(key, { endsAt: record.endsAt, title: label, url });
	}
	// It rang here. In sight, that was enough; out of sight, the notification still goes.
	else if (!document.hidden) pushTimer(key);
}

/** The timers, and what a tap, a reset and "the alarm went off" do to one. */
export function useTimers() {
	const all = useSyncExternalStore(subscribe, read);
	return {
		all,
		/** Start, pause, resume or dismiss, by what the timer is doing now. `label` names it in its notification. */
		tap: useCallback(
			(key: string, seconds: number, label?: string) =>
				set(key, tap(read()[key], seconds, Date.now()), label),
			[],
		),
		reset: useCallback((key: string) => set(key, undefined), []),
		markAlerted: useCallback((key: string) => {
			const record = read()[key];
			if (record?.status === "running") set(key, { ...record, alerted: true });
		}, []),
	};
}

/**
 * The clock, for a dial that is on screen while a timer runs. It re-reads `Date.now()`, so a
 * phone that slept shows the right time the moment it wakes.
 */
export function useNow(live: boolean, everyMs = 250): number {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		setNow(Date.now());
		if (!live) return;
		const update = () => setNow(Date.now());
		const interval = setInterval(update, everyMs);
		document.addEventListener("visibilitychange", update);
		return () => {
			clearInterval(interval);
			document.removeEventListener("visibilitychange", update);
		};
	}, [live, everyMs]);
	return now;
}
