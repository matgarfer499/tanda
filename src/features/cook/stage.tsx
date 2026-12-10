import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { CSSProperties } from "react";
import type { Step } from "@/contract/week";
import { Vessel } from "@/shared/icons";
import { heatLevel, heatWords, onHob, utensilName } from "./step-view.ts";

/** Which way the cook went: 1 to a later step, -1 to an earlier one. */
export type Direction = 1 | -1;

/** Five bars of fire. Each lights a beat after the one before it, so a change reads as a climb. */
function Pips({ level }: { level: number }) {
	return (
		<span aria-label={`Nivel ${level} de 5`} className="mt-1.5 flex gap-1.5" role="img">
			{[1, 2, 3, 4, 5].map((n) => (
				<i
					className="cook-pip h-2 w-7 rounded-full"
					data-on={n <= level ? "" : undefined}
					key={n}
					style={{ "--n": n } as CSSProperties}
				/>
			))}
		</span>
	);
}

/**
 * The utensil the food is in and the heat it is at, drawn and alive. It stays while the pages
 * slide under it, and changes with the step: a new utensil comes in from the side the cook is
 * heading to while the old one leaves the other way, and the same utensil keeps its place while
 * its flames grow or shrink.
 */
export function Stage({
	step,
	hot,
	direction,
}: {
	step: Step;
	hot: boolean;
	direction: Direction;
}) {
	const reduce = useReducedMotion();
	const words = heatWords(step);
	const level = heatLevel(step);
	const hob = onHob(step) && step.heat !== undefined;
	const shift = reduce ? 0 : 22;
	const swap = {
		initial: { opacity: 0, x: direction * shift, scale: reduce ? 1 : 0.88 },
		animate: { opacity: 1, x: 0, scale: 1 },
		exit: { opacity: 0, x: -direction * shift, scale: reduce ? 1 : 0.88 },
	};
	// Reduced motion swaps in place: no slide, no scale, and nothing left to finish.
	const spring = reduce
		? { duration: 0 }
		: ({ type: "spring", duration: 0.45, bounce: 0.12 } as const);
	return (
		<section
			aria-label="Utensilio y fuego"
			className="glass mx-5 flex h-[5.75rem] shrink-0 items-center gap-3 rounded-card px-4"
		>
			<div className="relative h-14 w-[5.25rem] shrink-0 text-ink">
				<AnimatePresence custom={direction} initial={false} mode="popLayout">
					<motion.div
						{...swap}
						className="absolute inset-0 grid place-items-center"
						key={step.utensil}
						transition={spring}
					>
						<Vessel hot={hot} level={level} size={80} utensil={step.utensil} />
					</motion.div>
				</AnimatePresence>
			</div>
			<div className="relative min-w-0 flex-1">
				<p className="truncate font-semibold text-ink2 text-sm">{utensilName(step)}</p>
				<AnimatePresence initial={false} mode="popLayout">
					<motion.p
						animate={{ opacity: 1, y: 0 }}
						className="font-bold text-lg leading-tight"
						exit={{ opacity: 0, y: reduce ? 0 : -8 }}
						initial={{ opacity: 0, y: reduce ? 0 : 8 }}
						key={words}
						transition={reduce ? { duration: 0 } : { duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
					>
						{words}
					</motion.p>
				</AnimatePresence>
				{hob ? <Pips level={level} /> : null}
			</div>
		</section>
	);
}
