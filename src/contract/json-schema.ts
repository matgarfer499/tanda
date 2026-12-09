import { z } from "zod";
import { Week } from "./week.ts";
import { CookedMark, Rating, ShoppingTick, WriteBacks } from "./write-back.ts";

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
		"shopping-tick.schema.json": emit(ShoppingTick, "Tanda shopping tick"),
		"cooked-mark.schema.json": emit(CookedMark, "Tanda cooked mark"),
		"rating.schema.json": emit(Rating, "Tanda rating"),
	};
}

export function serialise(schema: unknown): string {
	return `${JSON.stringify(schema, null, "\t")}\n`;
}
