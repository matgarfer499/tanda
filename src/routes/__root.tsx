import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect } from "@tanstack/react-router";
import { KonstaProvider } from "konsta/react";
import { useTimerAlarms } from "@/features/cook/timer-alarms";
import { token } from "@/shared/data/api";
import { AppBadge } from "@/shared/data/app-badge";
import { useFlushOnReturn } from "@/shared/data/week";
import { Toaster } from "@/shared/ui/toast";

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
		// Konsta's own `App` wrapper is not used: it is a 100vh box, taller than what Safari shows.
		// Its two classes (`k-ios`, `safe-areas`) are on <html>.
		<KonstaProvider theme="ios" dark>
			<AppBadge />
			<Outlet />
			<Toaster />
		</KonstaProvider>
	);
}
