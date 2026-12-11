import { describe, expect, it } from "vitest";
import { ACTION_WIDTH, project, releaseVelocity, rubberBand, swipeEnd } from "./swipe";

const WIDTH = 353;

describe("swipeEnd", () => {
	it("closes after a short, slow drag", () => {
		expect(swipeEnd(30, 0, WIDTH)).toBe("closed");
		expect(swipeEnd(-20, -300, WIDTH)).toBe("closed");
	});

	it("stays open once the action is more than half uncovered", () => {
		expect(swipeEnd(ACTION_WIDTH / 2 + 1, 0, WIDTH)).toBe("open");
		expect(swipeEnd(ACTION_WIDTH, 0, WIDTH)).toBe("open");
	});

	it("opens on a short flick to the right, and closes on one to the left", () => {
		expect(swipeEnd(20, 300, WIDTH)).toBe("open");
		expect(swipeEnd(ACTION_WIDTH, -400, WIDTH)).toBe("closed");
	});

	it("deletes on a long drag or a hard flick, never on a flick from rest", () => {
		expect(swipeEnd(WIDTH * 0.6, 0, WIDTH)).toBe("delete");
		expect(swipeEnd(60, 1200, WIDTH)).toBe("delete");
		expect(swipeEnd(0, 5000, WIDTH)).not.toBe("delete");
		// Dragged far, then pulled back: the cook changed his mind.
		expect(swipeEnd(WIDTH * 0.5, -900, WIDTH)).toBe("closed");
	});
});

describe("the pull past the edge", () => {
	it("projects a flick the way a scroll decelerates", () => {
		expect(project(1000)).toBeCloseTo(499, 0);
		expect(project(0)).toBe(0);
	});

	it("follows less the further it is pulled, and never passes the row's width", () => {
		const near = rubberBand(-40, WIDTH);
		const far = rubberBand(-400, WIDTH);
		expect(near).toBeGreaterThan(-40);
		expect(near).toBeLessThan(0);
		expect(far - rubberBand(-360, WIDTH)).toBeGreaterThan(near - 0);
		expect(Math.abs(rubberBand(-100_000, WIDTH))).toBeLessThan(WIDTH);
	});
});

describe("releaseVelocity", () => {
	const track = [
		{ x: 0, t: 0 },
		{ x: 12, t: 16 },
		{ x: 24, t: 32 },
	];

	it("is the speed of the last moves, in px/s", () => {
		expect(releaseVelocity(track, 40)).toBe(750);
	});

	it("is nothing once the finger has stopped, or has not moved", () => {
		expect(releaseVelocity(track, 400)).toBe(0);
		expect(releaseVelocity([], 0)).toBe(0);
		expect(releaseVelocity([{ x: 5, t: 10 }], 12)).toBe(0);
	});
});
