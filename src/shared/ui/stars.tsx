/**
 * The five-star rating, as the recipe screen and the end of cook mode both take it: a radio group
 * of five buttons, each at least 44 pt, and a word under them for the value. Tapping a star
 * sets it; tapping the one already chosen changes nothing (a rating cannot be taken back, so a
 * stray tap must not clear it). The stars up to the chosen one fill in turn.
 */
import { Button } from "konsta/react";
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useRef } from "react";
import { NEUTRAL } from "./button";
import { STARS, starDelay, starName, starsLabel } from "./ratings";

/** Lucide's star (ISC). */
const STAR =
	"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";

/** Outline when open, gold when `data-on` is on the button around it (see `Stars`). */
function StarShape() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="size-9 overflow-visible fill-transparent stroke-ink2 transition-[fill,stroke,scale] duration-300 delay-(--d) ease-swell group-data-[on]/star:scale-110 group-data-[on]/star:fill-amber-400 group-data-[on]/star:stroke-amber-600 motion-reduce:delay-0"
			strokeWidth={1.75}
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d={STAR} />
		</svg>
	);
}

export function Stars({
	value,
	onChange,
	label = "Valoración del plato",
	className = "",
}: {
	/** 1 to 5, or nothing yet. */
	value: number | undefined;
	onChange: (stars: number) => void;
	label?: string;
	className?: string;
}) {
	const id = useId();
	const buttons = useRef<(HTMLButtonElement | null)[]>([]);
	// What the rating was a moment ago, for the order the stars fill in.
	const was = useRef(value ?? 0);
	const now = value ?? 0;
	const from = was.current;
	useEffect(() => {
		was.current = now;
	}, [now]);

	const choose = (stars: number) => {
		if (stars !== value) onChange(stars);
	};
	/** Arrow keys move the choice, as in any radio group. */
	const key = (event: KeyboardEvent) => {
		const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
		// From the star that has focus (nothing is chosen yet on a first visit).
		const at =
			buttons.current.indexOf(document.activeElement as HTMLButtonElement) + 1 || value || 1;
		const to =
			event.key === "Home"
				? 1
				: event.key === "End"
					? 5
					: step && Math.min(5, Math.max(1, at + step));
		if (!to) return;
		event.preventDefault();
		choose(to);
		buttons.current[to - 1]?.focus();
	};

	return (
		<div className={`flex w-full flex-col items-center gap-2 ${className}`}>
			<div
				role="radiogroup"
				aria-label={label}
				aria-describedby={id}
				className="flex w-full justify-between gap-1"
				onKeyDown={key}
			>
				{STARS.map((star) => (
					<Button
						key={star}
						tonal
						rounded
						colors={NEUTRAL}
						ref={(el: HTMLButtonElement | null) => {
							buttons.current[star - 1] = el;
						}}
						role="radio"
						aria-checked={star === value}
						aria-label={starName(star)}
						tabIndex={star === value || (value === undefined && star === 1) ? 0 : -1}
						data-on={star <= now ? "" : undefined}
						onClick={() => choose(star)}
						style={{ "--d": `${starDelay(star, from, now)}ms` } as CSSProperties}
						className="group/star h-14 min-w-0 max-w-14 flex-1 px-0"
					>
						<StarShape />
					</Button>
				))}
			</div>
			<p id={id} aria-live="polite" className="min-h-6 font-semibold text-ink text-base">
				{starsLabel(value)}
			</p>
		</div>
	);
}
