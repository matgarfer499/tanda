/** Words the screens print around numbers and names. No `@/` imports: Node runs it directly. */
const NBSP = " ";

/** "3 productos", "1 producto": the number and its noun held together. */
export const plural = (n: number, one: string, many: string) =>
	`${n}${NBSP}${n === 1 ? one : many}`;

/** "1 ración", "6 raciones". */
export const servingsLabel = (n: number) => plural(n, "ración", "raciones");

/** "Lentejas estofadas" read after other words: the name starts lowercase. */
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
