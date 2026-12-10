import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { Method, Recipe } from "@/contract/week";
import type { Tanda } from "@/shared/data/week";
import { useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { Ambient } from "@/shared/ui/dish-photo";
import { Screen } from "@/shared/ui/screen";
import type { DishSearch } from "@/shared/ui/search";
import { ring } from "./alarm.ts";
import { Pager } from "./pager.tsx";
import { SendOff } from "./send-off.tsx";
import { type Direction, Stage } from "./stage.tsx";
import { StepPage } from "./step-page.tsx";
import { isHot, servingsLabel, stepRows, stepTitle } from "./step-view.ts";
import { useNow, useTimers } from "./timer-store.ts";
import { TimerChip, type TimerSpec } from "./timer-ui.tsx";
import { timerKey } from "./timers.ts";
import { useWakeLock } from "./wake-lock.ts";

import "./cook.css";

/** Cook mode: one step per page, with the utensil and its heat above and the timers kept in sight. */
export function CookScreen({ recipeId, search }: { recipeId: string; search: DishSearch }) {
	const tanda = useTanda(search.week);
	const recipe = tanda.week.recipes[recipeId];
	const method = recipe?.methods.find((m) => m.id === search.method) ?? recipe?.methods[0];
	if (!recipe || !method) {
		return (
			<Screen align="center" className="items-center gap-3 text-center">
				<h1 className="font-bold text-2xl">No encuentro esta receta</h1>
				<p className="text-ink2">No está en la semana que se está mostrando.</p>
				<GlassButton asChild className="mt-3" material="tinted" size="lg">
					<Link to="/">Volver a hoy</Link>
				</GlassButton>
			</Screen>
		);
	}
	return (
		<Cooking
			key={`${recipeId}/${method.id}`}
			method={method}
			recipe={recipe}
			recipeId={recipeId}
			search={search}
			tanda={tanda}
		/>
	);
}

/** Rings, buzzes and says so aloud for each timer of this cooking that has run out. */
function useTimerAlerts(
	specs: TimerSpec[],
	all: ReturnType<typeof useTimers>["all"],
	markAlerted: (key: string) => void,
) {
	useEffect(() => {
		const waiting = specs.flatMap((spec) => {
			const record = all[spec.key];
			return record?.status === "running" && !record.alerted
				? [{ key: spec.key, endsAt: record.endsAt }]
				: [];
		});
		if (!waiting.length) return;
		const fire = () => {
			const due = waiting.filter((timer) => timer.endsAt <= Date.now());
			for (const timer of due) markAlerted(timer.key);
			if (due.length) ring();
		};
		fire();
		// Asked for again when the page comes back: a timer that ran out in the background rings now.
		const wait = setTimeout(
			fire,
			Math.max(0, Math.min(...waiting.map((t) => t.endsAt)) - Date.now()),
		);
		document.addEventListener("visibilitychange", fire);
		return () => {
			clearTimeout(wait);
			document.removeEventListener("visibilitychange", fire);
		};
	}, [specs, all, markAlerted]);
}

function Cooking({
	tanda,
	recipeId,
	recipe,
	method,
	search,
}: {
	tanda: Tanda;
	recipeId: string;
	recipe: Recipe;
	method: Method;
	search: DishSearch;
}) {
	const navigate = useNavigate();
	const reduce = useReducedMotion();
	const steps = method.steps;
	const count = steps.length;
	const servings = search.servings ?? recipe.yields;
	// The step lives in the URL so a reload keeps the place; the state is what the screen follows.
	const [nav, setNav] = useState<{ step: number; direction: Direction }>({
		step: Math.min(search.step ?? 0, count),
		direction: 1,
	});
	const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
	const timers = useTimers();
	useWakeLock();

	const go = (to: number) => {
		const target = Math.min(count, Math.max(0, to));
		if (target === nav.step) return;
		setNav({ step: target, direction: target > nav.step ? 1 : -1 });
		void navigate({
			to: "/cocina/$recipeId",
			params: { recipeId },
			search: { ...search, step: target },
			replace: true,
		});
	};

	const specs = useMemo<TimerSpec[]>(
		() =>
			steps.flatMap((step, index) =>
				step.timers.map((timer) => ({
					key: timerKey(tanda.week.week_id, recipeId, method.id, timer.id),
					label: timer.label,
					seconds: timer.seconds,
					maxSeconds: timer.max_seconds,
					step: index,
				})),
			),
		[steps, tanda.week.week_id, recipeId, method.id],
	);
	useTimerAlerts(specs, timers.all, timers.markAlerted);

	const step = steps[nav.step];
	const here = specs.filter((spec) => spec.step === nav.step);
	const runningHere = here.some((spec) => timers.all[spec.key]?.status === "running");
	const now = useNow(runningHere, 1000);
	if (!step) {
		return (
			<SendOff
				meal={search.meal}
				recipe={recipe}
				recipeId={recipeId}
				servings={servings}
				tanda={tanda}
			/>
		);
	}
	const lit = here.some((spec) => {
		const record = timers.all[spec.key];
		return record?.status === "running" && record.endsAt > now;
	});

	const { step: _place, ...back } = search;
	const last = nav.step === count - 1;
	const elsewhere = specs.filter((spec) => spec.step !== nav.step && timers.all[spec.key]);
	const finished = specs.filter((spec) => {
		const record = timers.all[spec.key];
		return record?.status === "running" && record.alerted;
	});

	return (
		<main className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden pt-[max(0.75rem,env(safe-area-inset-top))]">
			<Ambient recipe={recipe} recipeId={recipeId} />

			<div className="flex items-center gap-3 px-5">
				<div
					aria-label="Progreso de la receta"
					aria-valuemax={count}
					aria-valuemin={1}
					aria-valuenow={nav.step + 1}
					aria-valuetext={`Paso ${nav.step + 1} de ${count}`}
					className="flex flex-1 gap-1.5"
					role="progressbar"
				>
					{steps.map((s, i) => (
						<div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/15" key={s.id}>
							<div
								className="cook-seg size-full rounded-full bg-(--cook-accent)"
								data-on={i <= nav.step ? "" : undefined}
							/>
						</div>
					))}
				</div>
				<GlassButton asChild className="h-11! w-11! px-0" material="clear" size="md">
					<Link
						aria-label="Salir del modo cocina"
						params={{ recipeId }}
						search={back}
						to="/receta/$recipeId"
					>
						<Icon name="close" size={20} />
					</Link>
				</GlassButton>
			</div>

			<p className="mt-2 mb-3 px-5 font-semibold text-ink2 text-sm">
				Paso {nav.step + 1} de {count}, {servingsLabel(servings)}
			</p>

			<Stage direction={nav.direction} hot={isHot(step, lit)} step={step} />

			<Pager
				ids={steps.map((s) => s.id)}
				index={nav.step}
				label={(i) => `Paso ${i + 1} de ${count}`}
				onChange={go}
				page={(i, near) => {
					const s = steps[i];
					if (!s || !near) return null;
					return (
						<StepPage
							active={i === nav.step}
							onTick={(row) =>
								setTicked((was) => {
									const next = new Set(was);
									const key = `${s.id}/${row}`;
									if (!next.delete(key)) next.add(key);
									return next;
								})
							}
							onTimer={timers.tap}
							rows={stepRows(s, method.ingredients, servings, recipe.yields)}
							step={s}
							ticked={
								new Set(
									[...ticked].flatMap((key) =>
										key.startsWith(`${s.id}/`) ? [key.slice(s.id.length + 1)] : [],
									),
								)
							}
							timers={specs
								.filter((spec) => spec.step === i)
								.map((spec) => ({ spec, record: timers.all[spec.key] }))}
						/>
					);
				}}
			/>

			{elsewhere.length ? (
				<section
					aria-label="Temporizadores en marcha"
					className="fixed inset-x-0 bottom-[calc(var(--cook-dock)+0.25rem)] z-10 mx-auto flex w-full max-w-md gap-2 overflow-x-auto px-5 py-1"
				>
					<AnimatePresence initial={false}>
						{elsewhere.map((spec) => (
							<motion.div
								animate={{ opacity: 1, y: 0, scale: 1 }}
								exit={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
								initial={{ opacity: 0, y: reduce ? 0 : 14, scale: reduce ? 1 : 0.9 }}
								key={spec.key}
								transition={
									reduce ? { duration: 0 } : { type: "spring", duration: 0.4, bounce: 0.2 }
								}
							>
								<TimerChip onGo={go} record={timers.all[spec.key]} timer={spec} />
							</motion.div>
						))}
					</AnimatePresence>
				</section>
			) : null}
			<p className="sr-only" role="status">
				{finished.map((spec) => `Temporizador de ${spec.label}: listo.`).join(" ")}
			</p>

			<div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				<div className="glass flex w-full gap-2 rounded-[2rem] p-2">
					<GlassButton
						aria-label="Paso anterior"
						className="h-16! w-16! bg-fill px-0 text-ink [&_svg]:size-6!"
						disabled={nav.step === 0}
						icon={<Icon name="back" size={26} />}
						material="tinted"
						onClick={() => go(nav.step - 1)}
						size="xl"
					/>
					<GlassButton
						className="h-16! min-w-0 flex-1 justify-between gap-3 bg-(--cook-accent) px-5 text-[1.05rem] text-white [&_svg]:size-6!"
						icon={<Icon name={last ? "check" : "next"} size={26} />}
						material="tinted"
						onClick={() => go(nav.step + 1)}
						size="xl"
					>
						<span className="line-clamp-2 whitespace-normal text-left leading-tight">
							{last ? "Terminar" : stepTitle(steps[nav.step + 1] ?? step)}
						</span>
					</GlassButton>
				</div>
			</div>
		</main>
	);
}
