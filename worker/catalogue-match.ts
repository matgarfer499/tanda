/**
 * Ticket lines to amounts, against a chain's catalogue (`catalogue.ts`). The matching is a port of the coach's `coach/supermarkets/match.py`: a ticket word matches a
 * product word exactly (singular or plural), as a prefix ("TOM" tomate) or as an abbreviation
 * that keeps the first letter and the order ("PCHG" pechuga). Pure, so it is tested in Node.
 */
import type { CatalogueProduct, Chain, Receipt } from "../src/contract/receipt.ts";

// Thresholds and weights as in match.py, where they are tuned on the real Mercadona range.
const MATCH_MIN = 0.6;
const AMBIGUOUS_MARGIN = 0.05;
const FULL_WORD_LETTERS = 3;
const [EXACT, PREFIX, SHORT_PREFIX, ABBREVIATION] = [1, 0.85, 0.6, 0.7];
const [EXTRA_PENALTY, EXTRA_MAX, BONUS] = [0.06, 5, 0.05];
const STOPWORDS = new Set("de del la las el los en con y al a para por un una".split(" "));
const PACK_WORDS = new Set(
	(
		"pack brick bricks botella botellas bote lata latas tarro bandeja paquete bolsa caja malla " +
		"garrafa sobre sobres granel pieza piezas racimo docena aprox x g gr kg mg ml cl l ud uds " +
		"unidad unidades hacendado deliplus bosque verde milbona"
	).split(" "),
);
const isDigits = (word: string) => /^[0-9]+$/.test(word);

/** Folded words, split at punctuation and between letters and digits, without stopwords. */
export function words(text: string): string[] {
	const folded = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
	return (folded.match(/[a-z]+|[0-9]+/g) ?? []).filter((word) => !STOPWORDS.has(word));
}

function wordScore(word: string, other: string): number {
	if (word === other || word.replace(/s$/, "") === other.replace(/s$/, "")) return EXACT;
	if (
		(word.endsWith("es") && word.slice(0, -2) === other) ||
		(other.endsWith("es") && other.slice(0, -2) === word)
	)
		return EXACT;
	if (other.startsWith(word)) return word.length >= FULL_WORD_LETTERS ? PREFIX : SHORT_PREFIX;
	if (word.length >= FULL_WORD_LETTERS && word[0] === other[0] && other.length > word.length) {
		let at = 0;
		for (const letter of word) {
			at = other.indexOf(letter, at) + 1;
			if (at === 0) return 0;
		}
		return ABBREVIATION;
	}
	return 0;
}

type Indexed = { product: CatalogueProduct; words: string[]; identity: string[]; head: string };

function index(products: CatalogueProduct[]): Indexed[] {
	return products.map((product) => {
		const names = words(product.name);
		const identity: string[] = [];
		let previous = "";
		for (const word of names) {
			// "pack 6", "x 6": the number belongs to the pack word.
			const packNumber = isDigits(word) && PACK_WORDS.has(previous);
			if (!PACK_WORDS.has(word) && !packNumber) identity.push(word);
			previous = PACK_WORDS.has(word) ? word : "";
		}
		return { product, words: names, identity, head: identity.find((w) => !isDigits(w)) ?? "" };
	});
}

type Scorer = (word: string, other: string) => number;

function score(query: string[], item: Indexed, wordScore: Scorer): number {
	const text = query.filter((word) => !isDigits(word));
	const numbers = query.filter(isDigits);
	if (!text.length) return 0;
	const free = [...item.words];
	let [total, weights, firstHit] = [0, 0, ""];
	for (let i = 0; i < text.length; ) {
		let [best, bestAt, used] = [0, -1, 1];
		const word = text[i] ?? "";
		const joined = word + (text[i + 1] ?? "");
		free.forEach((other, at) => {
			if (isDigits(other)) return;
			const one = wordScore(word, other);
			if (one > best) [best, bestAt, used] = [one, at, 1];
			// Two ticket words may abbreviate one product word ("SEMI DESN").
			if (i + 1 < text.length && other.startsWith(joined)) {
				const two = wordScore(joined, other);
				if (two >= best) [best, bestAt, used] = [two, at, 2];
			}
		});
		const weight =
			text.slice(i, i + used).reduce((sum, w) => sum + Math.min(w.length, FULL_WORD_LETTERS), 0) /
			FULL_WORD_LETTERS;
		weights += weight;
		if (bestAt >= 0) {
			if (i === 0) firstHit = free[bestAt] ?? "";
			free.splice(bestAt, 1);
		}
		total += weight * best;
		i += used;
	}
	let result = total / weights;
	if (result === 0) return 0;
	const extra = item.identity.filter((w) => free.includes(w) && !isDigits(w)).length;
	result -= EXTRA_PENALTY * Math.min(extra, EXTRA_MAX);
	if (numbers.some((n) => free.includes(n))) result += BONUS;
	if (firstHit && firstHit === item.head) result += BONUS;
	return Math.max(0, result);
}

/**
 * Finds the product a ticket line is, or null when none is clear enough to give its pack. Only
 * products holding a word that the line's first word matches are scored: a whole range per line
 * would not fit the free plan's 10 ms of CPU time.
 */
export function matcher(
	products: CatalogueProduct[],
): (query: string[]) => CatalogueProduct | null {
	const byWord = new Map<string, Indexed[]>();
	for (const item of index(products)) {
		for (const word of new Set(item.words)) {
			// Pushed, not copied: "hacendado" alone is in thousands of products.
			const list = byWord.get(word);
			if (list) list.push(item);
			else byWord.set(word, [item]);
		}
	}
	const vocabulary = [...byWord.keys()];
	// The same ticket word meets the same product word in many products: worked out once.
	const known = new Map<string, number>();
	const memo: Scorer = (word, other) => {
		const key = `${word} ${other}`;
		const found = known.get(key) ?? wordScore(word, other);
		known.set(key, found);
		return found;
	};
	return (query) => {
		const head = query.find((word) => !isDigits(word));
		if (!head) return null;
		const candidates = new Set<Indexed>();
		for (const word of vocabulary) {
			if (word[0] !== head[0] || !memo(head, word)) continue;
			for (const item of byWord.get(word) ?? []) candidates.add(item);
		}
		const found = [...candidates]
			.map((item) => ({ item, score: score(query, item, memo) }))
			.filter((one) => one.score >= MATCH_MIN)
			.sort((a, b) => b.score - a.score || a.item.words.length - b.item.words.length);
		const [best] = found;
		if (!best) return null;
		const close = found.filter((one) => best.score - one.score < AMBIGUOUS_MARGIN - 1e-9);
		// Two products as likely as each other: their pack only counts when they share it.
		const same = close.every(
			({ item }) =>
				item.product.pack_size === best.item.product.pack_size &&
				item.product.pack_unit === best.item.product.pack_unit,
		);
		return same ? best.item.product : null;
	};
}

/**
 * The receipt with each line the ticket gives no amount for filled from the chain's range: what
 * one pack holds. What the ticket prints (a weight, "400G") stays as it is.
 */
export function withPacks(receipt: Receipt, chain: Chain, products: CatalogueProduct[]): Receipt {
	const match = matcher(products);
	return {
		...receipt,
		chain,
		lines: receipt.lines.map((line) => {
			if (line.amount || !line.food) return line;
			const product = match(words(line.raw)) ?? (line.name ? match(words(line.name)) : null);
			return product
				? { ...line, amount: { value: product.pack_size, unit: product.pack_unit } }
				: line;
		}),
	};
}
