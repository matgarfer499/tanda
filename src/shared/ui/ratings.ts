/** The five-star scale of a rating, and what each value is called. No `@/` imports: Node runs it. */
export const STARS = [1, 2, 3, 4, 5] as const;

const NAMES = ["No repetir", "Flojo", "Correcto", "Bueno", "Excelente"] as const;

/** "Bueno" for 4; what to do when there is no rating yet. */
export const starsLabel = (stars: number | undefined) =>
	NAMES[(stars ?? 0) - 1] ?? "Toca una estrella";

/** The accessible name of one star: "3 de 5 estrellas" (and "1 de 5 estrellas", not "estrella"). */
export const starName = (stars: number) => `${stars} de 5 estrellas`;

/**
 * How long star `star` (1-based) waits before it fills or empties when the rating goes from
 * `from` to `to` (0 for none): the new stars fill one after another, from the first new one,
 * and the ones that go out leave from the top.
 */
export function starDelay(star: number, from: number, to: number): number {
	if (to > from) return star > from && star <= to ? (star - from - 1) * 60 : 0;
	return star > to && star <= from ? (from - star) * 40 : 0;
}
