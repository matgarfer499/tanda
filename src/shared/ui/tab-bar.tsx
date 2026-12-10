import { useLocation, useNavigate } from "@tanstack/react-router";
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
	return (
		<div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
			<GlassTabs<Tab>
				aria-label="Secciones"
				size="lg"
				className="pointer-events-auto w-full max-w-md"
				value={current}
				onValueChange={(to) => void navigate({ to })}
				options={TABS.map((tab) => ({
					value: tab.value,
					label: tab.label,
					// The icon plays its animation when its tab becomes the current one.
					icon: <Icon name={tab.icon} play={current === tab.value} />,
				}))}
			/>
		</div>
	);
}
