/**
 * From a read receipt to what the cook reviews: which shop it is, which product each line is
 * (a remembered correction first, else a forgiving match against the products the app knows,
 * else the reader's own name), and what confirming it writes. Suggestions only: nothing here
 * touches the pantry.
 */
import type { Receipt, ReceiptAlias } from "@/contract/receipt";
import type { Week } from "@/contract/week";
import type { Stock, Unit } from "./stock";
import { addTo, type Known, knownProducts, parseAmount, plain, resolveProduct } from "./stock";

/** The chains a receipt is offered as, before the ones the week and the aliases name. */
export const CHAINS = [
	"Mercadona",
	"Lidl",
	"Carrefour",
	"Aldi",
	"Dia",
	"Consum",
	"Alcampo",
	"Eroski",
	"El Corte Inglés",
];

/** A receipt line's text as aliases key on it: lowercase, no accents, single spaces. */
export const lineKey = (raw: string) =>
	plain(raw)
		.replace(/[^a-z0-9]+/g, " ")
		.trim()
		.slice(0, 120)
		.trim();

/** The chains to choose from: the usual ones, then any other the week or an alias names. */
export function chainOptions(week: Week, aliases: ReceiptAlias[], printed = ""): string[] {
	const named = [...week.shopping.map((line) => line.chain), ...aliases.map((a) => a.chain)];
	const all = [...CHAINS, ...named];
	const read = printed.trim().slice(0, 60);
	if (read && !chainOf(read, all)) all.push(read);
	const seen = new Set<string>();
	return all.filter((chain) => {
		const key = lineKey(chain);
		return key && !seen.has(key) && Boolean(seen.add(key));
	});
}

/** The chain a receipt's header names ("MERCADONA, S.A." is Mercadona), or "" when none. */
export function chainOf(printed: string, chains: string[]): string {
	const header = ` ${lineKey(printed)} `;
	return chains.find((chain) => header.includes(` ${lineKey(chain)} `)) ?? "";
}

/** A product a line can be, with the chain the week buys it at, when it says. */
export type Product = Known & { chain?: string };

/** Every product the app knows: the week's, the pantry's and the ones aliases taught it. */
export function products(week: Week, pantry: Stock[], aliases: ReceiptAlias[]): Product[] {
	const chain = new Map(week.shopping.map((line) => [line.food_id, line.chain]));
	const known: Product[] = knownProducts(week, pantry).map((item) => {
		const at = chain.get(item.food_id);
		return at ? { ...item, chain: at } : item;
	});
	const ids = new Set(known.map((item) => item.food_id));
	for (const { product, chain: at } of aliases) {
		if (!product || ids.has(product.food_id)) continue;
		ids.add(product.food_id);
		const { food_id, name, section, unit } = product;
		known.push({ food_id, name, section, unit, ...(at ? { chain: at } : {}) });
	}
	return known;
}

/** The least score for a product to be suggested: below it the field stays empty. */
export const MATCH_MIN = 0.6;
/** Two products closer than this are a coin toss, and no suggestion is better than a wrong one. */
const AMBIGUOUS = 0.05;
/** What being sold by the receipt's chain adds when ranking: more than `AMBIGUOUS`, so it breaks ties. */
const SAME_CHAIN = 0.06;
const STOPWORDS = new Set("de del la las el los en con y al a para por un una".split(" "));
/** Pack and format words: not part of what a product is. */
const PACK_WORDS = new Set(
	"pack brick botella bote lata tarro bandeja paquete bolsa caja malla garrafa granel pieza docena aprox x g gr kg ml cl l ud uds unidad unidades".split(
		" ",
	),
);

/** The words that say what a product is: no accents, articles, numbers or pack words. */
export const words = (text: string) =>
	(plain(text).match(/[a-z]+/g) ?? []).filter((w) => !STOPWORDS.has(w) && !PACK_WORDS.has(w));

/** How well a receipt word stands for a product word: equal, a prefix, or an abbreviation of it. */
function wordScore(word: string, other: string): number {
	// "huevos" is huevo, "limones" is limon (accents are gone already).
	const forms = (w: string) => [w, w.replace(/s$/, ""), w.replace(/es$/, "")];
	if (forms(word).some((form) => forms(other).includes(form))) return 1;
	if (other.startsWith(word)) return word.length >= 3 ? 0.85 : 0.6;
	// "PCHG" for pechuga: the first letter and the letters' order are kept.
	if (word.length >= 3 && word[0] === other[0] && other.length > word.length) {
		let at = 0;
		for (const letter of other) if (letter === word[at]) at++;
		if (at === word.length) return 0.7;
	}
	return 0;
}

/**
 * How well a receipt text names a product, 0 to about 1. Each receipt word finds its best
 * product word (a short word counts less); product words left over cost a little, so the
 * plainest product wins; starting with the same word adds a little.
 */
export function score(raw: string, product: string): number {
	const query = words(raw);
	const free = words(product);
	const head = free[0];
	if (!query.length || !head) return 0;
	let total = 0;
	let weights = 0;
	let headHit = false;
	query.forEach((word, index) => {
		let best = 0;
		let at = -1;
		free.forEach((other, position) => {
			const found = wordScore(word, other);
			if (found > best) [best, at] = [found, position];
		});
		const weight = Math.min(word.length, 3) / 3;
		weights += weight;
		total += weight * best;
		if (at < 0) return;
		if (index === 0 && free[at] === head) headHit = true;
		// Each product word answers one receipt word.
		free.splice(at, 1);
	});
	if (total === 0) return 0;
	return Math.max(0, total / weights - 0.06 * Math.min(free.length, 5) + (headHit ? 0.05 : 0));
}

/**
 * The known product a line most likely is, by any of its texts (what is printed, what the
 * reader made of it), or null when none is sure enough or two are as likely. Products of the
 * receipt's chain go first.
 */
export function matchProduct(texts: string[], known: Product[], chain: string): Product | null {
	const shop = lineKey(chain);
	const ranked = known
		.map((product) => {
			const best = Math.max(...texts.map((text) => score(text, product.name)));
			const here = shop !== "" && lineKey(product.chain ?? "") === shop;
			return { product, best, rank: best + (here ? SAME_CHAIN : 0) };
		})
		.filter((candidate) => candidate.best >= MATCH_MIN)
		.sort((a, b) => b.rank - a.rank);
	const [first, second] = ranked;
	if (!first || (second && first.rank - second.rank < AMBIGUOUS)) return null;
	return first.product;
}

/** One line of the review: what the cook sees and edits. */
export type Row = {
	/** The text as printed, and as aliases key on it. */
	raw: string;
	key: string;
	/** How many the receipt says were bought: what an alias's amount per item is counted by. */
	quantity: number;
	/** The product, as text: a known one's name or a new one. "" when nothing was sure. */
	name: string;
	/** The amount, as typed. "" when neither the receipt nor an alias gave one. */
	amount: string;
	unit: Unit;
	include: boolean;
	/** Filled from something the cook taught the app before. */
	remembered: boolean;
};

const typed = (value: number) => String(Math.round(value * 1000) / 1000).replace(".", ",");

/** The alias of a line: this chain's first, else the latest any chain has for the same text. */
export function aliasFor(aliases: ReceiptAlias[], chain: string, key: string) {
	const same = aliases.filter((alias) => alias.raw === key);
	const shop = lineKey(chain);
	return (
		same.find((alias) => lineKey(alias.chain) === shop) ??
		same.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]
	);
}

/** The review a receipt starts as: every line with what is known or guessed about it. */
export function draft(
	receipt: Receipt,
	aliases: ReceiptAlias[],
	known: Product[],
	chain: string,
): Row[] {
	return receipt.lines.map((line) => {
		const key = lineKey(line.raw);
		const quantity = line.quantity ?? 1;
		const alias = key ? aliasFor(aliases, chain, key) : undefined;
		const taught = alias?.product;
		const match = taught ? null : matchProduct([line.raw, line.name], known, chain);
		const unit = taught?.unit ?? line.amount?.unit ?? match?.unit ?? "g";
		// What the receipt prints wins; else what one held last time; else a count of units.
		const value =
			line.amount?.unit === unit
				? line.amount.value * quantity
				: taught?.amount
					? taught.amount * quantity
					: unit === "unit" && line.quantity
						? line.quantity
						: null;
		return {
			raw: line.raw,
			key,
			quantity,
			name: taught?.name ?? match?.name ?? line.name,
			amount: value === null ? "" : typed(value),
			unit,
			include: alias ? taught !== null : line.food,
			remembered: Boolean(alias),
		};
	});
}

/** A row that goes to the pantry on confirming: ticked, with a product and an amount. */
export const complete = (row: Row) =>
	row.include && row.name.trim() !== "" && parseAmount(row.amount) !== null;

/**
 * What confirming the review writes. `items`: the pantry lines to set, each on top of what is
 * at home and of the other rows of the same product. `aliases`: what every line turned out to
 * be (or that it was left out), for the next receipt.
 */
export function confirm(
	rows: Row[],
	known: Product[],
	pantry: Stock[],
	chain: string,
	at: string,
): { items: Stock[]; aliases: ReceiptAlias[] } {
	const items = new Map<string, Stock>();
	const aliases = new Map<string, ReceiptAlias>();
	for (const row of rows) {
		const product = row.include ? resolveProduct(known, row.name) : null;
		const value = parseAmount(row.amount);
		if (product && value !== null) {
			const home = [...items.values(), ...pantry];
			const item = addTo(home, known, product, { value, unit: row.unit });
			items.set(`${item.food_id}/${item.amount.unit}`, item);
		}
		if (!row.key || (row.include && !product)) continue;
		const section = known.find((item) => item.food_id === product?.food_id)?.section ?? "";
		// Within the contract's limits: the week's own texts have none, and one field too long
		// would have the whole batch of aliases refused.
		aliases.set(row.key, {
			chain: chain.trim().slice(0, 60).trim(),
			raw: row.key,
			product: product && {
				food_id: product.food_id,
				name: product.name.trim().slice(0, 80).trim(),
				section: section.trim().slice(0, 80).trim(),
				unit: row.unit,
				amount: value === null ? null : Math.round((value / row.quantity) * 1000) / 1000 || null,
			},
			at,
		});
	}
	return { items: [...items.values()], aliases: [...aliases.values()] };
}

/**
 * The week's shopping lines a confirmed ticket bought: their food came home and they are not
 * ticked yet. Ticking them takes them off what is still to buy (the icon's number, "Quedan").
 */
export function boughtLines(
	shopping: Week["shopping"],
	foods: string[],
	tick: (item: string) => { checked: boolean } | undefined,
): string[] {
	const came = new Set(foods);
	return shopping
		.filter((line) => came.has(line.food_id) && !tick(line.id)?.checked)
		.map((line) => line.id);
}
