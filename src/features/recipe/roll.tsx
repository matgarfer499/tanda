import type { CSSProperties } from "react";
import "./recipe.css";

/**
 * A figure that rolls when its text changes: `dir` 1 comes in from below, -1 from above. The
 * keyed span remounts with the new text, so an unchanged figure never replays.
 */
export function Roll({ text, dir }: { text: string; dir: 1 | -1 }) {
	return (
		<span className="inline-block overflow-hidden py-0.5 align-bottom">
			<span
				key={text}
				className="recipe-roll"
				style={{ "--roll": `${dir * 60}%` } as CSSProperties}
			>
				{text}
			</span>
		</span>
	);
}
