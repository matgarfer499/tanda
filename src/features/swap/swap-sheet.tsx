import { Button } from "konsta/react";
import { useRef } from "react";
import { dayName, dayNumber, describeMeal, swapOptions } from "@/features/week/meals";
import type { Tanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { DishPhoto } from "@/shared/ui/dish-photo";
import { Sheet } from "@/shared/ui/sheet";
import { toast } from "@/shared/ui/toast";

/**
 * The meal slot of the other days to trade places with. A plain swap: it asks nothing and
 * warns of nothing. Choosing a day swaps, says so in a toast and closes.
 */
export function SwapSheet({
	tanda,
	mealId,
	onClose,
}: {
	tanda: Tanda;
	/** The slot being swapped; null while the sheet is closed. */
	mealId: string | null;
	onClose: () => void;
}) {
	// The sheet keeps its words while it slides out, after `mealId` has gone.
	const shown = useRef<string | null>(null);
	if (mealId) shown.current = mealId;
	const id = mealId ?? shown.current;

	const day = tanda.days.find((candidate) => candidate.meals.some((meal) => meal.id === id));
	const slot = day?.meals.find((meal) => meal.id === id);
	const options = id ? swapOptions(tanda.days, id, tanda.today) : [];
	const now = slot ? describeMeal(slot, tanda.week.recipes) : undefined;

	return (
		<Sheet
			open={mealId !== null}
			onClose={onClose}
			title={
				slot && day
					? `Cambiar ${slot.meal.toLowerCase()} del ${dayName(day.date).toLowerCase()}`
					: "Cambiar comida"
			}
			description={now ? `Ahora: ${now.title}. Elige con qué día la intercambias.` : ""}
		>
			<div className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain">
				{options.map((option) => {
					const line = describeMeal(option.meal, tanda.week.recipes);
					return (
						<Button
							key={option.meal.id}
							clear
							colors={{ textIos: "text-ink", clearBgIos: "bg-transparent active:bg-fill" }}
							className="h-auto min-h-16 shrink-0 justify-start gap-3 rounded-2xl px-2 py-2 text-left font-normal"
							onClick={() => {
								if (!slot || !day) return;
								tanda.swapMeals(slot.id, option.meal.id);
								toast.success(`${slot.meal} intercambiada`, {
									description: `${dayName(day.date)} y ${dayName(option.day.date).toLowerCase()}`,
								});
								onClose();
							}}
						>
							{line.recipeId ? (
								<DishPhoto
									recipeId={line.recipeId}
									recipe={line.recipe}
									className="size-12 shrink-0 rounded-[14px]"
								/>
							) : (
								<span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-fill text-ink2">
									<Icon name="eat-out" size={22} />
								</span>
							)}
							<span className="min-w-0 flex-1">
								<span className="block font-medium text-ink2 text-sm">
									{dayName(option.day.date)} {dayNumber(option.day.date)}
								</span>
								<span className="block font-semibold text-base leading-snug">{line.title}</span>
							</span>
						</Button>
					);
				})}
			</div>
			<Button large rounded tonal colors={NEUTRAL} className="mt-3 shrink-0" onClick={onClose}>
				Cancelar
			</Button>
		</Sheet>
	);
}
