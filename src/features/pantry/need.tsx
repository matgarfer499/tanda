import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/shared/icons";
import { DishPhoto } from "@/shared/ui/dish-photo";
import { Roll } from "./roll";
import { missingFor } from "./stock";
import type { Tonight } from "./tonight";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** "Lentejas estofadas" read after "de hoy,": the dish's name starts lowercase. */
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * Today's dish against what is at home: "Tienes todo", or what is missing, ingredient by
 * ingredient. Free seasoning is never missing.
 */
export function Need({ tonight, has }: { tonight: Tonight; has: (foodId: string) => boolean }) {
	const { meal, recipe, dish, method } = tonight;
	const { missing, total } = missingFor(method.ingredients, has);
	const headline = missing.length
		? `Te ${missing.length === 1 ? "falta" : "faltan"} ${missing.length}\u00a0de\u00a0${total} ingredientes`
		: "Tienes todo";
	return (
		<section aria-labelledby="need-title" className="glass mt-5 rounded-card p-4">
			<div className="flex items-center gap-3">
				<DishPhoto
					recipeId={dish.recipe}
					recipe={recipe}
					className="size-14 shrink-0 rounded-2xl"
				/>
				<div className="min-w-0 flex-1">
					<p className="text-ink2 text-sm">
						Para la {meal.meal.toLowerCase()} de hoy, {lower(recipe.title)}
					</p>
					<h2 id="need-title" className="font-bold text-xl leading-snug">
						<Roll className="block" text={headline} value={missing.length} />
					</h2>
				</div>
				<AnimatePresence>
					{missing.length === 0 ? (
						<motion.span
							key="ok"
							className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-accent"
							initial={{ opacity: 0, scale: 0.6 }}
							animate={{ opacity: 1, scale: 1 }}
							exit={{ opacity: 0, scale: 0.6 }}
							transition={{ type: "spring", duration: 0.4, bounce: 0.35 }}
						>
							<Icon name="check" size={20} play={missing.length} />
						</motion.span>
					) : null}
				</AnimatePresence>
			</div>
			<ul className="mt-3 flex flex-wrap gap-2 empty:hidden" aria-label="Lo que te falta">
				<AnimatePresence mode="popLayout" initial={false}>
					{missing.map((ingredient) => (
						<motion.li
							key={ingredient.food_id}
							layout="position"
							className="rounded-full border-2 border-hot px-3 py-1 font-semibold text-sm"
							initial={{ opacity: 0, scale: 0.9 }}
							animate={{ opacity: 1, scale: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
							exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.18, ease: EASE_OUT } }}
						>
							{ingredient.food}
						</motion.li>
					))}
				</AnimatePresence>
			</ul>
		</section>
	);
}
