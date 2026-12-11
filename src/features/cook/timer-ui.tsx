/**
 * Timers on screen: the card on a step, and the chip of a timer that runs on another step.
 * `cook.css` colours both by `data-phase`.
 */
import { Button } from "konsta/react";
import type { ReactNode } from "react";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { unlockAudio } from "./alarm.ts";
import { useNow } from "./timer-store.ts";
import {
	clock,
	elapsed,
	type Phase,
	phase,
	rangeLabel,
	remainingMs,
	secondsLeft,
	systemTimerUrl,
	type TimerRecord,
} from "./timers.ts";

/** A timer of the method being cooked, with where it lives. */
export type TimerSpec = {
	key: string;
	label: string;
	seconds: number;
	maxSeconds: number | undefined;
	/** Index of the step it belongs to. */
	step: number;
};

type View = { phase: Phase; left: number; arc: number };

/** Reads the clock while the timer runs and hands what to draw to `children`: only it ticks. */
function Live({
	record,
	seconds,
	children,
}: {
	record: TimerRecord | undefined;
	seconds: number;
	children: (view: View) => ReactNode;
}) {
	const now = useNow(record?.status === "running");
	return children({
		phase: phase(record, now),
		left: secondsLeft(remainingMs(record, seconds, now)),
		arc: elapsed(record, seconds, now),
	});
}

/** What a tap on the card does, for a screen reader. */
const action = (now: Phase, label: string) =>
	({
		idle: `Iniciar el temporizador de ${label}`,
		running: `Pausar el temporizador de ${label}`,
		paused: `Reanudar el temporizador de ${label}`,
		done: `Quitar el aviso de ${label}`,
	})[now];

/** The ring: its arc is what is left, and it turns hot when the time is up. */
function Ring({ phase: now, arc }: View) {
	return (
		<span
			className="cook-ring relative grid size-[3.25rem] shrink-0 place-items-center"
			data-phase={now}
		>
			<svg
				aria-hidden="true"
				className="absolute inset-0 size-full! -rotate-90"
				viewBox="0 0 44 44"
			>
				<circle className="cook-ring-track" cx="22" cy="22" r="19" />
				<circle
					className="cook-ring-arc"
					cx="22"
					cy="22"
					pathLength="1"
					r="19"
					style={{ strokeDashoffset: now === "done" ? 0 : arc }}
				/>
			</svg>
			<Icon
				name={now === "running" ? "pause" : now === "done" ? "bell" : "play"}
				play={now}
				size={22}
			/>
		</span>
	);
}

/** The timer of a step: tap to start, pause, resume or dismiss, and a way to hand it to the system. */
export function TimerCard({
	timer,
	record,
	onTap,
}: {
	timer: TimerSpec;
	record: TimerRecord | undefined;
	onTap: (key: string, seconds: number, label: string) => void;
}) {
	const range = rangeLabel(timer.seconds, timer.maxSeconds);
	return (
		<Live record={record} seconds={timer.seconds}>
			{(view) => (
				<div className="flex items-stretch gap-2">
					<Button
						aria-label={action(view.phase, timer.label)}
						// The "time is up" ping spreads past the card's edge.
						className="cook-timer h-auto min-h-[4.75rem] min-w-0 flex-1 justify-start gap-3 overflow-visible rounded-(--radius-card) px-3.5"
						colors={NEUTRAL}
						data-phase={view.phase}
						onClick={() => {
							unlockAudio();
							onTap(timer.key, timer.seconds, timer.label);
						}}
						tonal
					>
						<Ring {...view} />
						<span className="flex min-w-0 flex-1 flex-col items-start text-left">
							<span
								aria-label={view.phase === "done" ? "Listo" : undefined}
								className="font-bold text-3xl tabular-nums leading-none"
								role="timer"
							>
								{view.phase === "done" ? "Listo" : clock(view.left)}
							</span>
							<span className="mt-1 font-medium text-sm leading-tight opacity-80">
								{timer.label}, {range}
							</span>
						</span>
					</Button>
					<Button
						aria-label="Temporizador del sistema"
						className="h-auto min-h-[4.75rem] w-[4.5rem] flex-col gap-0.5 rounded-(--radius-card) px-1"
						colors={NEUTRAL}
						// A link dragged with a mouse starts the browser's own drag and ends the swipe.
						draggable={false}
						href={systemTimerUrl(
							Math.max(1, Math.ceil(remainingMs(record, timer.seconds, Date.now()) / 1000)),
						)}
						inline
						// Konsta calls everything it draws as a button a button; this one goes somewhere.
						role="link"
						tonal
					>
						<Icon name="clock" size={22} />
						<span className="font-semibold text-xs leading-tight">Sistema</span>
					</Button>
				</div>
			)}
		</Live>
	);
}

/** A timer that runs on another step, small and always in sight; tapping it goes to its step. */
export function TimerChip({
	timer,
	record,
	onGo,
}: {
	timer: TimerSpec;
	record: TimerRecord | undefined;
	onGo: (step: number) => void;
}) {
	return (
		<Live record={record} seconds={timer.seconds}>
			{({ phase: now, left }) => (
				<Button
					aria-label={`${timer.label}: ${now === "done" ? "listo" : clock(left)}. Ir a su paso`}
					className="cook-chip h-11 shrink-0 gap-1.5 overflow-visible px-3.5"
					colors={NEUTRAL}
					data-phase={now}
					inline
					onClick={() => onGo(timer.step)}
					rounded
					tonal
				>
					<Icon name={now === "done" ? "bell" : "timer"} play={now} size={18} />
					<span className="max-w-[7rem] truncate">{timer.label}</span>
					<span className="font-bold tabular-nums">{now === "done" ? "listo" : clock(left)}</span>
				</Button>
			)}
		</Live>
	);
}
