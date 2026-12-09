/**
 * What the phone writes back. Each write sets a state ("this line is ticked"), it does not
 * toggle, so a write replayed by the offline queue is harmless.
 */
import { z } from "zod";
import { id, isoDate } from "./week.ts";

/** The same scale as `coach tastes rate`. */
export const RatingValue = z.enum(["loved", "liked", "disliked", "never_again"]);

export const ShoppingTick = z.strictObject({
	week_id: isoDate,
	item: id,
	checked: z.boolean(),
	at: z.iso.datetime(),
});

export const CookedMark = z.strictObject({
	week_id: isoDate,
	meal: id,
	recipe: id,
	cooked: z.boolean(),
	at: z.iso.datetime(),
});

export const Rating = z.strictObject({
	week_id: isoDate,
	recipe: id,
	rating: RatingValue,
	note: z.string().trim().max(500).default(""),
	/** The day the dish was eaten. */
	date: isoDate,
	at: z.iso.datetime(),
});

/** What the publisher pulls to feed ratings and "cooked" back into the coach. */
export const WriteBacks = z.strictObject({
	week_id: isoDate,
	ticks: z.array(ShoppingTick),
	cooked: z.array(CookedMark),
	ratings: z.array(Rating),
});

export type ShoppingTick = z.infer<typeof ShoppingTick>;
export type CookedMark = z.infer<typeof CookedMark>;
export type Rating = z.infer<typeof Rating>;
export type WriteBacks = z.infer<typeof WriteBacks>;
