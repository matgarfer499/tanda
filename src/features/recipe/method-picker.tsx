import { tv } from "tailwind-variants";
import type { Method } from "@/contract/week";
import { Vessel } from "@/shared/icons";
import { methodUtensil } from "@/shared/method";
import { CheckMark } from "@/shared/ui/check";
import { timeLine } from "./model";

/**
 * The chosen method's drawing comes alive (its fan turns, its oven glows); the others stay still.
 * The check swells in the way a shopping line's does, a transition so a quick second tap turns it.
 */
const row = tv({
	slots: {
		base: "press group flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left",
		label: "block font-bold text-ink",
		mark: "transition-transform duration-200 ease-swell group-active:scale-85 [&_svg]:transition-transform [&_svg]:duration-200 [&_svg]:ease-swell",
	},
	variants: {
		chosen: {
			true: {},
			false: { mark: "[&>i]:border-ink2 [&_svg]:scale-50" },
		},
	},
});

/**
 * How to cook the dish: one row per method, with its appliance, its time and a check on the one
 * chosen. Each row is a radio (the row is the control; Konsta draws the mark). Shown only when
 * there is a choice to make.
 */
export function MethodPicker({
	methods,
	chosen,
	onChoose,
}: {
	methods: Method[];
	chosen: string;
	onChoose: (id: string) => void;
}) {
	if (methods.length < 2) return null;
	return (
		<div
			role="radiogroup"
			aria-label="Cómo cocinarlo"
			className="card overflow-clip rounded-card divide-y divide-line"
		>
			{methods.map((method) => {
				const on = method.id === chosen;
				const s = row({ chosen: on });
				return (
					// biome-ignore lint/a11y/useSemanticElements: a native radio cannot hold the drawing and the words, and the app draws no bare ones
					<button
						key={method.id}
						type="button"
						role="radio"
						aria-checked={on}
						className={s.base()}
						onClick={() => onChoose(method.id)}
					>
						<Vessel
							utensil={methodUtensil(method)}
							hot={on}
							level={on ? 3 : 0}
							still={!on}
							size={44}
							className={`h-[33px]! w-11! shrink-0 ${on ? "text-ink" : "text-ink2"}`}
						/>
						<span className="min-w-0 flex-1">
							<b className={s.label()}>{method.label}</b>
							<small className="block text-ink2 text-sm">{timeLine(method)}</small>
						</span>
						<CheckMark checked={on} className={s.mark()} />
					</button>
				);
			})}
		</div>
	);
}
