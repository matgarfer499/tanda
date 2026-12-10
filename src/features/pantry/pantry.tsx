import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useMemo } from "react";
import { usePantry, useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { Ambient } from "@/shared/ui/dish-photo";
import { Roll } from "@/shared/ui/roll";
import { Screen } from "@/shared/ui/screen";
import { AddForm } from "./add-form";
import { Need } from "./need";
import { groupStock, stepAmount } from "./stock";
import { StockRow } from "./stock-row";
import { tonightsDish } from "./tonight";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function Pantry() {
	const { week, days, today } = useTanda();
	const pantry = usePantry();
	const tonight = tonightsDish(days, week.recipes, today);
	const sections = useMemo(() => groupStock(pantry.items), [pantry.items]);

	return (
		<MotionConfig reducedMotion="user">
			{tonight ? <Ambient recipeId={tonight.dish.recipe} recipe={tonight.recipe} /> : null}
			<Screen className="pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.5rem)]">
				<header className="pt-1">
					<p className="font-semibold text-ink2 text-sm">Lo que tienes en casa</p>
					<h1 className="font-bold text-4xl leading-tight">Despensa</h1>
				</header>

				{tonight ? <Need tonight={tonight} has={pantry.has} /> : null}

				{pantry.items.length === 0 ? (
					<motion.div
						initial={{ opacity: 0, y: 12 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.3, ease: EASE_OUT }}
						className="glass mt-6 flex flex-col items-center gap-3 rounded-card px-6 py-8 text-center"
					>
						<span className="grid size-14 place-items-center rounded-full bg-fill text-ink2">
							<Icon name="pantry" size={28} />
						</span>
						<p className="max-w-64 text-ink2">
							La despensa está vacía. Lo que compres aparecerá aquí, y puedes añadir lo que ya
							tienes.
						</p>
					</motion.div>
				) : null}

				<AnimatePresence mode="popLayout" initial={false}>
					{sections.map(({ section, items }) => (
						<motion.section key={section} layout="position" aria-label={section} className="mt-6">
							<motion.div
								className="flex items-baseline justify-between px-1 pb-2"
								variants={{ out: { opacity: 0, transition: { duration: 0.2 } } }}
								exit="out"
							>
								<h2 className="font-semibold text-ink2 text-sm">{section}</h2>
								<Roll
									className="inline-block font-semibold text-ink2 text-sm tabular-nums"
									text={String(items.length)}
									value={items.length}
								/>
							</motion.div>
							<motion.div
								className="glass relative rounded-card"
								variants={{ out: { opacity: 0, transition: { duration: 0.2 } } }}
								exit="out"
							>
								<ul className="relative">
									<AnimatePresence mode="popLayout" initial={false} propagate>
										{items.map((item) => (
											<StockRow
												key={`${item.food_id}/${item.amount.unit}`}
												item={item}
												onStep={(direction) =>
													pantry.set({ ...item, amount: stepAmount(item.amount, direction) })
												}
											/>
										))}
									</AnimatePresence>
								</ul>
							</motion.div>
						</motion.section>
					))}
				</AnimatePresence>

				<AddForm week={week} />

				<p className="mt-6 px-1 text-ink2 text-sm">
					El coach ve esta lista al preparar la semana y puede proponerte recetas con lo que tienes.
				</p>
			</Screen>
		</MotionConfig>
	);
}
