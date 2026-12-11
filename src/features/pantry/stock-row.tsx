import { Button } from "konsta/react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { type PointerEvent, useEffect, useRef } from "react";
import { formatAmount } from "@/shared/amounts";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { Roll } from "@/shared/ui/roll";
import { STEP, type Stock } from "./stock";
import { ACTION_WIDTH, releaseVelocity, rubberBand, SLOP, swipeEnd } from "./swipe";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const stepButton = "size-12 shrink-0 px-0";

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
	// The action's red reaches as far as the row has left and no further: under the row it would
	// show at the rounded corners, and on the right when the row is pulled the other way.
	const uncovered = useTransform(x, (at) => `calc(min(${Math.max(0, at)}px, 100%) - 100%)`);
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
		const velocity = releaseVelocity(track.current, event.timeStamp);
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
				className="relative z-1 flex min-h-16 touch-pan-y select-none items-center gap-2 bg-card py-1 pr-3 pl-4"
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
				<Button
					tonal
					rounded
					colors={NEUTRAL}
					className={stepButton}
					aria-label={last ? `Se acabó: ${name}` : `Menos ${name}`}
					onClick={() => onStep(-1)}
				>
					<Icon name={last ? "trash" : "minus"} size={20} play={amount.value} />
				</Button>
				<Button
					tonal
					rounded
					colors={NEUTRAL}
					className={stepButton}
					aria-label={`Más ${name}`}
					onClick={() => onStep(1)}
				>
					<Icon name="plus" size={20} play={amount.value} />
				</Button>
			</motion.div>
			{/* A layer of its own: Konsta's button stands at z-10 and would come over the row. */}
			<div className="absolute inset-0 z-0">
				<motion.div className="absolute inset-0 bg-[#c4281c]" style={{ x: uncovered }} />
				<Button
					clear
					colors={{ textIos: "text-white", clearBgIos: "bg-transparent active:bg-black/15" }}
					className="h-full w-[112px] gap-1.5 rounded-none text-sm"
					aria-label={`Eliminar ${name}`}
					onFocus={() => onOpen(true)}
					onBlur={() => onOpen(false)}
					onClick={onDelete}
				>
					<Icon name="trash" size={20} play={open} />
					Eliminar
				</Button>
			</div>
		</motion.li>
	);
}
