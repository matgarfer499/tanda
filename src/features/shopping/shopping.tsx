import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { ShoppingItem } from "@/contract/week";
import { tonightsDish } from "@/features/pantry/tonight";
import { useTanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { Switch } from "@/shared/liquid-glass/controls/Switch";
import { toast } from "@/shared/liquid-glass/glass-toast";
import { Ambient } from "@/shared/ui/dish-photo";
import { Roll } from "@/shared/ui/roll";
import { Screen } from "@/shared/ui/screen";
import { plural } from "@/shared/ui/words";
import { FinishButton } from "./finish-button";
import { countLeft, groupShopping } from "./lines";
import { type Flight, LineRow } from "./row";
import { hasWebGL2 } from "./webgl";

const HIDE_KEY = "tanda.shopping.hide-ticked";
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** "Ocultar lo tachado", remembered on the phone. */
function useHideTicked() {
	const [hide, setHide] = useState(() => localStorage.getItem(HIDE_KEY) === "1");
	useEffect(() => localStorage.setItem(HIDE_KEY, hide ? "1" : "0"), [hide]);
	return [hide, setHide] as const;
}

const listFormat = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

/** The bought lines leave one after another, sliding off to the side. */
function leaving(lines: ShoppingItem[]): Flight {
	return Object.fromEntries(
		lines.map((line, index) => [line.id, { x: 48, y: 0, delay: Math.min(index * 0.03, 0.18) }]),
	);
}

/** The Switch's own stand-in, for a phone where its WebGL2 canvas does not draw. */
function SwitchStandIn({ on }: { on: boolean }) {
	return (
		<span
			aria-hidden="true"
			className={`pointer-events-none absolute top-1/2 right-0 h-7 w-16 -translate-y-1/2 rounded-full transition-colors duration-200 ${on ? "bg-accent" : "bg-fill"}`}
		>
			<span
				className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-200 ease-out ${on ? "translate-x-9" : ""}`}
			/>
		</span>
	);
}

function Empty({
	icon,
	title,
	children,
}: {
	icon: "check" | "cart";
	title: string;
	children: ReactNode;
}) {
	// The icon draws itself once the page has shown it.
	const [play, setPlay] = useState(false);
	useEffect(() => {
		const id = setTimeout(() => setPlay(true), 250);
		return () => clearTimeout(id);
	}, []);
	return (
		<motion.div
			initial={{ opacity: 0, y: 12 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.3, ease: EASE_OUT }}
			className="glass mt-8 flex flex-col items-center gap-3 rounded-card px-6 py-10 text-center"
		>
			<span className="grid size-16 place-items-center rounded-full bg-accent text-on-accent">
				<Icon name={icon} size={32} play={play} />
			</span>
			<h2 className="font-bold text-xl">{title}</h2>
			<p className="max-w-64 text-ink2">{children}</p>
		</motion.div>
	);
}

export function Shopping() {
	const { week, days, today, tick, stamp, write, finishShopping } = useTanda();
	const [hide, setHide] = useHideTicked();
	const [flight, setFlight] = useState<Flight | null>(null);
	const bought = useRef(new Set<string>());
	const clear = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(clear.current), []);

	const isTicked = (id: string) => tick(id)?.checked === true;
	const lines = week.shopping.filter((line) => !tick(line.id)?.bought);
	const ticked = lines.filter((line) => isTicked(line.id));
	const left = lines.length - ticked.length;
	const shown = hide ? lines.filter((line) => !isTicked(line.id)) : lines;
	const chains = useMemo(() => groupShopping(shown), [shown]);
	const tonight = tonightsDish(days, week.recipes, today);

	const setTick = (item: string, checked: boolean) =>
		write({ ticks: [{ ...stamp(), item, checked }] });

	const finish = () => {
		// The button stays under the thumb while it leaves: a second press must not close the same
		// lines twice (what is bought is only known to this render after the first press).
		const taken = ticked.filter((line) => !bought.current.has(line.id));
		if (!taken.length) return;
		for (const line of taken) bought.current.add(line.id);
		setFlight(leaving(taken));
		finishShopping(taken);
		// The toast makes the page lean in and blur: it waits until the lines have left.
		const wait = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
		const message = `Compra cerrada: ${plural(taken.length, "producto", "productos")}`;
		setTimeout(() => toast(message), wait);
		clearTimeout(clear.current);
		clear.current = setTimeout(() => setFlight(null), 1000);
	};

	const names = [...new Set(week.shopping.map((line) => line.chain))];
	const several = groupShopping(lines).length > 1;
	const gl = hasWebGL2();

	return (
		<MotionConfig reducedMotion="user">
			{tonight ? <Ambient recipeId={tonight.dish.recipe} recipe={tonight.recipe} /> : null}
			{/* The tab bar's top edge is its safe-area padding plus 3.75rem; the dock stands 0.75rem above it. */}
			<Screen className="pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+10.25rem)]">
				<header className="pt-1">
					<p className="font-semibold text-ink2 text-sm">
						{names.length ? `${listFormat.format(names)}, por pasillos` : "Lista de la compra"}
					</p>
					<h1 className="font-bold text-4xl leading-tight">Compra</h1>
					{lines.length ? (
						<>
							<div
								role="progressbar"
								aria-label="En el carro"
								aria-valuemin={0}
								aria-valuemax={lines.length}
								aria-valuenow={ticked.length}
								className="mt-3 h-2 overflow-hidden rounded-full bg-fill"
							>
								<motion.div
									className="h-full origin-left rounded-full bg-accent"
									initial={false}
									animate={{ scaleX: ticked.length / lines.length }}
									transition={{ type: "spring", duration: 0.45, bounce: 0.1 }}
								/>
							</div>
							<p className="mt-2 text-ink2" aria-live="polite">
								{left ? (
									<>
										Quedan{" "}
										<Roll
											className="inline-block font-bold text-ink"
											text={String(left)}
											value={left}
										/>{" "}
										de{" "}
										<Roll
											className="font-bold text-ink"
											text={String(lines.length)}
											value={lines.length}
										/>
									</>
								) : (
									"Todo en el carro"
								)}
							</p>
							<div className="relative -mx-3 mt-3 min-h-11 overflow-x-clip px-3 [&>div]:flex [&>div]:min-h-11 [&>div]:w-full [&>div]:justify-between [&_label>span]:text-ink [&_label>span]:text-base">
								{gl ? null : <SwitchStandIn on={hide} />}
								<Switch
									label="Ocultar lo tachado"
									labelSide="left"
									checked={hide}
									onChange={setHide}
								/>
							</div>
						</>
					) : null}
				</header>

				{lines.length === 0 ? (
					week.shopping.length ? (
						<Empty icon="check" title="Compra terminada">
							Todo lo de la lista está comprado.
						</Empty>
					) : (
						<Empty icon="cart" title="Nada que comprar">
							Cuando el coach publique la semana, la lista aparecerá aquí.
						</Empty>
					)
				) : shown.length === 0 ? (
					<Empty icon="cart" title="Todo en el carro">
						Lo tachado está oculto. Cuando salgas de la tienda, pulsa Finalizar compra.
					</Empty>
				) : null}

				<div className="flex flex-col">
					<AnimatePresence mode="popLayout" initial={false} custom={flight}>
						{chains.flatMap(({ chain, aisles }) => [
							several ? (
								<motion.h2
									key={`chain/${chain}`}
									layout="position"
									className="mt-8 font-bold text-2xl"
									exit={{ opacity: 0, transition: { duration: 0.15 } }}
								>
									{chain}
								</motion.h2>
							) : null,
							...aisles.map(({ section, lines: group }) => {
								const Heading = several ? "h3" : "h2";
								const open = countLeft(group, isTicked);
								return (
									<motion.section
										key={`${chain}/${section}`}
										layout="position"
										aria-label={section}
										className="mt-6"
									>
										<motion.div
											className="flex items-baseline justify-between px-1 pb-2"
											variants={{ out: { opacity: 0, transition: { duration: 0.2 } } }}
											exit="out"
										>
											<Heading className="font-semibold text-ink2 text-sm">{section}</Heading>
											<span className="font-semibold text-ink2 text-sm tabular-nums">
												{open || "Hecho"}
											</span>
										</motion.div>
										<motion.div
											className="glass relative rounded-card"
											variants={{
												out: (f: Flight | null) =>
													f && Object.keys(f).length
														? { opacity: 0, transition: { duration: 0.25, delay: 0.45 } }
														: { opacity: 0, transition: { duration: 0.18 } },
											}}
											exit="out"
										>
											<ul className="relative">
												<AnimatePresence mode="popLayout" initial={false} propagate custom={flight}>
													{group.map((line) => (
														<LineRow
															key={line.id}
															line={line}
															ticked={isTicked(line.id)}
															onTick={(checked) => setTick(line.id, checked)}
														/>
													))}
												</AnimatePresence>
											</ul>
										</motion.div>
									</motion.section>
								);
							}),
						])}
					</AnimatePresence>
				</div>
			</Screen>

			<div
				className="pointer-events-none fixed inset-x-0 z-10 flex justify-center px-5"
				style={{ bottom: "calc(max(0.75rem, env(safe-area-inset-bottom)) + 4.5rem)" }}
			>
				<AnimatePresence>
					{ticked.length ? (
						<motion.div
							key="dock"
							className="pointer-events-auto w-full max-w-md"
							initial={{ opacity: 0, y: 24, scale: 0.96 }}
							animate={{ opacity: 1, y: 0, scale: 1 }}
							exit={{ opacity: 0, y: 24, scale: 0.96 }}
							transition={{ type: "spring", duration: 0.4, bounce: 0.2 }}
						>
							<FinishButton count={ticked.length} onClick={finish} />
						</motion.div>
					) : null}
				</AnimatePresence>
			</div>
		</MotionConfig>
	);
}
