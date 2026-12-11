import type { ReactNode } from "react";
import type { Step } from "@/contract/week";
import { Icon } from "@/shared/icons";
import { CheckMark } from "@/shared/ui/check";
import { lowerFirst } from "@/shared/ui/words";
import { stepTitle, type UseRow } from "./step-view.ts";
import { TimerCard, type TimerSpec } from "./timer-ui.tsx";
import type { TimerRecord } from "./timers.ts";

/** One row of what the step uses: the row is the checkbox, the mark is its drawing. */
function UseFace({
	food,
	hint,
	amount,
	checked,
}: Pick<UseRow, "food" | "hint" | "amount"> & { checked: boolean }) {
	return (
		<>
			<CheckMark checked={checked} className="[&>i]:size-7" />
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

type StepPageProps = {
	step: Step;
	rows: UseRow[];
	timers: { spec: TimerSpec; record: TimerRecord | undefined }[];
	ticked: Set<string>;
	onTick: (row: string) => void;
	onTimer: (key: string, seconds: number, label: string) => void;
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
				<ul aria-label="Ingredientes de este paso" className="card overflow-hidden rounded-card">
					{rows.map((row) => (
						<li className="border-line border-b last:border-b-0" key={row.id}>
							{/* biome-ignore lint/a11y/useSemanticElements: Konsta's own checkbox input is display:none, so the row is the control */}
							<button
								aria-checked={ticked.has(row.id)}
								className="cook-use press flex min-h-14 w-full items-center gap-3 px-4 py-2 text-ink"
								onClick={() => onTick(row.id)}
								role="checkbox"
								type="button"
							>
								<UseFace
									amount={row.amount}
									checked={ticked.has(row.id)}
									food={row.food}
									hint={row.hint}
								/>
							</button>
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
