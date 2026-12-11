import { motion } from "motion/react";
import { tv } from "tailwind-variants";
import type { ShoppingItem } from "@/contract/week";
import { CheckMark } from "@/shared/ui/check";
import { lineAmount } from "./lines";

/** Where a bought line goes on "Finalizar compra": its offset from where it stands. */
export type Flight = Record<string, { x: number; y: number; delay: number }>;

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;

// A ticked line is struck at once and dims: opacity is all that animates.
const name = tv({
	base: "min-w-0 flex-1 font-semibold text-[1.0625rem] leading-snug transition-opacity duration-200 ease-out [text-wrap:pretty]",
	variants: { ticked: { true: "line-through decoration-2 opacity-60", false: "" } },
});

/**
 * The tick: the mark gives under the finger the moment it lands, and its check swells in as the
 * line is ticked. Transitions on transform, so a second tap turns them round. Konsta's empty ring
 * is too faint on the card to read as a control: it takes the ink of the amounts.
 */
const mark = tv({
	base: "transition-transform duration-200 ease-swell group-active:scale-85 [&_svg]:transition-transform [&_svg]:duration-200 [&_svg]:ease-swell",
	variants: { ticked: { true: "", false: "[&>i]:border-ink2 [&_svg]:scale-50" } },
});

type RowProps = { line: ShoppingItem; ticked: boolean; onTick: (checked: boolean) => void };

/**
 * One line of the list. The whole row is the checkbox, named with the line and its amount.
 */
export function LineRow({ line, ticked, onTick }: RowProps) {
	const amount = lineAmount(line);
	return (
		<motion.li
			layout="position"
			data-line={line.id}
			className="relative first:rounded-t-card last:rounded-b-card [&:not(:first-child)]:border-line [&:not(:first-child)]:border-t"
			initial={{ opacity: 0, scale: 0.96 }}
			animate={{ opacity: 1, scale: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
			variants={{
				out: (flight: Flight | null) => {
					const f = flight?.[line.id];
					return f
						? {
								x: f.x,
								y: f.y,
								scale: 0.94,
								opacity: 0,
								// Not tappable on the way out: a tick now would bring a bought line back.
								pointerEvents: "none",
								transition: { duration: 0.3, delay: f.delay, ease: EASE_IN_OUT },
							}
						: {
								opacity: 0,
								scale: 0.96,
								pointerEvents: "none",
								transition: { duration: 0.18, ease: EASE_OUT },
							};
				},
			}}
			exit="out"
			style={{ zIndex: 1 }}
		>
			{/* biome-ignore lint/a11y/useSemanticElements: a native checkbox cannot hold the mark and the words, and the app draws no bare ones */}
			<button
				type="button"
				role="checkbox"
				aria-checked={ticked}
				aria-label={amount ? `${line.line}, ${amount}` : line.line}
				className="press group flex min-h-14 w-full items-center gap-3 rounded-[inherit] px-4 py-2 text-left"
				onClick={() => onTick(!ticked)}
			>
				<CheckMark checked={ticked} className={mark({ ticked })} />
				<span className={name({ ticked })}>{line.line}</span>
				{amount ? <span className="shrink-0 text-ink2 tabular-nums">{amount}</span> : null}
			</button>
		</motion.li>
	);
}
