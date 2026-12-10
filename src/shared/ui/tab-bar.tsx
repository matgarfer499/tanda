import { useLocation, useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { Icon, type IconName } from "@/shared/icons";
import { GlassTabs } from "@/shared/liquid-glass";

const TABS = [
	{ value: "/", label: "Hoy", icon: "home" },
	{ value: "/semana", label: "Semana", icon: "calendar" },
	{ value: "/compra", label: "Compra", icon: "cart" },
	{ value: "/despensa", label: "Despensa", icon: "pantry" },
] as const satisfies readonly { value: string; label: string; icon: IconName }[];
type Tab = (typeof TABS)[number]["value"];

/** The four destinations, floating under the thumb. The selection travels as a lens of glass. */
export function TabBar() {
	const { pathname } = useLocation();
	const navigate = useNavigate();
	const current = TABS.find((tab) => tab.value === pathname)?.value ?? null;
	// How many times each tab was chosen: its icon plays on arrival, not when it is left.
	const visits = useRef<{ last: Tab | null; count: Partial<Record<Tab, number>> }>({
		last: current,
		count: {},
	}).current;
	if (current && current !== visits.last) visits.count[current] = (visits.count[current] ?? 0) + 1;
	visits.last = current;
	return (
		<div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
			<GlassTabs<Tab>
				aria-label="Secciones"
				size="lg"
				// Four equal columns, icon over word, as a tab bar: the kit lays them out in a row.
				className="glass pointer-events-auto w-full max-w-md [&_[role=radio]]:h-15 [&_[role=radio]]:flex-1 [&_[role=radio]]:px-0"
				value={current}
				onValueChange={(to) => void navigate({ to })}
				options={TABS.map((tab) => ({
					value: tab.value,
					"aria-label": tab.label,
					label: (
						<span className="flex flex-col items-center gap-0.5 text-xs">
							<Icon name={tab.icon} play={visits.count[tab.value]} />
							{tab.label}
						</span>
					),
				}))}
			/>
		</div>
	);
}
