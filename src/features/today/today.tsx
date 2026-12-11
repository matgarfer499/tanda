import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { PressIcon } from "@/features/swap/press-icon";
import { SwapButton } from "@/features/swap/swap-button";
import { SwapSheet } from "@/features/swap/swap-sheet";
import { DayTotals } from "@/features/week/day-totals";
import { MealRow } from "@/features/week/meal-row";
import {
	dayName,
	dayNumber,
	describeMeal,
	mealToCook,
	minutes,
	originOf,
	routineMeals,
	weekRange,
} from "@/features/week/meals";
import { type Tanda, useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { ButtonLink, NEUTRAL } from "@/shared/ui/button";
import { DishPhoto } from "@/shared/ui/dish-photo";
import { Screen } from "@/shared/ui/screen";
import { servingsLabel } from "@/shared/ui/words";

/** "lentejas" for "Lentejas estofadas con verduras": how a cook names the dish in passing. */
const shortName = (title: string) => (title.split(" ")[0] ?? title).toLowerCase();

/** Uneven gaps: the hero first, then the rows in a quickening run. */
const DELAYS = [0.1, 0.16, 0.21, 0.25, 0.28];

/** Today: the dish to cook, the rest of the day, what to do ahead and how the day adds up. */
export function Today() {
	const tanda = useTanda();
	const { days, today, week } = tanda;
	const reduce = useReducedMotion();
	const [swapping, setSwapping] = useState<string | null>(null);
	const [entered, setEntered] = useState(false);
	useEffect(() => setEntered(true), []);

	const day = days.find((candidate) => candidate.date === today);
	if (!day) return <OutsideWeek tanda={tanda} />;

	const lines = day.meals.map((meal) => describeMeal(meal, week.recipes));
	const hero = mealToCook(lines);
	const routine = routineMeals(week.days, week.recipes);
	const cooked = hero?.recipeId ? tanda.isCooked(hero.meal.id, hero.recipeId) : false;
	const rest = lines.filter((line) => line !== hero);
	const title = hero
		? `Hoy ${cooked ? "has cocinado" : "cocinas"} ${shortName(hero.title)}`
		: "Hoy no cocinas";
	const swapLabel = (meal: string) =>
		`Cambiar ${meal.toLowerCase()} del ${dayName(day.date).toLowerCase()}`;

	return (
		<Screen className="gap-5 pb-[calc(var(--bar)+env(safe-area-inset-bottom)+1.5rem)]">
			<motion.header
				initial={{ opacity: 0, y: reduce ? 0 : 8 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ type: "spring", duration: 0.45, bounce: 0 }}
			>
				<p className="font-semibold text-ink2">
					{dayName(day.date)} {dayNumber(day.date)}
					{day.office ? ", oficina" : ""}
				</p>
				<h1 className="font-bold text-[2rem] leading-tight tracking-tight">{title}</h1>
			</motion.header>

			{hero?.recipeId ? (
				<motion.div
					initial={{ opacity: 0, y: reduce ? 0 : 18, scale: reduce ? 1 : 0.97 }}
					animate={{ opacity: 1, y: 0, scale: 1 }}
					transition={{ type: "spring", duration: 0.55, bounce: 0.1, delay: reduce ? 0 : 0.05 }}
				>
					<div className="card flex flex-col gap-3 rounded-card p-3">
						{/* The photo and the words are the link to the recipe. */}
						<Link
							to="/receta/$recipeId"
							params={{ recipeId: hero.recipeId }}
							search={{ meal: hero.meal.id }}
							aria-label={`Ver la receta de ${hero.title}`}
							className="press flex flex-col gap-3 rounded-[1.1rem] pb-1"
						>
							<div className="relative">
								<motion.div
									key={hero.recipeId}
									initial={{ opacity: 0 }}
									animate={{ opacity: 1 }}
									transition={{ duration: 0.25 }}
									className="aspect-[4/3] w-full overflow-hidden rounded-[1.1rem]"
								>
									<DishPhoto
										recipeId={hero.recipeId}
										recipe={hero.recipe}
										className="size-full text-6xl"
									/>
								</motion.div>
								{cooked ? (
									<span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1.5 font-semibold text-sm text-page">
										<Icon name="check" size={16} />
										Cocinada hoy
									</span>
								) : null}
							</div>
							<div className="px-2">
								<p className="text-ink2 text-sm">{hero.meal.meal}</p>
								<h2 className="font-bold text-2xl leading-tight">{hero.title}</h2>
								<p className="mt-2 flex gap-4 text-ink2">
									<span className="inline-flex items-center gap-1.5">
										<Icon name="clock" size={18} />
										{hero.minutes !== null ? minutes(hero.minutes) : null}
									</span>
									{hero.recipe ? (
										<span className="inline-flex items-center gap-1.5">
											<Icon name="box" size={18} />
											{servingsLabel(hero.recipe.yields)}
										</span>
									) : null}
								</p>
							</div>
						</Link>
						<div className="flex items-center gap-2">
							<ButtonLink
								large
								rounded
								className="min-w-0 flex-1 gap-2"
								to="/cocina/$recipeId"
								params={{ recipeId: hero.recipeId }}
								search={{ meal: hero.meal.id }}
							>
								<PressIcon name="play" />
								{cooked ? "Cocinar otra vez" : "Empezar a cocinar"}
							</ButtonLink>
							<SwapButton
								label={swapLabel(hero.meal.meal)}
								onClick={() => setSwapping(hero.meal.id)}
							/>
						</div>
					</div>
				</motion.div>
			) : (
				<motion.p
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					className="rounded-card bg-card p-4 text-ink2"
				>
					Hoy comes de lo que ya está hecho: nada que cocinar.
				</motion.p>
			)}

			{day.notes.length ? (
				<section aria-labelledby="notes" className="flex flex-col gap-2">
					<h2 id="notes" className="font-semibold text-ink2">
						Para ir adelantando
					</h2>
					<div className="card flex flex-col gap-3 rounded-card p-4">
						{day.notes.map((note) => (
							<p key={note} className="flex gap-3">
								<Icon name="bulb" size={22} className="mt-0.5 text-hot" />
								<span>{note}</span>
							</p>
						))}
					</div>
				</section>
			) : null}

			{rest.length ? (
				<section aria-labelledby="rest" className="flex flex-col gap-2">
					<h2 id="rest" className="font-semibold text-ink2">
						El resto del día
					</h2>
					<div className="card rounded-card">
						{rest.map((line, index) => (
							<MealRow
								key={line.meal.id}
								line={line}
								divided={index > 0}
								origin={originOf(line.meal, week.days)}
								entered={entered}
								delay={DELAYS[index] ?? 0.3}
								swapLabel={swapLabel(line.meal.meal)}
								onSwap={routine.has(line.meal.meal) ? undefined : () => setSwapping(line.meal.id)}
							/>
						))}
					</div>
				</section>
			) : null}

			<DayTotals
				totals={day.totals}
				targets={week.targets}
				swapped={day.swapped}
				className="px-1"
			/>

			<ButtonLink
				tonal
				rounded
				inline
				colors={NEUTRAL}
				className="h-11 gap-2 self-center px-5"
				to="/ajustes"
				aria-label="Ajustes"
			>
				<Icon name="settings" size={18} />
				Ajustes
			</ButtonLink>

			<SwapSheet tanda={tanda} mealId={swapping} onClose={() => setSwapping(null)} />
		</Screen>
	);
}

/** The week on show does not include today (it has not started, or it is over). */
function OutsideWeek({ tanda }: { tanda: Tanda }) {
	const range = weekRange(tanda.week.days);
	return (
		<Screen className="gap-4" align="center">
			<h1 className="font-bold text-[2rem] leading-tight tracking-tight">
				Hoy no está en tu semana
			</h1>
			<p className="text-ink2">
				{`La semana publicada va ${range.charAt(0).toLowerCase()}${range.slice(1)}.`}
			</p>
			<ButtonLink large rounded inline className="self-start px-6" to="/semana">
				Ver la semana
			</ButtonLink>
		</Screen>
	);
}
