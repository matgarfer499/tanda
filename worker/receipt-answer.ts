/**
 * What a reader answers about a receipt photo, made safe. The answer is untrusted input: it
 * only reaches the phone through `readAnswer`. Pure, so it is tested without workerd.
 */
import { MAX_RECEIPT_LINES, Receipt } from "../src/contract/receipt.ts";
import { isoDate } from "../src/contract/week.ts";

/**
 * What the stand-in reader answers, in the model's own shape and manners (prose around the
 * JSON): a synthetic receipt for `wrangler dev` and the tests, which cannot call Workers AI.
 */
export const SAMPLE_ANSWER = `Here is the receipt:
\`\`\`json
${JSON.stringify({
	chain: "MERCADONA, S.A.",
	date: "07/01/2026",
	lines: [
		{ raw: "CEBOLLA MALLA", name: "Cebolla", quantity: 1, amount: 1, unit: "kg", food: true },
		{
			raw: "LENTEJA PARD",
			name: "Lenteja pardina",
			quantity: 2,
			amount: 500,
			unit: "g",
			food: true,
		},
		{ raw: "HUEVOS L DOCENA", name: "Huevos", quantity: 1, amount: null, unit: null, food: true },
		{
			raw: "YOGUR NATURAL X6",
			name: "Yogur natural",
			quantity: 1,
			amount: null,
			unit: null,
			food: true,
		},
		{
			raw: "JAMON CURADO LONCH",
			name: "Jamón curado en lonchas",
			quantity: 1,
			amount: 120,
			unit: "g",
			food: true,
		},
		{ raw: "CEBOLLA", name: "Cebolla", quantity: null, amount: "0,350", unit: "kg", food: true },
		{
			raw: "LAVAVAJILLAS LIMON",
			name: "Lavavajillas",
			quantity: 1,
			amount: 650,
			unit: "ml",
			food: false,
		},
		{ raw: "BOLSA PLASTICO", name: "Bolsa", quantity: 1, amount: null, unit: null, food: false },
	],
})}
\`\`\``;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** The JSON in a model's text: whole when it parses, else every complete line object in it. */
function parseLoose(text: string): unknown {
	const [start, end] = [text.indexOf("{"), text.lastIndexOf("}")];
	if (start < 0) return null;
	try {
		return JSON.parse(text.slice(start, end + 1));
	} catch {
		// Cut short by the token limit, or broken halfway: the lines that are whole still count.
	}
	const at = text.indexOf('"lines"');
	if (at < 0) return null;
	const lines = [...text.slice(at).matchAll(/\{[^{}]*\}/g)].flatMap((match) => {
		try {
			return [JSON.parse(match[0]) as unknown];
		} catch {
			return [];
		}
	});
	const field = (name: string) =>
		new RegExp(`"${name}"\\s*:\\s*"([^"\\\\]*)"`).exec(text.slice(0, at))?.[1];
	return { chain: field("chain"), date: field("date"), lines };
}

const text = (value: unknown, max: number) =>
	typeof value === "string"
		? value
				// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what is being removed
				.replace(/[\u0000-\u001f\u007f\s]+/g, " ")
				.trim()
				.slice(0, max)
				.trim()
		: "";

const positive = (value: unknown, max: number): number | null => {
	const number = typeof value === "string" ? Number(value.trim().replace(",", ".")) : value;
	return typeof number === "number" && Number.isFinite(number) && number > 0 && number <= max
		? number
		: null;
};

/** The units a receipt prints, as the contract's three: [unit, how many of it one is]. */
const UNITS: Record<string, ["g" | "ml" | "unit", number]> = {
	g: ["g", 1],
	gr: ["g", 1],
	kg: ["g", 1000],
	ml: ["ml", 1],
	cl: ["ml", 10],
	l: ["ml", 1000],
	unit: ["unit", 1],
	ud: ["unit", 1],
	uds: ["unit", 1],
	u: ["unit", 1],
};

function date(value: unknown): string | null {
	const written = text(value, 10);
	const spanish = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(written);
	const iso = spanish
		? `${spanish[3]?.padStart(4, "20")}-${spanish[2]?.padStart(2, "0")}-${spanish[1]?.padStart(2, "0")}`
		: written;
	return isoDate.safeParse(iso).success ? iso : null;
}

/**
 * The reader's answer as a `Receipt`, or null when there is nothing to use. Takes the model's
 * text or object, with prose around it, cut short, or with fields of the wrong type: what does
 * not fit is dropped line by line and field by field, and lengths and counts are capped.
 */
export function readAnswer(answer: unknown): Receipt | null {
	const data = typeof answer === "string" ? parseLoose(answer) : answer;
	if (!isRecord(data) || !Array.isArray(data.lines)) return null;
	const lines = [];
	for (const line of data.lines) {
		if (lines.length === MAX_RECEIPT_LINES) break;
		if (!isRecord(line)) continue;
		const raw = text(line.raw, 120);
		if (!raw) continue;
		const unit = UNITS[text(line.unit, 5).toLowerCase()];
		const value = positive(line.amount, 100_000);
		lines.push({
			raw,
			name: text(line.name, 80),
			quantity: positive(line.quantity, 999),
			amount: unit && value !== null ? { value: value * unit[1], unit: unit[0] } : null,
			food: line.food !== false,
		});
	}
	const receipt = Receipt.safeParse({ chain: text(data.chain, 60), date: date(data.date), lines });
	return receipt.success ? receipt.data : null;
}
