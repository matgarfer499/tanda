import { motion } from "motion/react";
import { formatAmount } from "@/shared/amounts";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { Roll } from "@/shared/ui/roll";
import { STEP, type Stock } from "./stock";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const stepButton = "size-12 bg-fill px-0! text-ink [&_svg]:size-5";

type Props = { item: Stock; onStep: (direction: 1 | -1) => void };

/** One thing at home: its name, how much, and the two buttons that step it. */
export function StockRow({ item, onStep }: Props) {
	const { name, amount } = item;
	const last = amount.value <= STEP[amount.unit];
	return (
		<motion.li
			layout="position"
			className="relative flex min-h-16 items-center gap-2 py-1 pr-3 pl-4 first:rounded-t-card last:rounded-b-card [&:not(:first-child)]:border-line [&:not(:first-child)]:border-t"
			initial={{ opacity: 0, x: -12 }}
			animate={{ opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } }}
			// It leaves the way a swiped row does, to the right, and the rows below close the gap.
			exit={{
				opacity: 0,
				x: 40,
				pointerEvents: "none",
				transition: { duration: 0.2, ease: EASE_OUT },
			}}
		>
			<span className="min-w-0 flex-1 font-semibold text-[1.0625rem] leading-snug [text-wrap:pretty]">
				{name}
			</span>
			<Roll
				className="inline-block shrink-0 text-ink2 tabular-nums"
				text={formatAmount(amount)}
				value={amount.value}
			/>
			<GlassButton
				material="tinted"
				size="lg"
				className={stepButton}
				aria-label={last ? `Se acabó: ${name}` : `Menos ${name}`}
				onClick={() => onStep(-1)}
			>
				<Icon name={last ? "trash" : "minus"} size={20} play={amount.value} />
			</GlassButton>
			<GlassButton
				material="tinted"
				size="lg"
				className={stepButton}
				aria-label={`Más ${name}`}
				onClick={() => onStep(1)}
			>
				<Icon name="plus" size={20} play={amount.value} />
			</GlassButton>
		</motion.li>
	);
}
