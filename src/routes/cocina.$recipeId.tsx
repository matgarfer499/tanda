import { createFileRoute } from "@tanstack/react-router";
import { CookScreen } from "@/features/cook/cook";
import { dishSearch } from "@/shared/ui/search";
import { Loading, Problem } from "@/shared/ui/states";

export const Route = createFileRoute("/cocina/$recipeId")({
	validateSearch: dishSearch,
	component: () => <CookScreen recipeId={Route.useParams().recipeId} search={Route.useSearch()} />,
	pendingComponent: Loading,
	errorComponent: Problem,
});
