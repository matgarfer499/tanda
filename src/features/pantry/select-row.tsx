import { motion } from "motion/react";
import { formatAmount } from "@/shared/amounts";
import { CheckMark } from "@/shared/ui/check";
import type { Stock } from "./stock";

/** A product while choosing: the whole row is the checkbox. */
export function SelectRow({
	item,
	checked,
	onToggle,
}: {
	item: Stock;
	checked: boolean;
	onToggle: () => void;
}) {
	return (
		<motion.li
			layout="position"
			className="relative overflow-hidden first:rounded-t-card last:rounded-b-card [&:not(:first-child)]:border-line [&:not(:first-child)]:border-t"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1, transition: { duration: 0.15 } }}
			exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.2 } }}
		>
			{/* biome-ignore lint/a11y/useSemanticElements: a native checkbox cannot hold the mark and the words, and the app draws no bare ones */}
			<button
				type="button"
				role="checkbox"
				aria-checked={checked}
				aria-label={`${item.name}, ${formatAmount(item.amount)}`}
				className="press flex min-h-16 w-full items-center gap-3 px-4 py-1 text-left"
				onClick={onToggle}
			>
				<CheckMark checked={checked} />
				<span className="min-w-0 flex-1 font-semibold text-[1.0625rem] leading-snug [text-wrap:pretty]">
					{item.name}
				</span>
				<span className="shrink-0 text-ink2 tabular-nums">{formatAmount(item.amount)}</span>
			</button>
		</motion.li>
	);
}
