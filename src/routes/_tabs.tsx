import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Loading, Problem } from "@/shared/ui/states";
import { TabBar } from "@/shared/ui/tab-bar";

export const Route = createFileRoute("/_tabs")({
	component: Tabs,
	pendingComponent: Loading,
	errorComponent: Problem,
});

function Tabs() {
	return (
		<>
			<Outlet />
			<TabBar />
		</>
	);
}
