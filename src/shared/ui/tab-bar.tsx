import { useLocation, useNavigate } from "@tanstack/react-router";
import { Tabbar, TabbarLink, ToolbarPane } from "konsta/react";
import { useRef } from "react";
import { Icon, type IconName } from "@/shared/icons";

const TABS = [
	{ value: "/", label: "Hoy", icon: "home" },
	{ value: "/semana", label: "Semana", icon: "calendar" },
	{ value: "/compra", label: "Compra", icon: "cart" },
	{ value: "/despensa", label: "Despensa", icon: "pantry" },
] as const satisfies readonly { value: string; label: string; icon: IconName }[];
type Tab = (typeof TABS)[number]["value"];

/**
 * The four destinations, floating under the thumb: Konsta's iOS tab bar, whose lens slides to
 * the chosen one. It is the screen's one sheet of frosted glass; Konsta's second, a faint blur
 * strip behind the bar, is taken out, and its fade to the page's colour stays.
 */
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
		<Tabbar
			icons
			labels
			// 64 pt, as the design has it: Konsta's 4rem is 68 at this app's 17 px root.
			innerClassName="h-[64px]!"
			colors={{ bgIos: "bg-gradient-to-t from-page to-transparent" }}
			className="pointer-events-none fixed inset-x-0 bottom-0 mx-auto max-w-md [&>div:first-child]:hidden"
		>
			<ToolbarPane role="radiogroup" aria-label="Secciones" className="pointer-events-auto">
				{TABS.map((tab) => (
					<TabbarLink
						key={tab.value}
						component="button"
						role="radio"
						aria-checked={tab.value === current}
						active={tab.value === current}
						colors={{ textIos: "text-ink2", textActiveIos: "text-accent-ink" }}
						onClick={() => void navigate({ to: tab.value })}
						icon={<Icon name={tab.icon} size={26} play={visits.count[tab.value]} />}
						// Konsta pads a tab for a wide bar; on a 320 pt phone "Despensa" needs the room.
						className="px-1!"
						label={<span className="text-[11px]">{tab.label}</span>}
					/>
				))}
			</ToolbarPane>
		</Tabbar>
	);
}
