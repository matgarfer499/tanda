/**
 * A shop receipt as the API read it from a photo, and what the cook taught the app about its
 * lines. The reading is a suggestion: nothing reaches the pantry until the cook confirms it on
 * the phone. The photo itself is never stored.
 */
import { z } from "zod";
import { Amount, id, isoDate, timestamp } from "./week.ts";

/** The most lines one receipt gives: a very long shop is 60 or so. */
export const MAX_RECEIPT_LINES = 80;

const unit = Amount.shape.unit;

export const ReceiptLine = z.strictObject({
	/** The product text as printed, without price or count: "TOM TRITURADO 400G". */
	raw: z.string().trim().min(1).max(120),
	/** The reader's guess at a plain name ("Tomate triturado"), or "". */
	name: z.string().trim().max(80).default(""),
	/** How many of it were bought, when the receipt says. */
	quantity: z.number().positive().max(999).nullable().default(null),
	/** What one of them holds, when the receipt says: 400 g, 1000 ml, 485 g weighed. */
	amount: z.strictObject({ value: z.number().positive(), unit }).nullable().default(null),
	/** False for what is not food (bags, cleaning): the phone leaves those lines unticked. */
	food: z.boolean().default(true),
});

/** What `POST /api/receipts` answers. */
export const Receipt = z.strictObject({
	/** The shop's name as the receipt prints it ("MERCADONA, S.A."), or "" when it was not read. */
	chain: z.string().trim().max(60).default(""),
	date: isoDate.nullable().default(null),
	lines: z.array(ReceiptLine).min(1).max(MAX_RECEIPT_LINES),
});

/**
 * Key: chain + raw. What a receipt line means, as the cook corrected it: the next receipt with
 * the same text comes filled in. `raw` is the line's text normalised (lowercase, no accents,
 * single spaces); `chain` is the shop as the cook confirmed it ("Mercadona"), "" when it is
 * none he knows, and counts without regard to case.
 */
export const ReceiptAlias = z.strictObject({
	chain: z.string().trim().max(60),
	raw: z.string().trim().min(1).max(120),
	/** The product the line is, or null when the cook left the line out: it is not food for him. */
	product: z
		.strictObject({
			food_id: id,
			name: z.string().trim().min(1).max(80),
			section: z.string().trim().max(80).default(""),
			unit,
			/** What one of them holds, in `unit`; null when the cook gave no amount. */
			amount: z.number().positive().nullable().default(null),
		})
		.nullable(),
	at: timestamp,
});

/** What `GET /api/receipt-aliases` answers and `POST /api/receipt-aliases` takes. */
export const ReceiptAliases = z.strictObject({ aliases: z.array(ReceiptAlias).max(500) });

export type ReceiptLine = z.infer<typeof ReceiptLine>;
export type Receipt = z.infer<typeof Receipt>;
export type ReceiptAlias = z.infer<typeof ReceiptAlias>;
export type ReceiptAliases = z.infer<typeof ReceiptAliases>;
