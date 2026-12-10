import type { ReactNode } from "react";
import type { Step } from "@/contract/week";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { stepTitle, type UseRow } from "./step-view.ts";
import { TimerCard, type TimerSpec } from "./timer-ui.tsx";
import type { TimerRecord } from "./timers.ts";

/** One row of what the step uses. Its tick is `aria-checked`; the drawing follows it in CSS. */
function UseFace({ food, hint, amount }: Pick<UseRow, "food" | "hint" | "amount">) {
	return (
		<>
			<span
				aria-hidden="true"
				className="cook-check grid size-7 shrink-0 place-items-center rounded-full"
			>
				<svg
					aria-hidden="true"
					className="size-4!"
					fill="none"
					height="16"
					stroke="#fff"
					strokeLinecap="round"
					strokeLinejoin="round"
					strokeWidth="3.2"
					viewBox="0 0 24 24"
					width="16"
				>
					<path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
				</svg>
			</span>
			<span className="cook-use-name min-w-0 flex-1 text-left text-lg leading-tight">
				{food}
				{hint ? (
					<>
						{" "}
						<small className="ml-1 text-ink2 text-sm">{hint}</small>
					</>
				) : null}
			</span>{" "}
			<b className="cook-use-amount shrink-0 text-lg tabular-nums">{amount}</b>
		</>
	);
}

/** A note with a small animated icon: what to look for, or a tip. */
function Note({
	icon,
	active,
	children,
}: {
	icon: "eye" | "bulb";
	active: boolean;
	children: ReactNode;
}) {
	return (
		<p className="flex gap-3 text-base text-ink2 leading-snug">
			<span className="mt-0.5 text-(--cook-accent) dark:text-accent-ink">
				<Icon name={icon} play={active} size={22} />
			</span>
			<span>{children}</span>
		</p>
	);
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

type StepPageProps = {
	step: Step;
	rows: UseRow[];
	timers: { spec: TimerSpec; record: TimerRecord | undefined }[];
	ticked: Set<string>;
	onTick: (row: string) => void;
	onTimer: (key: string, seconds: number) => void;
	/** The page is the one on show: its icons play. */
	active: boolean;
};

/** Everything a step says, below the stage: what to do, the timers, what it uses, what to watch for. */
export function StepPage({ step, rows, timers, ticked, onTick, onTimer, active }: StepPageProps) {
	// A short instruction is set bigger still: the cook reads it at arm's length.
	const big = step.text.length < 110;
	return (
		<div className="flex flex-col gap-5 px-5 pt-4 pb-[calc(var(--cook-dock)+3.5rem)]">
			<div>
				<h1 className="font-semibold text-ink2 text-lg leading-tight">{stepTitle(step)}</h1>
				<p
					className={`mt-1.5 font-bold text-ink tracking-tight ${big ? "text-[1.8rem] leading-[1.18]" : "text-[1.45rem] leading-[1.22]"}`}
				>
					{step.text}
				</p>
			</div>
			{timers.length ? (
				<div className="flex flex-col gap-2.5">
					{timers.map(({ spec, record }) => (
						<TimerCard key={spec.key} onTap={onTimer} record={record} timer={spec} />
					))}
				</div>
			) : null}
			{rows.length ? (
				<ul aria-label="Ingredientes de este paso" className="glass overflow-hidden rounded-card">
					{rows.map((row) => (
						<li className="border-line border-b last:border-b-0" key={row.id}>
							<GlassButton
								aria-checked={ticked.has(row.id)}
								className="min-h-14 w-full justify-start gap-3 rounded-none px-4 py-2 text-ink"
								material="tinted"
								onClick={() => onTick(row.id)}
								pull={false}
								role="checkbox"
								size="lg"
							>
								<UseFace amount={row.amount} food={row.food} hint={row.hint} />
							</GlassButton>
						</li>
					))}
				</ul>
			) : null}
			{step.cue ? (
				<Note active={active} icon="eye">
					<b className="text-ink">Listo cuando</b> {lowerFirst(step.cue)}
				</Note>
			) : null}
			{step.tip ? (
				<Note active={active} icon="bulb">
					{step.tip}
				</Note>
			) : null}
		</div>
	);
}
