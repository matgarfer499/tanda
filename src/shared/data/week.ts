/**
 * What the screens read: the week on show with the cook's own state laid over it, and the
 * actions that change that state. Every write goes through the queue in `writes.ts`.
 */
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import type { Day, Meal, ShoppingItem, Week } from "../../contract/week.ts";
import type { Pantry, PantryItem, WriteBacks } from "../../contract/write-back.ts";
import { amend, forget, read } from "./api.ts";
import { write as enqueue, flush, merge, mergeAll, queued, type Writes } from "./writes.ts";

type WeekList = { weeks: { week_id: string; generated_at: string }[] };

const weeksQuery = queryOptions({
	queryKey: ["weeks"],
	queryFn: () => read<WeekList>("/weeks"),
});
const weekQuery = (id: string) =>
	queryOptions({ queryKey: ["week", id], queryFn: () => read<Week>(`/weeks/${id}`) });
const writeBacksQuery = (id: string) =>
	queryOptions({
		queryKey: ["write-backs", id],
		queryFn: () => read<WriteBacks>(`/weeks/${id}/write-backs`),
	});
const pantryQuery = queryOptions({
	queryKey: ["pantry"],
	queryFn: () => read<Pantry>("/pantry"),
});

/** No week has been published yet. The tabs' error screen says so. */
export class NoWeekError extends Error {}

/** The date on the cook's wall, not UTC's: at 00:30 in Madrid it is already tomorrow. */
export function localDate(now = new Date()): string {
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const DAY_MS = 86_400_000;

/**
 * The week that has started most recently (or the first to come), and the one right after it.
 * A week further ahead is not "next": it stays out of sight until its turn.
 */
export function pickWeeks(ids: string[], today: string): { current?: string; next?: string } {
	const sorted = [...ids].sort();
	const current = sorted.filter((id) => id <= today).at(-1) ?? sorted[0];
	if (!current) return {};
	const next = sorted.find((id) => {
		const days = (Date.parse(id) - Date.parse(current)) / DAY_MS;
		return days > 0 && days <= 7;
	});
	return { current, ...(next ? { next } : {}) };
}

export type DayView = Day & { swapped: boolean };

/**
 * The days as the cook rearranged them. A slot keeps its id, name and tupper flag and holds
 * what was published for the slot it `shows`. A day with a swapped meal is marked: its
 * published totals no longer describe it.
 */
export function applySwaps(days: Day[], swaps: Writes["swaps"]): DayView[] {
	const published = new Map(days.flatMap((day) => day.meals.map((meal) => [meal.id, meal])));
	const shows = new Map(swaps.map((swap) => [swap.meal, swap.shows]));
	return days.map((day) => {
		let swapped = false;
		const meals = day.meals.map((slot): Meal => {
			const source = published.get(shows.get(slot.id) ?? slot.id);
			if (!source || source.id === slot.id) return slot;
			swapped = true;
			const { note, ...rest } = slot;
			return {
				...rest,
				eat_out: source.eat_out,
				people: source.people,
				dishes: source.dishes,
				...(source.note ? { note: source.note } : {}),
			};
		});
		return { ...day, meals, swapped };
	});
}

/** Folds what the server took into what was read from it, so the screen does not blink back. */
function useSent() {
	const client = useQueryClient();
	return useCallback(
		(batch: Writes) => {
			const weeks = new Set(
				[batch.ticks, batch.cooked, batch.ratings, batch.swaps].flatMap((writes) =>
					writes.map((write) => write.week_id),
				),
			);
			// A read asked before the batch landed would answer after it with the old state and
			// undo the fold: it is dropped and asked again.
			const landed = (queryKey: readonly unknown[]) => {
				if (client.getQueryData(queryKey) === undefined) return;
				void client.cancelQueries({ queryKey }).then(() => client.invalidateQueries({ queryKey }));
			};
			// Only into what was read: an answer made of the batch alone would pass for the whole
			// state (and the pantry's sums would start from nothing). The kept copy gets it too, so
			// a reload without a connection still shows what was sent.
			for (const id of weeks) {
				const fold = (stored: WriteBacks) => {
					const mine = <W extends { week_id: string }>(writes: W[]) =>
						writes.filter((write) => write.week_id === id);
					const merged = mergeAll(stored, {
						ticks: mine(batch.ticks),
						cooked: mine(batch.cooked),
						ratings: mine(batch.ratings),
						swaps: mine(batch.swaps),
					});
					const { pantry, ...state } = merged;
					return { week_id: id, ...state } as WriteBacks;
				};
				landed(writeBacksQuery(id).queryKey);
				client.setQueryData(writeBacksQuery(id).queryKey, (stored) => stored && fold(stored));
				amend(`/weeks/${id}/write-backs`, fold);
			}
			if (batch.pantry.length) {
				const fold = (stored: Pantry): Pantry => ({
					items: merge("pantry", stored.items, batch.pantry) as PantryItem[],
				});
				landed(pantryQuery.queryKey);
				client.setQueryData(pantryQuery.queryKey, (stored) => stored && fold(stored));
				amend("/pantry", fold);
			}
		},
		[client],
	);
}

/** Sends what is queued when the app opens, comes back to the front or gets its connection back. */
export function useFlushOnReturn(): void {
	const sent = useSent();
	useEffect(() => {
		const go = () => {
			if (document.visibilityState === "visible") void flush(sent);
		};
		go();
		window.addEventListener("online", go);
		document.addEventListener("visibilitychange", go);
		return () => {
			window.removeEventListener("online", go);
			document.removeEventListener("visibilitychange", go);
		};
	}, [sent]);
}

const useQueue = () => useSyncExternalStore(queued.subscribe, queued.get);

function onReturn(listener: () => void) {
	document.addEventListener("visibilitychange", listener);
	return () => document.removeEventListener("visibilitychange", listener);
}
/** Today, read again when the app comes back to the front: it may have slept past midnight. */
const useToday = () => useSyncExternalStore(onReturn, () => localDate());

/**
 * The week on show (the current one unless `weekId` names another) with the cook's state.
 * Suspends while it loads; throws `NoWeekError` when nothing is published and `ApiError` when
 * the server refuses (401: the token is missing or wrong).
 */
export function useTanda(weekId?: string) {
	const today = useToday();
	const { data: list } = useSuspenseQuery(weeksQuery);
	const ids = useMemo(
		() =>
			pickWeeks(
				list.weeks.map((w) => w.week_id),
				today,
			),
		[list, today],
	);
	const id = weekId ?? ids.current;
	if (!id) throw new NoWeekError();
	const { data: week } = useSuspenseQuery(weekQuery(id));
	const { data: stored } = useSuspenseQuery(writeBacksQuery(id));

	// The other week and the pantry are read too, so they are on the phone when the connection
	// is not, even if their screens were never opened.
	useQuery(pantryQuery);
	const other = id === ids.current ? ids.next : ids.current;
	useQuery({ ...weekQuery(other ?? id), enabled: Boolean(other) });
	useQuery({ ...writeBacksQuery(other ?? id), enabled: Boolean(other) });
	useEffect(() => {
		const keep = [id, ids.current, ids.next].filter((kept) => kept !== undefined);
		forget(
			"/weeks/",
			keep.map((kept) => `/weeks/${kept}`),
		);
	}, [id, ids]);

	const queue = useQueue();
	const sent = useSent();
	const state = useMemo(() => {
		const mine = <W extends { week_id: string }>(writes: W[]) =>
			writes.filter((w) => w.week_id === id);
		return mergeAll(stored, {
			ticks: mine(queue.ticks),
			cooked: mine(queue.cooked),
			ratings: mine(queue.ratings),
			swaps: mine(queue.swaps),
		});
	}, [stored, queue, id]);
	const days = useMemo(() => applySwaps(week.days, state.swaps), [week, state.swaps]);

	return useMemo(() => {
		/** The fields every write of this week starts with. */
		const stamp = () => ({ week_id: id, at: new Date().toISOString() });
		const write = (batch: Partial<Writes>) => enqueue(batch, sent);
		return {
			week,
			/** The days with the cook's swaps applied. */
			days,
			today,
			/** The week ids there are: `current`, and `next` once it is published. */
			weeks: ids,
			tick: (item: string) => state.ticks.find((tick) => tick.item === item),
			isCooked: (meal: string, recipe: string) =>
				state.cooked.some((mark) => mark.meal === meal && mark.recipe === recipe && mark.cooked),
			rating: (recipe: string) => state.ratings.find((rating) => rating.recipe === recipe),
			stamp,
			write,
			/** The two slots trade what they hold; doing it again puts them back. */
			swapMeals(a: string, b: string) {
				const held = (slot: string) =>
					state.swaps.find((swap) => swap.meal === slot)?.shows ?? slot;
				write({
					swaps: [
						{ ...stamp(), meal: a, shows: held(b) },
						{ ...stamp(), meal: b, shows: held(a) },
					],
				});
			},
		};
	}, [week, days, today, ids, state, id, sent]);
}

export type Tanda = ReturnType<typeof useTanda>;

/** What a shopping line adds to the pantry: its amount, or its packs as units. */
const bought = (line: ShoppingItem) =>
	line.amount ?? { value: line.packs ?? 1, unit: "unit" as const };

/** A pantry line within the contract's limits: one too long would have its whole batch refused. */
const fit = (item: Omit<PantryItem, "at">) => ({
	...item,
	name: item.name.trim().slice(0, 80).trim() || item.food_id,
	section: item.section.trim().slice(0, 80),
});

/** What is at home. Suspends while it loads. */
export function usePantry() {
	const { data: stored } = useSuspenseQuery(pantryQuery);
	const queue = useQueue();
	const sent = useSent();
	return useMemo(() => {
		const all = merge("pantry", stored.items, queue.pantry) as PantryItem[];
		const at = () => new Date().toISOString();
		const write = (batch: Partial<Writes>) => enqueue(batch, sent);
		return {
			/** What there is: what ran out (0) is left out. */
			items: all.filter((item) => item.amount.value > 0),
			has: (foodId: string) => all.some((item) => item.food_id === foodId && item.amount.value > 0),
			/** Sets the amount at home of one food; 0 takes it off the list. */
			set(item: Omit<PantryItem, "at">) {
				write({ pantry: [{ ...fit(item), at: at() }] });
			},
			/**
			 * "Finalizar compra": the lines given leave the list for good and what they bought is
			 * added to what was at home. One batch, so the list and the pantry change together.
			 */
			takeHome(weekId: string, lines: ShoppingItem[]) {
				const totals = new Map<string, Omit<PantryItem, "at">>();
				for (const line of lines) {
					const { value, unit } = bought(line);
					const key = `${line.food_id}/${unit}`;
					const there =
						totals.get(key) ??
						all.find((item) => item.food_id === line.food_id && item.amount.unit === unit);
					totals.set(key, {
						food_id: line.food_id,
						name: there?.name ?? line.line.replace(/\s*\(.*\)$/, ""),
						section: there?.section || line.section,
						amount: { value: (there?.amount.value ?? 0) + value, unit },
					});
				}
				write({
					ticks: lines.map((line) => ({
						week_id: weekId,
						item: line.id,
						checked: true,
						bought: true,
						at: at(),
					})),
					pantry: [...totals.values()].map((item) => ({ ...fit(item), at: at() })),
				});
			},
		};
	}, [stored, queue, sent]);
}
