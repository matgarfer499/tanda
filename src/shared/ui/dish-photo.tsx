import type { Recipe } from "@/contract/week";
import { usePhoto } from "@/shared/data/photos";

/** The picture to show for a dish: the cook's own photo first, then the published one. */
export function useDishImage(recipeId: string, recipe: Recipe | undefined): string | null {
	const own = usePhoto(recipeId);
	return own ?? recipe?.image?.url ?? null;
}

/** A stable hue per dish, for the tile and the backdrop of a dish with no picture. */
export function dishHue(recipeId: string): number {
	let hash = 0;
	for (const char of recipeId) hash = (hash * 31 + char.charCodeAt(0)) % 360;
	return hash;
}

type DishPhotoProps = { recipeId: string; recipe: Recipe | undefined; className?: string };

/**
 * The dish's picture filling its box (give the box a size and a radius), or a tinted tile with
 * the dish's initial when there is none. Decorative: the dish's name is always next to it.
 */
export function DishPhoto({ recipeId, recipe, className = "" }: DishPhotoProps) {
	const src = useDishImage(recipeId, recipe);
	if (src) {
		return <img src={src} alt="" className={`object-cover ${className}`} draggable={false} />;
	}
	return (
		<span
			aria-hidden="true"
			className={`grid place-items-center font-bold text-white/90 ${className}`}
			style={{
				background: `linear-gradient(140deg, hsl(${dishHue(recipeId)} 55% 62%), hsl(${dishHue(recipeId) + 40} 50% 42%))`,
			}}
		>
			{recipe?.title.charAt(0) ?? ""}
		</span>
	);
}

/**
 * The colours of the dish, out of focus, behind the whole screen: what the glass is glass over.
 * Fixed and behind everything; hidden when the system asks for less transparency.
 */
export function Ambient({ recipeId, recipe }: { recipeId: string; recipe: Recipe | undefined }) {
	const src = useDishImage(recipeId, recipe);
	const hue = dishHue(recipeId);
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none fixed -inset-16 -z-10 bg-center bg-cover opacity-(--ambient-opacity) blur-3xl saturate-150 transition-[background-image] duration-700"
			style={{
				backgroundImage: src
					? `url("${src}")`
					: `radial-gradient(at 20% 15%, hsl(${hue} 70% 72%), transparent 60%), radial-gradient(at 85% 40%, hsl(${hue + 50} 65% 62%), transparent 55%), radial-gradient(at 40% 95%, hsl(${hue - 40} 55% 48%), transparent 60%)`,
			}}
		/>
	);
}
