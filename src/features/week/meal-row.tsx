import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { tv } from "tailwind-variants";
import { SwapButton } from "@/features/swap/swap-button";
import { Icon } from "@/shared/icons";
import { Vessel } from "@/shared/icons/vessel";
import { DishPhoto } from "@/shared/ui/dish-photo";
import { cookedOn, type MealKind, type MealLine, minutes } from "./meals";

const tag = tv({
	base: "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-xs",
	variants: {
		kind: {
			cook: "bg-accent/15 text-accent-ink",
			assemble: "bg-fill text-ink",
			batch: "bg-fill text-ink",
			out: "bg-fill text-ink",
		},
	},
});

const LABELS: Record<MealKind, string> = {
	cook: "Cocinar",
	assemble: "Montar",
	batch: "De tanda",
	out: "Fuera",
};

/** The one word that says how the meal gets to the plate, with its small drawing. */
export function MealTag({ kind }: { kind: MealKind }) {
	return (
		<span className={tag({ kind })}>
			{kind === "cook" && <Vessel utensil="pot" size={28} still className="-my-1 -ml-1" />}
			{kind === "assemble" && <Vessel utensil="bowl" size={26} still className="-my-1 -ml-1" />}
			{kind === "batch" && <Icon name="box" size={14} />}
			{kind === "out" && <Icon name="eat-out" size={14} />}
			{LABELS[kind]}
		</span>
	);
}

type MealRowProps = {
	line: MealLine;
	/** The published meal whose dishes this slot holds: it follows the dish when a swap moves it. */
	origin: string;
	/** The other week, when the row belongs to it. */
	week?: string | undefined;
	/** A line above the row, when another row comes before it in the card. */
	divided?: boolean;
	/** Opens the swap sheet for this slot; omitted where the meal cannot be swapped. */
	onSwap?: (() => void) | undefined;
	/** Whether the page has already played its entrance, so a dish that moves in plays its own. */
	entered: boolean;
	/** Seconds to wait for the row's own entrance; without it the row is simply there. */
	delay?: number | undefined;
	/** The word before "del miércoles": "Cambiar cena del miércoles". */
	swapLabel: string;
};

/**
 * One meal: photo, which meal it is, the dish and how it gets to the plate. The row itself is
 * the link to the recipe, so a touch anywhere on it opens it; the swap button sits beside it,
 * outside the link. Under a swap the photo travels to the slot it moved to (a shared layout
 * animation, done with transforms) and the words come in.
 */
export function MealRow({
	line,
	origin,
	week,
	divided = false,
	onSwap,
	entered,
	delay,
	swapLabel,
}: MealRowProps) {
	const reduce = useReducedMotion();
	const { meal, recipeId, recipe } = line;
	const spring = { type: "spring", duration: 0.5, bounce: 0.12 } as const;
	const detail =
		line.kind === "batch" && line.cookedOn
			? cookedOn(line.cookedOn)
			: line.kind === "out"
				? (meal.note ?? "")
				: line.minutes !== null
					? minutes(line.minutes)
					: "";
	const content = (
		<>
			<motion.div
				{...(reduce ? {} : { layoutId: `photo-${origin}` })}
				transition={spring}
				className="size-14 shrink-0 overflow-hidden rounded-thumb"
			>
				{recipeId ? (
					<DishPhoto recipeId={recipeId} recipe={recipe} className="size-full text-xl" />
				) : (
					<span className="grid size-full place-items-center bg-fill text-ink2">
						<Icon name="eat-out" size={26} />
					</span>
				)}
			</motion.div>
			<motion.div
				key={origin}
				initial={entered && !reduce ? { opacity: 0, x: -8 } : { opacity: entered ? 0 : 1 }}
				animate={{ opacity: 1, x: 0 }}
				transition={{ ...spring, delay: 0.08 }}
				className="min-w-0 flex-1"
			>
				<p className="text-ink2 text-sm">{meal.meal}</p>
				<p className="font-semibold text-[1.0625rem] leading-snug">{line.title}</p>
				<p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink2 text-sm">
					<MealTag kind={line.kind} />
					{detail ? <span>{detail}</span> : null}
				</p>
			</motion.div>
		</>
	);
	const face = "flex min-w-0 flex-1 items-center gap-2 p-3";
	return (
		<motion.div
			className={`group/row flex items-center ${divided ? "border-line border-t" : ""}`}
			initial={delay === undefined ? false : { opacity: 0, y: reduce ? 0 : 10 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ type: "spring", duration: 0.5, bounce: 0, delay: reduce ? 0 : (delay ?? 0) }}
		>
			{recipeId ? (
				<Link
					to="/receta/$recipeId"
					params={{ recipeId }}
					search={{ meal: meal.id, ...(week ? { week } : {}) }}
					aria-label={`${meal.meal}: ${line.title}. ${LABELS[line.kind]}${detail ? `, ${detail}` : ""}`}
					className={`press ${face} rounded-2xl group-first/row:rounded-t-card group-last/row:rounded-b-card`}
				>
					{content}
				</Link>
			) : (
				<div className={face}>{content}</div>
			)}
			{onSwap ? <SwapButton onClick={onSwap} label={swapLabel} className="mr-3" /> : null}
		</motion.div>
	);
}
