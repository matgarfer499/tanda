/** What the cook gave this dish the last time it was made: the point of a rating is the next time. */
import { useQuery } from "@tanstack/react-query";
import type { Rating, WriteBacks } from "@/contract/write-back";
import { read } from "@/shared/data/api";

/** How many earlier weeks are looked through: about two months of menus. */
const WEEKS_BACK = 8;

/** The newest rating of `recipe` in a week before `weekId`, or `null`. Never an error: a note, not a need. */
export function usePreviousRating(recipe: string, weekId: string) {
	return useQuery({
		queryKey: ["previous-rating", recipe, weekId],
		retry: false,
		queryFn: async (): Promise<Rating | null> => {
			const { weeks } = await read<{ weeks: { week_id: string }[] }>("/weeks");
			// The list is newest first.
			const earlier = weeks.filter((week) => week.week_id < weekId).slice(0, WEEKS_BACK);
			const found = await Promise.all(
				earlier.map(async (week) => {
					const back = await read<WriteBacks>(`/weeks/${week.week_id}/write-backs`);
					// A rating stored before the five stars has none to show.
					return back.ratings.find(
						(rating) => rating.recipe === recipe && typeof rating.stars === "number",
					);
				}),
			);
			return found.find((rating) => rating) ?? null;
		},
	});
}
