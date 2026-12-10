import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import type { Day } from "@/contract/week";
import { plain } from "./meals";

type DayTotalsProps = {
	totals: Day["totals"];
	targets: Day["totals"];
	/** The cook swapped a meal of this day: the published totals no longer describe it. */
	swapped: boolean;
	className?: string;
};

/**
 * The day's kcal and protein against the targets, as published; after a swap the numbers are
 * gone and the line says the coach recalculates them. No number is computed here.
 */
export function DayTotals({ totals, targets, swapped, className = "" }: DayTotalsProps) {
	const reduce = useReducedMotion();
	// The screen's own entrance carries the first line; a line that changes fades in on its own.
	const shown = useRef(false);
	useEffect(() => {
		shown.current = true;
	}, []);
	return (
		<motion.p
			key={swapped ? "moved" : "totals"}
			initial={shown.current ? { opacity: 0, y: reduce ? 0 : 6 } : false}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
			className={`text-ink2 text-sm ${className}`}
		>
			{swapped ? (
				"Has cambiado comidas de este día. El coach recalcula las calorías en la próxima publicación."
			) : (
				<span className="flex flex-wrap gap-x-3">
					<span>
						<b className="font-semibold text-ink">{plain(totals.kcal)}</b>
						{`\u00a0kcal de ${plain(targets.kcal)}`}
					</span>
					<span>
						<b className="font-semibold text-ink">{plain(totals.protein_g)}</b>
						{`\u00a0g de proteína de ${plain(targets.protein_g)}`}
					</span>
				</span>
			)}
		</motion.p>
	);
}
