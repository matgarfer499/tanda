/** The model's answer is untrusted input: what `readAnswer` makes of the ways it goes wrong. */
import { describe, expect, it } from "vitest";
import { MAX_RECEIPT_LINES } from "../src/contract/receipt.ts";
import { readAnswer, SAMPLE_ANSWER } from "./receipt-answer.ts";

const line = {
	raw: "TOM TRITURADO",
	name: "Tomate triturado",
	quantity: 2,
	amount: 400,
	unit: "g",
};

describe("readAnswer", () => {
	it("reads the JSON out of the prose and the code fence a model wraps it in", () => {
		const receipt = readAnswer(SAMPLE_ANSWER);
		expect(receipt?.chain).toBe("MERCADONA, S.A.");
		expect(receipt?.date).toBe("2026-01-07");
		expect(receipt?.lines).toHaveLength(8);
		expect(receipt?.lines[0]).toEqual({
			raw: "CEBOLLA MALLA",
			name: "Cebolla",
			quantity: 1,
			amount: { value: 1000, unit: "g" },
			food: true,
		});
		// "0,350" kg, written as a receipt writes it.
		expect(receipt?.lines[5]?.amount).toEqual({ value: 350, unit: "g" });
		expect(receipt?.lines[7]).toMatchObject({ food: false, amount: null });
	});

	it("takes an object as well as text", () => {
		expect(readAnswer({ chain: "Lidl", date: "2026-01-07", lines: [line] })).toEqual({
			chain: "Lidl",
			date: "2026-01-07",
			lines: [
				{
					raw: "TOM TRITURADO",
					name: "Tomate triturado",
					quantity: 2,
					amount: { value: 400, unit: "g" },
					food: true,
				},
			],
		});
	});

	it("answers null for what is not a receipt", () => {
		for (const answer of [
			"",
			"I cannot read this image.",
			"{",
			'{"chain": "Lidl"}',
			'{"lines": []}',
			'{"lines": "none"}',
			"[1, 2]",
			null,
			undefined,
			42,
			{ lines: [{ name: "no raw" }, "text", null, { raw: "   " }] },
		]) {
			expect(readAnswer(answer), JSON.stringify(answer)).toBeNull();
		}
	});

	it("keeps the whole lines of an answer cut short", () => {
		const cut = `{"chain": "Lidl", "date": "2026-01-07", "lines": [${JSON.stringify(line)}, ${JSON.stringify({ ...line, raw: "LECHE ENTERA" })}, {"raw": "YOGUR NAT`;
		const receipt = readAnswer(cut);
		expect(receipt?.chain).toBe("Lidl");
		expect(receipt?.lines.map((read) => read.raw)).toEqual(["TOM TRITURADO", "LECHE ENTERA"]);
	});

	it("drops fields of the wrong type and keeps the line", () => {
		const receipt = readAnswer({
			chain: 7,
			date: "yesterday",
			total: "12,40",
			lines: [
				{ raw: "PAN", name: ["x"], quantity: "dos", amount: "mucho", unit: "g", food: "no" },
				{ raw: "LECHE", quantity: -1, amount: 1, unit: "litros" },
				{ raw: "AGUA", quantity: "2", amount: "1,5", unit: "L", price: 0.6 },
				{ raw: "ARROZ", amount: 1e9, unit: "g" },
			],
		});
		expect(receipt).toEqual({
			chain: "",
			date: null,
			lines: [
				{ raw: "PAN", name: "", quantity: null, amount: null, food: true },
				{ raw: "LECHE", name: "", quantity: null, amount: null, food: true },
				{ raw: "AGUA", name: "", quantity: 2, amount: { value: 1500, unit: "ml" }, food: true },
				{ raw: "ARROZ", name: "", quantity: null, amount: null, food: true },
			],
		});
	});

	it("caps the number of lines and the length of every text", () => {
		const receipt = readAnswer({
			chain: "M".repeat(500),
			lines: Array.from({ length: 500 }, (_, n) => ({
				raw: `LINEA ${n} ${"X".repeat(400)}`,
				name: `\u0000<script>${"n".repeat(400)}`,
			})),
		});
		expect(receipt?.lines).toHaveLength(MAX_RECEIPT_LINES);
		expect(receipt?.chain).toHaveLength(60);
		expect(receipt?.lines[0]?.raw).toHaveLength(120);
		expect(receipt?.lines[0]?.name).toHaveLength(80);
		expect(receipt?.lines[0]?.name.startsWith("<script>")).toBe(true);
	});

	it("reads the dates a receipt prints", () => {
		const dated = (date: string) => readAnswer({ date, lines: [line] })?.date;
		expect(dated("07/01/2026")).toBe("2026-01-07");
		expect(dated("7-1-26")).toBe("2026-01-07");
		expect(dated("31/02/2026")).toBeNull();
		expect(dated("2026-13-01")).toBeNull();
	});
});
