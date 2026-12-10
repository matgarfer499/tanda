import { motion } from "motion/react";
import { tv } from "tailwind-variants";
import type { ShoppingItem } from "@/contract/week";
import { Checkbox } from "@/shared/liquid-glass/controls/Checkbox";
import { lineAmount } from "./lines";
import { hasWebGL2 } from "./webgl";

/** Where a bought line flies on "Finalizar compra": its offset from where it stands. */
export type Flight = Record<string, { x: number; y: number; delay: number }>;

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;

const name = tv({
	base: "min-w-0 flex-1 font-semibold text-[1.0625rem] leading-snug line-through decoration-2 decoration-transparent transition-[color,text-decoration-color] duration-200 ease-out [text-wrap:pretty]",
	variants: { ticked: { true: "text-ink2 decoration-ink2", false: "text-ink" } },
});

/**
 * The tick, as a ring that fills and draws its check. The kit's Checkbox does it in WebGL2;
 * without WebGL2 it is invisible, so this one stands in, drawn in CSS and SVG.
 */
function StandIn({ checked }: { checked: boolean }) {
	return (
		<span
			aria-hidden="true"
			className={`pointer-events-none absolute inset-0 grid place-items-center rounded-full border-2 transition-[background-color,border-color] duration-200 ease-out ${checked ? "border-accent bg-accent" : "border-ink2"}`}
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 24 24"
				className="size-5 fill-none stroke-white stroke-[3]"
				strokeLinecap="round"
				strokeLinejoin="round"
			>
				<path
					d="M6 12.5l4 4 8-9"
					pathLength={1}
					strokeDasharray={1}
					strokeDashoffset={checked ? 0 : 1}
					className="transition-[stroke-dashoffset] delay-75 duration-300 ease-out"
				/>
			</svg>
		</span>
	);
}

type RowProps = { line: ShoppingItem; ticked: boolean; onTick: (checked: boolean) => void };

/**
 * One line of the list. The whole row is the target; the kit's Checkbox inside is the control
 * keyboards and screen readers use, named with the line and its amount.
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
								scale: 0.2,
								opacity: 0,
								// Not tappable on the way out: a tick now would bring a bought line back.
								pointerEvents: "none",
								transition: { duration: 0.55, delay: f.delay, ease: EASE_IN_OUT },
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
			{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the checkbox inside is the control for keyboards and screen readers; the row only widens the target for a thumb */}
			<div
				className="flex min-h-14 cursor-pointer items-center gap-3 rounded-[inherit] px-4 py-2 transition-colors duration-100 active:bg-fill"
				onClick={(event) => {
					if ((event.target as HTMLElement).closest('[role="checkbox"], label')) return;
					onTick(!ticked);
				}}
			>
				<span className="relative size-7 shrink-0 [&_label]:sr-only">
					{hasWebGL2() ? null : <StandIn checked={ticked} />}
					<Checkbox
						size="lg"
						shape="circle"
						checked={ticked}
						onChange={onTick}
						label={amount ? `${line.line}, ${amount}` : line.line}
					/>
				</span>
				<span aria-hidden="true" className={name({ ticked })}>
					{line.line}
				</span>
				{amount ? (
					<span aria-hidden="true" className="shrink-0 text-ink2 tabular-nums">
						{amount}
					</span>
				) : null}
			</div>
		</motion.li>
	);
}
