/**
 * Writes go to a queue first and to the server when there is a connection. The screen shows the
 * server's state with the queue laid over it, by the server's own rule: per key, the write with
 * the latest `at` stays (`docs/api.md` › Writes and conflicts).
 */
import type { WriteBatchInput } from "../../contract/write-back.ts";
import { ApiError, api } from "./api.ts";

export type Writes = { [K in keyof WriteBatchInput]-?: NonNullable<WriteBatchInput[K]> };
export type Kind = keyof Writes;
type Write<K extends Kind> = Writes[K][number];

const QUEUE_KEY = "tanda.queue";
const empty = (): Writes => ({ ticks: [], cooked: [], ratings: [], swaps: [], pantry: [] });
const KINDS = Object.keys(empty()) as Kind[];

/** What a write is about. The same keys as the `state` table in `migrations/0001_init.sql`. */
const keyOf: { [K in Kind]: (write: Write<K>) => string } = {
	ticks: (w) => `${w.week_id}/${w.item}`,
	cooked: (w) => `${w.week_id}/${w.meal}/${w.recipe}`,
	ratings: (w) => `${w.week_id}/${w.recipe}`,
	swaps: (w) => `${w.week_id}/${w.meal}`,
	pantry: (w) => `${w.food_id}/${w.amount.unit}`,
};

/** `stored` with `writes` laid over it: per key, the later `at` wins. */
export function merge<K extends Kind>(kind: K, stored: Write<K>[], writes: Write<K>[]): Write<K>[] {
	const key = keyOf[kind] as (write: Write<K>) => string;
	const byKey = new Map(stored.map((write) => [key(write), write]));
	for (const write of writes) {
		const there = byKey.get(key(write));
		if (!there || Date.parse(write.at) > Date.parse(there.at)) byKey.set(key(write), write);
	}
	return [...byKey.values()];
}

export function mergeAll(stored: Partial<Writes>, writes: Partial<Writes>): Writes {
	const merged = empty();
	for (const kind of KINDS) {
		(merged[kind] as Write<Kind>[]) = merge(kind, stored[kind] ?? [], writes[kind] ?? []);
	}
	return merged;
}

function load(): Writes {
	try {
		const kept: Writes = { ...empty(), ...JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "{}") };
		// A rating queued before the five stars: the server would refuse its whole batch.
		kept.ratings = kept.ratings.filter((rating) => typeof rating.stars === "number");
		return kept;
	} catch {
		return empty();
	}
}

let queue = load();
const listeners = new Set<() => void>();

function set(next: Writes): void {
	queue = next;
	localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
	for (const listener of listeners) listener();
}

/** For `useSyncExternalStore`. */
export const queued = {
	subscribe(listener: () => void) {
		listeners.add(listener);
		return () => listeners.delete(listener);
	},
	get: () => queue,
	size: () => KINDS.reduce((total, kind) => total + queue[kind].length, 0),
};

/** Called with every batch the server took, to fold it into what was read before. */
type Sent = (batch: Writes) => void;
let flushing: Promise<void> | null = null;

/**
 * Sends the queue. Writes made while it travels stay queued. Without a connection, or without a
 * valid token, everything stays for the next try; a batch the server calls malformed is dropped,
 * since sending it again cannot go better.
 */
export function flush(sent: Sent): Promise<void> {
	flushing ??= (async () => {
		// Writes made while a batch travels are sent in the next round, not left for the next open.
		while (queued.size()) {
			const batch = queue;
			try {
				await api("/writes", { method: "POST", body: JSON.stringify(batch) });
				sent(batch);
			} catch (error) {
				if (!(error instanceof ApiError && error.status === 400)) return;
			}
			const gone = new Set(KINDS.flatMap((kind) => batch[kind] as object[]));
			const left = empty();
			for (const kind of KINDS) {
				(left[kind] as object[]) = queue[kind].filter((write) => !gone.has(write));
			}
			set(left);
		}
	})().finally(() => {
		flushing = null;
	});
	return flushing;
}

/** Queues the writes (a newer write for the same key replaces the older one) and tries to send. */
export function write(batch: Partial<Writes>, sent: Sent): void {
	set(mergeAll(queue, batch));
	void flush(sent);
}

/** For tests. */
export function resetQueue(): void {
	set(empty());
}
