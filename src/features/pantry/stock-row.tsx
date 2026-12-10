import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { type PointerEvent, useEffect, useRef } from "react";
import { formatAmount } from "@/shared/amounts";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { Roll } from "@/shared/ui/roll";
import { STEP, type Stock } from "./stock";
import { ACTION_WIDTH, rubberBand, SLOP, swipeEnd } from "./swipe";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const stepButton = "size-12 bg-fill px-0! text-ink [&_svg]:size-5";

type Props = {
	item: Stock;
	/** Swiped open, showing "Eliminar". One row at a time: the list decides. */
	open: boolean;
	onOpen: (open: boolean) => void;
	onStep: (direction: 1 | -1) => void;
	onDelete: () => void;
};

/**
 * One thing at home: its name, how much, and the two buttons that step it. Swiped to the right
 * it uncovers "Eliminar"; swiped all the way, it goes. The same button is reached without a
 * gesture: it is the last stop of the row for a keyboard or VoiceOver, and focus uncovers it.
 */
export function StockRow({ item, open, onOpen, onStep, onDelete }: Props) {
	const { name, amount } = item;
	const last = amount.value <= STEP[amount.unit];
	const reduce = useReducedMotion();
	const row = useRef<HTMLLIElement>(null);
	// The row's offset. While a finger is down it is the finger; after, a spring from where it is.
	const x = useMotionValue(0);
	// The action shows only where the row has left: the row is glass, it would show through.
	const uncovered = useTransform(x, (at) => `inset(0 calc(100% - ${Math.max(0, at)}px) 0 0)`);
	const rest = useRef(0);
	const touch = useRef<{ id: number; fromX: number; fromY: number; at: number } | null>(null);
	const swiping = useRef(false);
	const track = useRef<{ x: number; t: number }[]>([]);

	const settle = (to: number, velocity = 0) => {
		rest.current = to;
		x.stop();
		if (reduce) x.set(to);
		// A little bounce only when a finger threw it: a button applies no force.
		else animate(x, to, { type: "spring", duration: 0.4, bounce: velocity ? 0.15 : 0, velocity });
	};

	// Closed from outside (another row, a scroll) or opened by focus on the action.
	useEffect(() => {
		const to = open ? ACTION_WIDTH : 0;
		if (rest.current !== to && !swiping.current) settle(to);
	});

	const down = (event: PointerEvent<HTMLDivElement>) => {
		if (event.pointerType === "mouse" && event.button !== 0) return;
		// Caught mid-flight: it stops under the finger and goes on from there.
		x.stop();
		touch.current = {
			id: event.pointerId,
			fromX: event.clientX,
			fromY: event.clientY,
			at: x.get(),
		};
		track.current = [];
		swiping.current = false;
	};
	const move = (event: PointerEvent<HTMLDivElement>) => {
		const from = touch.current;
		if (!from || from.id !== event.pointerId) return;
		const dx = event.clientX - from.fromX;
		if (!swiping.current) {
			const dy = event.clientY - from.fromY;
			if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(dy)) return;
			swiping.current = true;
			event.currentTarget.setPointerCapture(event.pointerId);
			// The slop is not a jump: the row starts from where the finger is now.
			from.fromX = event.clientX;
			from.at = x.get();
			return;
		}
		const at = from.at + dx;
		x.set(at >= 0 ? at : rubberBand(at, row.current?.offsetWidth ?? 320));
		track.current = [...track.current.slice(-4), { x: event.clientX, t: event.timeStamp }];
	};
	const up = (event: PointerEvent<HTMLDivElement>) => {
		const from = touch.current;
		if (!from || from.id !== event.pointerId) return;
		touch.current = null;
		if (!swiping.current) {
			// A tap on an open row, off its buttons, closes it.
			if (open && !(event.target as Element).closest("button")) onOpen(false);
			else if (x.get() !== rest.current) settle(rest.current);
			return;
		}
		const [first, lastPoint] = [track.current[0], track.current.at(-1)];
		const span = first && lastPoint ? lastPoint.t - first.t : 0;
		const velocity = first && lastPoint && span > 0 ? ((lastPoint.x - first.x) / span) * 1000 : 0;
		const end =
			event.type === "pointercancel"
				? "closed"
				: swipeEnd(x.get(), velocity, row.current?.offsetWidth ?? 320);
		if (end === "delete") {
			// It keeps the speed it was thrown with while the list lets it go.
			if (!reduce) settle(row.current?.offsetWidth ?? 320, velocity);
			// Deshacer while it leaves keeps this row: free again, the effect above brings it back.
			swiping.current = false;
			return onDelete();
		}
		settle(end === "open" ? ACTION_WIDTH : 0, velocity);
		onOpen(end === "open");
		// The click that follows a drag belongs to nobody.
		setTimeout(() => {
			swiping.current = false;
		});
	};

	return (
		<motion.li
			ref={row}
			data-stock={`${item.food_id}/${amount.unit}`}
			layout="position"
			className="relative overflow-hidden first:rounded-t-card last:rounded-b-card [&:not(:first-child)]:border-line [&:not(:first-child)]:border-t"
			initial={{ opacity: 0, x: -12 }}
			animate={{ opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } }}
			// It leaves to the right, the way it is swiped, and the rows below close the gap.
			exit={{
				opacity: 0,
				x: reduce ? 0 : 40,
				pointerEvents: "none",
				transition: { duration: 0.2, ease: EASE_OUT },
			}}
		>
			<motion.div
				className="relative z-1 flex min-h-16 touch-pan-y select-none items-center gap-2 py-1 pr-3 pl-4"
				style={{ x }}
				onPointerDown={down}
				onPointerMove={move}
				onPointerUp={up}
				onPointerCancel={up}
				onClickCapture={(event) => {
					if (swiping.current) event.stopPropagation();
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
			</motion.div>
			<motion.div className="absolute inset-0 bg-[#c4281c]" style={{ clipPath: uncovered }}>
				<GlassButton
					material="tinted"
					pull={false}
					className="h-full! w-[112px] justify-center! gap-1.5! rounded-none! bg-transparent px-2! text-sm! text-white"
					aria-label={`Eliminar ${name}`}
					onFocus={() => onOpen(true)}
					onBlur={() => onOpen(false)}
					onClick={onDelete}
				>
					<Icon name="trash" size={20} play={open} />
					Eliminar
				</GlassButton>
			</motion.div>
		</motion.li>
	);
}
