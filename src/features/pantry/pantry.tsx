import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { ReceiptScan } from "@/contract/receipt";
import { discardScan, useReceiptAliases } from "@/shared/data/receipts";
import { usePantry, useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { Roll } from "@/shared/ui/roll";
import { Screen } from "@/shared/ui/screen";
import { toast } from "@/shared/ui/toast";
import { AddForm } from "./add-form";
import { boughtLines } from "./receipt";
import { Review } from "./review";
import { Scan, Scans } from "./scan";
import { groupStock, type Stock, stepAmount } from "./stock";
import { StockRow } from "./stock-row";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function Pantry() {
	const tanda = useTanda();
	const { week } = tanda;
	const client = useQueryClient();
	const pantry = usePantry();
	const sections = useMemo(() => groupStock(pantry.items), [pantry.items]);

	// The row swiped open, if any. A scroll or a touch anywhere else closes it.
	const [open, setOpen] = useState<string | null>(null);
	useEffect(() => {
		if (!open) return;
		const close = () => setOpen(null);
		const elsewhere = (event: PointerEvent) => {
			const row = (event.target as Element).closest?.("[data-stock]");
			if (row?.getAttribute("data-stock") !== open) close();
		};
		window.addEventListener("scroll", close, { passive: true, capture: true });
		document.addEventListener("pointerdown", elsewhere, true);
		return () => {
			window.removeEventListener("scroll", close, true);
			document.removeEventListener("pointerdown", elsewhere, true);
		};
	}, [open]);

	const remove = (item: Stock) => {
		setOpen(null);
		pantry.set({ ...item, amount: { ...item.amount, value: 0 } });
		toast(`${item.name}, fuera de la despensa`, {
			action: { label: "Deshacer", onAction: () => pantry.set(item) },
		});
	};

	// A ticket read in the background, while the cook verifies it: the review takes the screen.
	const [verifying, setVerifying] = useState<ReceiptScan | null>(null);
	const { aliases, remember } = useReceiptAliases();
	const receipt = verifying?.receipt;
	if (verifying && receipt) {
		return (
			<MotionConfig reducedMotion="user">
				<Screen className="pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+10.5rem)]">
					{/* Opacity only: a transform here would unpin the dock inside. */}
					<div className="receipt-in">
						<Review
							receipt={receipt}
							week={week}
							aliases={aliases}
							remember={remember}
							onAdded={(foods) => {
								// What the ticket brought is bought: its lines leave the count still to buy.
								const items = boughtLines(week.shopping, foods, tanda.tick);
								if (!items.length) return;
								tanda.write({
									ticks: items.map((item) => ({ ...tanda.stamp(), item, checked: true })),
								});
							}}
							onClose={() => {
								// Added or discarded, the ticket is done with.
								discardScan(verifying.id, client);
								setVerifying(null);
								window.scrollTo(0, 0);
							}}
						/>
					</div>
				</Screen>
			</MotionConfig>
		);
	}

	return (
		<MotionConfig reducedMotion="user">
			<Screen className="pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+10.5rem)]">
				<header className="pt-1">
					<p className="font-semibold text-ink2 text-sm">Lo que tienes en casa</p>
					<h1 className="font-bold text-4xl leading-tight">Despensa</h1>
				</header>

				<Scans
					onVerify={(scan) => {
						setOpen(null);
						setVerifying(scan);
						window.scrollTo(0, 0);
					}}
				/>

				{pantry.items.length === 0 ? (
					<motion.div
						initial={{ opacity: 0, y: 12 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.3, ease: EASE_OUT }}
						className="card mt-6 flex flex-col items-center gap-3 rounded-card px-6 py-8 text-center"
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
								// The rows are solid and cover the card's hairline in the dark: drawn again over them.
								className="card relative rounded-card after:pointer-events-none after:absolute after:inset-0 after:z-2 after:rounded-card dark:after:shadow-lift"
								variants={{ out: { opacity: 0, transition: { duration: 0.2 } } }}
								exit="out"
							>
								<ul className="relative">
									<AnimatePresence mode="popLayout" initial={false} propagate>
										{items.map((item) => {
											const key = `${item.food_id}/${item.amount.unit}`;
											return (
												<StockRow
													key={key}
													item={item}
													open={open === key}
													onOpen={(opened) =>
														setOpen((was) => (opened ? key : was === key ? null : was))
													}
													onStep={(direction) =>
														pantry.set({ ...item, amount: stepAmount(item.amount, direction) })
													}
													onDelete={() => remove(item)}
												/>
											);
										})}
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
			<Scan />
		</MotionConfig>
	);
}
