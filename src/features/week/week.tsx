import { Segmented, SegmentedButton } from "konsta/react";
import { motion, useReducedMotion } from "motion/react";
import {
	type ReactNode,
	Suspense,
	startTransition,
	useDeferredValue,
	useEffect,
	useLayoutEffect,
	useState,
} from "react";
import { SwapSheet } from "@/features/swap/swap-sheet";
import { useTanda } from "@/shared/data/week";
import { Screen } from "@/shared/ui/screen";
import { DayTotals } from "./day-totals";
import { MealRow } from "./meal-row";
import { dayName, dayNumber, describeMeal, originOf, routineMeals, weekRange } from "./meals";

type View = "current" | "next";
const DELAYS = [0.04, 0.09, 0.13, 0.16, 0.18, 0.2];

/** The seven days with their meals; the next week, when it is published, is one tab away. */
export function WeekScreen() {
	const { weeks } = useTanda();
	const [view, setView] = useState<View>("current");
	const showing = view === "next" && weeks.next ? weeks.next : undefined;
	const tabs = weeks.next ? (
		<Segmented
			strong
			rounded
			role="radiogroup"
			aria-label="Semana en pantalla"
			colors={{ strongBgIos: "bg-fill", strongHighlightBgIos: "bg-card" }}
		>
			{(
				[
					["current", "Esta semana"],
					["next", "La próxima"],
				] as const
			).map(([value, label]) => (
				<SegmentedButton
					key={value}
					role="radio"
					aria-checked={view === value}
					active={view === value}
					className={`h-11 ${view === value ? "text-ink!" : "text-ink2!"}`}
					onClick={() => setView(value)}
				>
					{label}
				</SegmentedButton>
			))}
		</Segmented>
	) : null;
	return (
		<Screen className="gap-5 pb-[calc(var(--bar)+env(safe-area-inset-bottom)+1.5rem)]">
			{/* The other week is read while this one shows, so the switch rarely waits. */}
			<Suspense fallback={tabs}>
				<WeekBody weekId={showing} tabs={tabs} />
			</Suspense>
		</Screen>
	);
}

function WeekBody({ weekId, tabs }: { weekId: string | undefined; tabs: ReactNode }) {
	const tanda = useTanda(weekId);
	const { days, today, week } = tanda;
	const reduce = useReducedMotion();
	const [swapping, setSwapping] = useState<string | null>(null);
	// The days come a beat after the screen's first frame, rendered in slices: a tap on the tab
	// is answered at once and the days fade in as they always did.
	const ready = useDeferredValue(true, false);
	// In two steps, so neither is long: first through tomorrow (what opens on screen), then the rest.
	const all = useDeferredValue(ready, false);
	const first = days.findIndex((day) => day.date >= today) + 2;
	const [entered, setEntered] = useState(false);
	useEffect(() => {
		if (all) startTransition(() => setEntered(true));
	}, [all]);

	// Opens on today; the other week opens at its top.
	// biome-ignore lint/correctness/useExhaustiveDependencies: it runs when the week on show changes
	useLayoutEffect(() => {
		if (!ready) return;
		const here = document.getElementById("hoy");
		if (here) here.scrollIntoView({ block: "start" });
		else window.scrollTo(0, 0);
	}, [weekId, ready, all]);

	const routine = routineMeals(week.days, week.recipes);
	const routineLines = [...routine].flatMap((name) => {
		const meal = week.days.flatMap((day) => day.meals).find((candidate) => candidate.meal === name);
		return meal ? [`${name} toda la semana: ${describeMeal(meal, week.recipes).title}.`] : [];
	});

	return (
		<>
			<header>
				<p className="font-semibold text-ink2">{weekRange(week.days)}</p>
				<h1 className="font-bold text-[2rem] leading-tight tracking-tight">Semana</h1>
			</header>
			{tabs}
			{(all ? days : ready ? days.slice(0, first) : []).map((day, position) => {
				const isToday = day.date === today;
				const past = day.date < today;
				const lines = day.meals
					.filter((meal) => !routine.has(meal.meal))
					.map((meal) => describeMeal(meal, week.recipes));
				return (
					<motion.section
						key={day.date}
						id={isToday ? "hoy" : undefined}
						aria-labelledby={`day-${day.date}`}
						className="flex scroll-mt-5 flex-col gap-2"
						initial={{ opacity: 0, y: reduce ? 0 : 10 }}
						// Past days stay, quieter.
						animate={{ opacity: past ? 0.62 : 1, y: 0 }}
						transition={{
							type: "spring",
							duration: 0.5,
							bounce: 0,
							delay: reduce || entered ? 0 : (DELAYS[position] ?? 0.22),
						}}
					>
						<h2
							id={`day-${day.date}`}
							className={`flex items-baseline gap-2 px-1 font-semibold text-lg ${past ? "text-ink2" : ""}`}
						>
							{dayName(day.date)} {dayNumber(day.date)}
							{isToday ? (
								<span className="rounded-full bg-accent/15 px-2 py-0.5 font-semibold text-accent-ink text-sm">
									Hoy
								</span>
							) : null}
							{day.office ? (
								<span className="ml-auto font-medium text-ink2 text-sm">Oficina</span>
							) : null}
						</h2>
						{lines.length ? (
							<div className="card rounded-card">
								{lines.map((line, index) => (
									<MealRow
										key={line.meal.id}
										line={line}
										divided={index > 0}
										origin={originOf(line.meal, week.days)}
										week={weekId}
										entered={entered}
										swapLabel={`Cambiar ${line.meal.meal.toLowerCase()} del ${dayName(day.date).toLowerCase()}`}
										onSwap={past ? undefined : () => setSwapping(line.meal.id)}
									/>
								))}
							</div>
						) : null}
						<DayTotals
							totals={day.totals}
							targets={week.targets}
							swapped={day.swapped}
							className="px-1"
						/>
					</motion.section>
				);
			})}
			{routineLines.map((text) => (
				<p key={text} className="px-1 text-ink2 text-sm">
					{text}
				</p>
			))}
			<SwapSheet tanda={tanda} mealId={swapping} onClose={() => setSwapping(null)} />
		</>
	);
}
