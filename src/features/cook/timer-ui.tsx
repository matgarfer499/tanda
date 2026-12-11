/**
 * Timers on screen: the card on a step, and the chip of a timer that runs on another step.
 *
 * A glass button repeats a blur-in whenever what it shows changes, which would happen every
 * second for a dial. So what ticks lives in a face whose props never change, and reads its time
 * from a context; the button around it only ever sees the same element.
 */
import { createContext, type ReactNode, useContext } from "react";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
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
const ViewContext = createContext<View>({ phase: "idle", left: 0, arc: 0 });

/** Reads the clock while the timer runs and hands what to draw to `children`. */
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
	const view: View = {
		phase: phase(record, now),
		left: secondsLeft(remainingMs(record, seconds, now)),
		arc: elapsed(record, seconds, now),
	};
	return <ViewContext value={view}>{children(view)}</ViewContext>;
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
function Ring() {
	const { phase: now, arc } = useContext(ViewContext);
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

/** What ticks: the dial and what it times. Constant props, so the glass around it stays calm. */
function CardFace({ label, range }: { label: string; range: string }) {
	const { phase: now, left } = useContext(ViewContext);
	return (
		<>
			<Ring />
			<span className="flex min-w-0 flex-1 flex-col items-start text-left">
				<span
					className="font-bold text-3xl tabular-nums leading-none"
					role="timer"
					aria-label={now === "done" ? "Listo" : undefined}
				>
					{now === "done" ? "Listo" : clock(left)}
				</span>
				<span className="mt-1 text-sm font-medium leading-tight opacity-80">
					{label}, {range}
				</span>
			</span>
		</>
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
					<GlassButton
						aria-label={action(view.phase, timer.label)}
						className={`cook-timer min-h-[4.75rem] min-w-0 flex-1 justify-start gap-3 rounded-card px-3.5 text-ink ${
							view.phase === "idle" ? "bg-fill" : ""
						}`}
						data-phase={view.phase}
						material="tinted"
						onClick={() => {
							unlockAudio();
							onTap(timer.key, timer.seconds, timer.label);
						}}
						pull={false}
						size="lg"
					>
						<CardFace label={timer.label} range={range} />
					</GlassButton>
					<GlassButton
						asChild
						className="min-h-[4.75rem] w-[4.5rem] flex-col gap-0.5 rounded-card bg-fill px-1 text-ink"
						material="tinted"
						pull={false}
						size="lg"
					>
						<a
							aria-label="Temporizador del sistema"
							// A link dragged with a mouse starts the browser's own drag and ends the swipe.
							draggable={false}
							href={systemTimerUrl(
								Math.max(1, Math.ceil(remainingMs(record, timer.seconds, Date.now()) / 1000)),
							)}
						>
							<SystemFace />
						</a>
					</GlassButton>
				</div>
			)}
		</Live>
	);
}

function SystemFace() {
	return (
		<>
			<Icon name="clock" size={22} />
			<span className="text-xs font-semibold leading-tight">Sistema</span>
		</>
	);
}

function ChipFace({ label }: { label: string }) {
	const { phase: now, left } = useContext(ViewContext);
	return (
		<>
			<Icon name={now === "done" ? "bell" : "timer"} play={now} size={18} />
			<span className="max-w-[7rem] truncate">{label}</span>
			<span className="font-bold tabular-nums">{now === "done" ? "listo" : clock(left)}</span>
		</>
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
			{(view) => (
				<GlassButton
					aria-label={`${timer.label}: ${view.phase === "done" ? "listo" : clock(view.left)}. Ir a su paso`}
					className={`cook-chip h-11! shrink-0 gap-1.5 px-3.5 text-ink ${view.phase === "done" ? "" : "bg-fill"}`}
					data-phase={view.phase}
					material="tinted"
					onClick={() => onGo(timer.step)}
					pull={false}
					size="md"
				>
					<ChipFace label={timer.label} />
				</GlassButton>
			)}
		</Live>
	);
}
