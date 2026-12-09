import { createFileRoute } from "@tanstack/react-router";
import { Screen } from "@/shared/ui/screen";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	return (
		<Screen align="center">
			<h1 className="font-semibold text-3xl">Tanda</h1>
			<p className="mt-2 text-neutral-600">Todavía no hay ninguna semana publicada.</p>
		</Screen>
	);
}
