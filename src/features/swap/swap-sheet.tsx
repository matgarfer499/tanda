import { useRef } from "react";
import { dayName, dayNumber, describeMeal, swapOptions } from "@/features/week/meals";
import type { Tanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import {
	GlassDialog,
	GlassDialogClose,
	GlassDialogContent,
	GlassDialogDescription,
	GlassDialogFooter,
	GlassDialogTitle,
} from "@/shared/liquid-glass/glass-dialog";
import { toast } from "@/shared/liquid-glass/glass-toast";
import { DishPhoto } from "@/shared/ui/dish-photo";

/**
 * The kit's dialog is a pane in the middle; UI SDK's own `presentation="sheet"` turns the same
 * dialog into a bottom sheet that follows the finger, can be caught mid-flight, is closed by a
 * swipe down, a tap outside or Escape, and is announced as a dialog. The kit's types leave the
 * prop out, so it travels in an object.
 */
const AS_SHEET = { presentation: "sheet" } as const;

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
		<GlassDialog
			open={mealId !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			{...AS_SHEET}
		>
			<GlassDialogContent
				initialFocus="content"
				className="m-0! w-full! max-w-none! rounded-b-none! [transition:none]! scale-100! data-[starting-style]:scale-100! data-[starting-style]:opacity-100! data-[ending-style]:scale-100! data-[ending-style]:opacity-100! px-4! pt-3! pb-[max(1rem,env(safe-area-inset-bottom))]! text-ink"
			>
				<span aria-hidden="true" className="mx-auto -mb-1 h-1.5 w-10 rounded-full bg-ink/20" />
				<GlassDialogTitle className="text-xl!">
					{slot && day
						? `Cambiar ${slot.meal.toLowerCase()} del ${dayName(day.date).toLowerCase()}`
						: "Cambiar comida"}
				</GlassDialogTitle>
				<GlassDialogDescription>
					{now ? `Ahora: ${now.title}. Elige con qué día la intercambias.` : ""}
				</GlassDialogDescription>
				<div className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain">
					{options.map((option) => {
						const line = describeMeal(option.meal, tanda.week.recipes);
						return (
							<GlassButton
								key={option.meal.id}
								pull={false}
								material="tinted"
								className="h-auto! min-h-16 justify-start! gap-3! rounded-2xl! bg-transparent px-2! py-2 text-left"
								onClick={() => {
									if (!slot || !day) return;
									tanda.swapMeals(slot.id, option.meal.id);
									toast.success(`${slot.meal} intercambiada`, {
										description: `${dayName(day.date)} y ${dayName(option.day.date).toLowerCase()}`,
									});
									onClose();
								}}
							>
								<span className="flex w-full items-center gap-3 text-left">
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
									<span className="min-w-0 flex-1 whitespace-normal">
										<span className="block font-medium text-ink2 text-sm">
											{dayName(option.day.date)} {dayNumber(option.day.date)}
										</span>
										<span className="block font-semibold text-base leading-snug">{line.title}</span>
									</span>
								</span>
							</GlassButton>
						);
					})}
				</div>
				<GlassDialogFooter>
					<GlassDialogClose>Cancelar</GlassDialogClose>
				</GlassDialogFooter>
			</GlassDialogContent>
		</GlassDialog>
	);
}
