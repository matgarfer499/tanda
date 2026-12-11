/** The physics of swiping a pantry row: what a release means, and the pull past the edge. */

/** Where an open row rests, in px: the width of the "Eliminar" action it uncovers. */
export const ACTION_WIDTH = 112;
/** Finger travel before a touch counts as a swipe and not a tap or a scroll, in px. */
export const SLOP = 10;

/** Apple's projection of where a release at this velocity (px/s) would come to rest. */
export const project = (velocity: number, deceleration = 0.998) =>
	((velocity / 1000) * deceleration) / (1 - deceleration);

/** Past the edge the row follows less and less: there is nothing on that side. */
export const rubberBand = (overshoot: number, dimension: number, constant = 0.55) =>
	(overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));

/**
 * How fast the finger moves as it lets go, in px/s, from its last few moves (`t` in ms). A
 * finger that has stopped before lifting throws nothing, whatever speed it had on the way.
 */
export function releaseVelocity(track: { x: number; t: number }[], now: number) {
	const [first, last] = [track[0], track.at(-1)];
	if (!first || !last || last.t <= first.t || now - last.t > 100) return 0;
	return ((last.x - first.x) / (last.t - first.t)) * 1000;
}

/**
 * What letting go means, from where the row is (`x`, px to the right), how fast it moves
 * (px/s) and how wide it is. A long drag or a flick that would carry it most of the way
 * deletes; one that would rest past half of the action leaves it open; anything else closes.
 */
export function swipeEnd(x: number, velocity: number, width: number): "delete" | "open" | "closed" {
	const rest = x + project(velocity);
	if (x > width * 0.55 || (x > SLOP && velocity > 500 && rest > width * 0.75)) return "delete";
	return rest > ACTION_WIDTH / 2 ? "open" : "closed";
}
