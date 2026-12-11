import { z } from "zod";
import { Catalogue, Receipt, ReceiptAliases, ReceiptScans } from "./receipt.ts";
import { Week } from "./week.ts";
import { Pantry, WriteBacks, WriteBatch } from "./write-back.ts";

/**
 * The JSON Schema files the Python publisher validates against, keyed by file name.
 * `io: "input"` describes what a publisher may send: fields with defaults are optional.
 */
export function jsonSchemas(): Record<string, unknown> {
	const emit = (schema: z.ZodType, title: string) => ({
		title,
		...z.toJSONSchema(schema, { target: "draft-2020-12", io: "input" }),
	});
	return {
		"week.schema.json": emit(Week, "Tanda week"),
		"write-backs.schema.json": emit(WriteBacks, "Tanda write-backs"),
		"write-batch.schema.json": emit(WriteBatch, "Tanda write batch"),
		"pantry.schema.json": emit(Pantry, "Tanda pantry"),
		"receipt.schema.json": emit(Receipt, "Tanda receipt"),
		"receipt-aliases.schema.json": emit(ReceiptAliases, "Tanda receipt aliases"),
		"receipt-scans.schema.json": emit(ReceiptScans, "Tanda receipt scans"),
		"catalogue.schema.json": emit(Catalogue, "Tanda chain catalogue"),
	};
}

export function serialise(schema: unknown): string {
	return `${JSON.stringify(schema, null, "\t")}\n`;
}
