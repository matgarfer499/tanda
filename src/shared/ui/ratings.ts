import type { WriteBacks } from "@/contract/write-back";
import type { IconName } from "@/shared/icons";

export type Rating = WriteBacks["ratings"][number]["rating"];

/** The four ratings, as the recipe and the end of cook mode offer them. */
export const RATINGS: { value: Rating; label: string; icon: IconName }[] = [
	{ value: "loved", label: "Me encantó", icon: "loved" },
	{ value: "liked", label: "Me gustó", icon: "liked" },
	{ value: "disliked", label: "No me gustó", icon: "disliked" },
	{ value: "never_again", label: "Nunca más", icon: "never-again" },
];
