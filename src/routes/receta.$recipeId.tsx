import { createFileRoute } from "@tanstack/react-router";
import { RecipeScreen } from "@/features/recipe/recipe";
import { dishSearch } from "@/shared/ui/search";
import { Loading, Problem } from "@/shared/ui/states";

export const Route = createFileRoute("/receta/$recipeId")({
	validateSearch: dishSearch,
	component: () => (
		<RecipeScreen recipeId={Route.useParams().recipeId} search={Route.useSearch()} />
	),
	pendingComponent: Loading,
	errorComponent: Problem,
});
