/**
 * What the phone writes back. Each write sets a state ("this line is ticked"), it does not
 * toggle, so a write replayed by the offline queue is harmless. Each has a key (named on its
 * schema) and its `at`: the store keeps, per key, the write with the latest `at`.
 */
import { z } from "zod";
import { Amount, id, isoDate, timestamp } from "./week.ts";

/** Key: week + item. */
export const ShoppingTick = z.strictObject({
	week_id: isoDate,
	item: id,
	checked: z.boolean(),
	/** Taken home by "Finalizar compra": off the list for good. */
	bought: z.boolean().default(false),
	at: timestamp,
});

/** Key: week + meal + recipe. `meal` is the slot the dish was eaten in, after any swap. */
export const CookedMark = z.strictObject({
	week_id: isoDate,
	meal: id,
	recipe: id,
	cooked: z.boolean(),
	/** The method it was cooked with, so the publisher offers it first next time. */
	method: id.optional(),
	at: timestamp,
});

/** Key: week + recipe. */
export const Rating = z.strictObject({
	week_id: isoDate,
	recipe: id,
	/** The classic five stars: the cook's overall verdict on the dish, 1 (worst) to 5. */
	stars: z.int().min(1).max(5),
	note: z.string().trim().max(500).default(""),
	/** The day the dish was eaten. */
	date: isoDate,
	at: timestamp,
});

/**
 * Key: week + meal. The slot `meal` now holds what was published for the slot `shows`: its
 * dishes, people and note. Swapping two meals is two of these, sent together; `shows` equal to
 * `meal` puts the slot back. The slot keeps its own id, name and tupper flag. The published
 * day totals no longer hold for the two days until the publisher recalculates.
 */
export const MealSwap = z.strictObject({
	week_id: isoDate,
	meal: id,
	shows: id,
	at: timestamp,
});

/**
 * Key: food + unit. What is at home, as an absolute amount, never an increment: the phone adds
 * up and writes the result. A value of 0 means it ran out.
 */
export const PantryItem = z.strictObject({
	food_id: id,
	name: z.string().trim().min(1).max(80),
	/** The shop section it came from, to group the list. */
	section: z.string().trim().max(80).default(""),
	amount: z.strictObject({ value: z.number().nonnegative(), unit: Amount.shape.unit }),
	at: timestamp,
});

/** One request from the phone: the offline queue flushes as a single batch. */
export const WriteBatch = z.strictObject({
	ticks: z.array(ShoppingTick).max(500).default([]),
	cooked: z.array(CookedMark).max(500).default([]),
	ratings: z.array(Rating).max(500).default([]),
	swaps: z.array(MealSwap).max(500).default([]),
	pantry: z.array(PantryItem).max(500).default([]),
});

/** The cook's own photo of a dish, kept per recipe across weeks. The image itself is fetched apart. */
export const Photo = z.strictObject({ recipe: id, at: timestamp });

/** What the phone and the publisher read back: the state of one week. */
export const WriteBacks = z.strictObject({
	week_id: isoDate,
	ticks: z.array(ShoppingTick),
	cooked: z.array(CookedMark),
	ratings: z.array(Rating),
	swaps: z.array(MealSwap),
});

/** Not tied to a week: the publisher reads it to suggest recipes from what is at home. */
export const Pantry = z.strictObject({ items: z.array(PantryItem) });

export type ShoppingTick = z.infer<typeof ShoppingTick>;
export type CookedMark = z.infer<typeof CookedMark>;
export type Rating = z.infer<typeof Rating>;
export type MealSwap = z.infer<typeof MealSwap>;
export type PantryItem = z.infer<typeof PantryItem>;
export type WriteBatch = z.infer<typeof WriteBatch>;
export type WriteBatchInput = z.input<typeof WriteBatch>;
export type WriteBacks = z.infer<typeof WriteBacks>;
export type Pantry = z.infer<typeof Pantry>;
export type Photo = z.infer<typeof Photo>;
