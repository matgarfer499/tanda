/**
 * A shop receipt as the API read it from a photo, and what the cook taught the app about its
 * lines. The reading is a suggestion: nothing reaches the pantry until the cook confirms it on
 * the phone. The photo is kept only until it has been read.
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

/** The chains a ticket is read against: the ones whose range the publisher uploads. */
export const CHAINS = ["Mercadona", "Lidl"] as const;
export const Chain = z.enum(CHAINS);

/**
 * Key: chain + `key`. One product of a chain's range and what one pack of it holds, so a ticket
 * line ("TOMATE FRITO") becomes an amount (400 g). Name and pack only: no price, no nutrition.
 */
export const CatalogueProduct = z.strictObject({
	/** The publisher's own key for the product ("off:<EAN>", "web:<id>"). */
	key: z.string().trim().min(1).max(40),
	name: z.string().trim().min(1).max(120),
	pack_size: z.number().positive().max(100_000),
	pack_unit: z.enum(["g", "ml"]),
});

/** A chain's range is a few thousand products with a known pack size. */
export const MAX_CATALOGUE_PRODUCTS = 8000;

/** What `PUT /api/catalogues/<chain>` takes: the chain's whole range, replacing the last one. */
export const Catalogue = z.strictObject({
	chain: Chain,
	generated_at: timestamp,
	products: z.array(CatalogueProduct).min(1).max(MAX_CATALOGUE_PRODUCTS),
});

/** The most tickets kept at once, read or being read: one cook scans one or two a week. */
export const MAX_SCANS = 10;

/**
 * Key: `id`. A ticket sent to be read in the background. `done` carries the reading, for the
 * cook to verify; it stays until he adds it to the pantry or discards it.
 */
export const ReceiptScan = z.strictObject({
	id: z.uuid(),
	chain: Chain,
	/** When the photo was sent. */
	at: timestamp,
	status: z.enum(["reading", "done", "failed"]),
	/** Why it failed, when it did. */
	reason: z.enum(["unreadable", "exhausted", "failed"]).nullable(),
	receipt: Receipt.nullable(),
});

/** What `GET /api/receipts` answers, newest first. */
export const ReceiptScans = z.strictObject({ scans: z.array(ReceiptScan).max(MAX_SCANS) });

export type Chain = z.infer<typeof Chain>;
export type CatalogueProduct = z.infer<typeof CatalogueProduct>;
export type Catalogue = z.infer<typeof Catalogue>;
export type ReceiptScan = z.infer<typeof ReceiptScan>;
export type ReceiptScans = z.infer<typeof ReceiptScans>;
