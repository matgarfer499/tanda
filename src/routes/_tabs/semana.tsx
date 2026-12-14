import { createFileRoute } from "@tanstack/react-router";
import { WeekScreen } from "@/features/week/week";
import { dishSearch } from "@/shared/ui/search";

export const Route = createFileRoute("/_tabs/semana")({
	// The week on show, when it is not the one with today: kept in the URL so coming back from a
	// recipe finds it again. Only its date is read, as for a recipe.
	validateSearch: (search): { week?: string } => {
		const { week } = dishSearch(search);
		return week ? { week } : {};
	},
	component: () => <WeekScreen wanted={Route.useSearch().week} />,
});
