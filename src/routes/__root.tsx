import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect } from "@tanstack/react-router";
import { useTimerAlarms } from "@/features/cook/timer-alarms";
import { token } from "@/shared/data/api";
import { AppBadge } from "@/shared/data/app-badge";
import { useFlushOnReturn } from "@/shared/data/week";
import { GlassStyles } from "@/shared/liquid-glass";
import { GlassToaster } from "@/shared/liquid-glass/glass-toast";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	// Nothing can be read without the token: the first visit goes to where it is pasted.
	beforeLoad: ({ location }) => {
		if (!token.get() && location.pathname !== "/ajustes") throw redirect({ to: "/ajustes" });
	},
	component: Root,
});

function Root() {
	useFlushOnReturn();
	useTimerAlarms();
	return (
		<>
			<GlassStyles />
			<AppBadge />
			<Outlet />
			<GlassToaster
				side="top"
				aria-label="Avisos"
				labels={{ less: "Ver menos", clear: "Borrar" }}
			/>
		</>
	);
}
