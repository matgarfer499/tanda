import { AnimatePresence, motion } from "motion/react";
import { useRef } from "react";

/**
 * Text that rolls like a counter when it changes: the new text comes up from below when
 * `value` grew and down from above when it shrank, the old one leaves the other way.
 * `text` is what is shown, `value` is what it counts.
 */
export function Roll({
	text,
	value,
	className = "",
}: {
	text: string;
	value: number;
	className?: string;
}) {
	const last = useRef(value);
	const direction = useRef<1 | -1>(1);
	if (last.current !== value) {
		direction.current = value > last.current ? 1 : -1;
		last.current = value;
	}
	const d = direction.current;
	return (
		<span className={`relative overflow-hidden align-bottom ${className}`}>
			<AnimatePresence mode="popLayout" initial={false} custom={d}>
				<motion.span
					key={text}
					custom={d}
					className="inline-block"
					variants={{
						from: (dir: 1 | -1) => ({ y: `${dir * 70}%`, opacity: 0 }),
						rest: { y: "0%", opacity: 1 },
						to: (dir: 1 | -1) => ({ y: `${dir * -70}%`, opacity: 0 }),
					}}
					initial="from"
					animate="rest"
					exit="to"
					transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
				>
					{text}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}
