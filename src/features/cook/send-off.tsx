import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { type CSSProperties, createContext, useContext, useEffect, useRef, useState } from "react";
import type { Recipe } from "@/contract/week";
import type { WriteBacks } from "@/contract/write-back";
import type { Tanda } from "@/shared/data/week";
import { Icon, type IconName } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { Ambient, DishPhoto } from "@/shared/ui/dish-photo";
import { servingsLabel } from "./step-view.ts";

type Rating = WriteBacks["ratings"][number]["rating"];

const RATINGS: { value: Rating; label: string; icon: IconName }[] = [
	{ value: "loved", label: "Me encantó", icon: "loved" },
	{ value: "liked", label: "Me gustó", icon: "liked" },
	{ value: "disliked", label: "No me gustó", icon: "disliked" },
	{ value: "never_again", label: "Nunca más", icon: "never-again" },
];

const KEEP: Record<string, string> = {
	fridge: "En la nevera",
	freeze: "En el congelador",
	"fridge-or-freeze": "En la nevera o el congelador",
};

const Chosen = createContext<Rating | undefined>(undefined);

/** Constant props, so the glass around it does not blur in again when the choice changes. */
function RatingFace({ value, label, icon }: { value: Rating; label: string; icon: IconName }) {
	const chosen = useContext(Chosen);
	return (
		<>
			<Icon name={icon} play={chosen === value} size={22} />
			<span>{label}</span>
		</>
	);
}

const SPARKS = Array.from({ length: 14 }, (_, k) => ({
	angle: k * (360 / 14),
	delay: (k % 5) * 45,
	color: ["var(--hot)", "var(--accent)", "#fbbf24", "#34d399"][k % 4] ?? "var(--hot)",
}));

/** What to do with what is left: shown for a dish that makes more than it is eaten now. */
function Keeping({ storage }: { storage: NonNullable<Recipe["storage"]> }) {
	const lines: [string, string][] = [
		[
			"Dónde",
			storage.fridge_days === null
				? (KEEP[storage.keep] ?? "")
				: `${KEEP[storage.keep]}, hasta ${storage.fridge_days} días en la nevera`,
		],
		...(storage.apart.length ? [["Aparte", storage.apart.join(", ")] as [string, string]] : []),
		...(storage.reheat ? [["Recalentar", storage.reheat] as [string, string]] : []),
		...(storage.finish ? [["Al servir", storage.finish] as [string, string]] : []),
	];
	return (
		<section aria-labelledby="cook-keep" className="glass rounded-card p-4">
			<h2 className="flex items-center gap-2 font-bold text-lg" id="cook-keep">
				<Icon name="box" size={22} />
				Para guardar
			</h2>
			<dl className="mt-2 flex flex-col gap-2">
				{lines.map(([term, detail]) => (
					<div key={term}>
						<dt className="font-semibold text-ink2 text-sm">{term}</dt>
						<dd className="text-base leading-snug">{detail}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

/**
 * The end of a recipe: the dish on its plate under a chef's hat, with steam and one short burst.
 * Arriving marks the dish cooked (when the meal is known: the write sets a state, so a reload
 * here repeats nothing worse than itself) and the four ratings are one tap each.
 */
export function SendOff({
	recipeId,
	recipe,
	servings,
	meal,
	tanda,
}: {
	recipeId: string;
	recipe: Recipe;
	servings: number;
	meal: string | undefined;
	tanda: Tanda;
}) {
	const reduce = useReducedMotion();
	const marked = useRef(false);
	const [hat, setHat] = useState(false);
	const chosen = tanda.rating(recipeId)?.rating;

	// biome-ignore lint/correctness/useExhaustiveDependencies: marks once, when the send-off opens
	useEffect(() => {
		if (!meal || marked.current) return;
		marked.current = true;
		if (!tanda.isCooked(meal, recipeId)) {
			tanda.write({ cooked: [{ ...tanda.stamp(), meal, recipe: recipeId, cooked: true }] });
		}
	}, []);

	useEffect(() => {
		const wait = setTimeout(() => setHat(true), 700);
		return () => clearTimeout(wait);
	}, []);

	const rate = (rating: Rating) => {
		tanda.write({
			ratings: [
				{
					...tanda.stamp(),
					recipe: recipeId,
					rating,
					note: tanda.rating(recipeId)?.note ?? "",
					date: tanda.today,
				},
			],
		});
	};

	const rise = (delay: number) => ({
		initial: { opacity: 0, y: reduce ? 0 : 16 },
		animate: { opacity: 1, y: 0 },
		transition: reduce
			? { duration: 0 }
			: { duration: 0.4, delay, ease: [0.23, 1, 0.32, 1] as const },
	});

	return (
		<main className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden">
			<Ambient recipe={recipe} recipeId={recipeId} />
			<div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[calc(var(--cook-dock)+1rem)]">
				<div className="relative mx-auto mt-12 size-48">
					{reduce
						? null
						: SPARKS.map((spark) => (
								<i
									aria-hidden="true"
									className="cook-spark"
									key={spark.angle}
									style={
										{
											"--a": `${spark.angle}deg`,
											"--d": `${300 + spark.delay}ms`,
											"--c": spark.color,
										} as CSSProperties
									}
								/>
							))}
					<motion.div
						animate={{ scale: 1, opacity: 1, y: 0 }}
						className="size-full rounded-full bg-white/70 p-3 shadow-[0_18px_40px_rgb(0_0_0/0.22)]"
						initial={{ scale: reduce ? 1 : 0.55, opacity: 0, y: reduce ? 0 : 28 }}
						transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.7, bounce: 0.3 }}
					>
						<DishPhoto
							className="size-full rounded-full text-6xl"
							recipe={recipe}
							recipeId={recipeId}
						/>
					</motion.div>
					<svg
						aria-hidden="true"
						className="pointer-events-none absolute top-[26%] left-1/2 w-24 -translate-x-1/2 overflow-visible"
						viewBox="30 4 36 20"
					>
						<g>
							{["M38 20c-3-3 3-5 0-9", "M48 18c-3-3 3-6 0-10", "M58 20c-3-3 3-5 0-9"].map((d) => (
								<path className="cook-wisp" d={d} key={d} />
							))}
						</g>
					</svg>
					<motion.span
						animate={{ y: 0, rotate: 0, opacity: 1 }}
						className="absolute -top-5 left-1/2 -ml-8 grid size-16 place-items-center rounded-full bg-(--cook-accent) text-white shadow-lg"
						initial={{ y: reduce ? 0 : -48, rotate: reduce ? 0 : -24, opacity: 0 }}
						transition={
							reduce ? { duration: 0 } : { type: "spring", duration: 0.6, bounce: 0.4, delay: 0.25 }
						}
					>
						<Icon name="chef-hat" play={hat} size={30} />
					</motion.span>
				</div>

				<motion.div className="mt-8 text-center" {...rise(0.3)}>
					<h1 className="font-bold text-3xl tracking-tight">¡A disfrutar!</h1>
					<p className="mt-1 text-ink2 text-lg">
						{recipe.title}, {servingsLabel(servings)} listas.
					</p>
				</motion.div>

				<motion.section aria-labelledby="cook-rate" className="mt-7" {...rise(0.42)}>
					<h2 className="mb-2.5 text-center font-semibold text-ink2 text-base" id="cook-rate">
						¿Qué tal ha salido?
					</h2>
					<Chosen value={chosen}>
						<div className="grid grid-cols-2 gap-2.5">
							{RATINGS.map((rating) => (
								<GlassButton
									aria-pressed={chosen === rating.value}
									className="h-14! gap-2 bg-fill px-3 text-base text-ink aria-pressed:bg-(--cook-accent) aria-pressed:text-white"
									key={rating.value}
									material="tinted"
									onClick={() => rate(rating.value)}
									pull={false}
									size="lg"
								>
									<RatingFace icon={rating.icon} label={rating.label} value={rating.value} />
								</GlassButton>
							))}
						</div>
					</Chosen>
				</motion.section>

				{recipe.storage && recipe.storage.keep !== "no" ? (
					<motion.div className="mt-6" {...rise(0.54)}>
						<Keeping storage={recipe.storage} />
					</motion.div>
				) : null}
			</div>

			<div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				<div className="glass w-full rounded-[2rem] p-2">
					<GlassButton
						asChild
						className="h-16! w-full bg-(--cook-accent) text-lg text-white"
						material="tinted"
						size="xl"
					>
						<Link to="/">Volver a hoy</Link>
					</GlassButton>
				</div>
			</div>
		</main>
	);
}
