import { Button } from "konsta/react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type { Receipt, ReceiptAlias } from "@/contract/receipt";
import type { Week } from "@/contract/week";
import { formatAmount } from "@/shared/amounts";
import { usePantry } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { CheckMark } from "@/shared/ui/check";
import { Field } from "@/shared/ui/field";
import { toast } from "@/shared/ui/toast";
import { ProductField, UnitOptions } from "./add-form";
import {
	chainOf,
	chainOptions,
	complete,
	confirm,
	draft,
	lineKey,
	products,
	type Row,
} from "./receipt";
import { Dock } from "./scan";
import { parseAmount, plain, suggest, type Unit } from "./stock";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** The select's value for a shop that is none of the listed ones. */
const OTHER = "otra";

const longDate = (date: string) =>
	new Intl.DateTimeFormat("es", { day: "numeric", month: "long" }).format(
		new Date(`${date}T12:00:00`),
	);

/** What a row still lacks to go to the pantry, in words; null when it is ready or left out. */
const lacks = (row: Row) =>
	!row.include
		? null
		: row.name.trim() === ""
			? "Falta el producto"
			: parseAmount(row.amount) === null
				? "Falta la cantidad"
				: null;

type Props = {
	receipt: Receipt;
	week: Week;
	aliases: ReceiptAlias[];
	remember: (aliases: ReceiptAlias[]) => void;
	/** The foods that went to the pantry. */
	onAdded: (foods: string[]) => void;
	onClose: () => void;
};

/**
 * What the reader understood of a receipt, for the cook to correct: the shop, and per line the
 * product, how much, and whether it goes to the pantry at all. Nothing is written until
 * "Añadir a la despensa"; then the amounts add onto what is at home and every correction is
 * remembered for the next receipt.
 */
export function Review({ receipt, week, aliases, remember, onAdded, onClose }: Props) {
	const pantry = usePantry();
	const known = useMemo(() => products(week, pantry.items, aliases), [week, pantry.items, aliases]);
	const chains = useMemo(
		() => chainOptions(week, aliases, receipt.chain),
		[week, aliases, receipt.chain],
	);
	const [chain, setChain] = useState(() => chainOf(receipt.chain, chains));
	// Read once: a correction typed here must not be redrawn from under the cook.
	const [rows, setRows] = useState(() => draft(receipt, aliases, known, chain));
	const [editing, setEditing] = useState(() => rows.findIndex((row) => lacks(row) !== null));
	const change = (index: number, patch: Partial<Row>) =>
		setRows((now) => now.map((row, at) => (at === index ? { ...row, ...patch } : row)));

	const ready = rows.filter(complete).length;
	const add = () => {
		const written = confirm(rows, known, pantry.items, chain, new Date().toISOString());
		for (const item of written.items) pantry.set(item);
		remember(written.aliases);
		onAdded(written.items.map((item) => item.food_id));
		toast.success(
			ready === 1 ? "1 producto, en la despensa" : `${ready} productos, en la despensa`,
			{ description: "He apuntado tus correcciones para el próximo ticket." },
		);
		onClose();
	};

	return (
		<>
			<header className="pt-1">
				<p className="font-semibold text-ink2 text-sm">
					{receipt.date ? `Ticket del ${longDate(receipt.date)}` : "Ticket escaneado"}
				</p>
				<h1 className="font-bold text-4xl leading-tight">Revisa el ticket</h1>
			</header>

			<section className="card mt-5 grid gap-3 rounded-card p-4" aria-label="Tienda">
				<Field
					type="select"
					dropdown
					label="Tienda"
					aria-label="Tienda"
					value={chain ? lineKey(chain) : OTHER}
					onChange={(event) =>
						setChain(chains.find((name) => lineKey(name) === event.target.value) ?? "")
					}
				>
					{chains.map((name) => (
						<option key={name} value={lineKey(name)}>
							{name}
						</option>
					))}
					<option value={OTHER}>Otra</option>
				</Field>
				<p className="text-ink2 text-sm">
					Esto es lo que he entendido. Corrige lo que no cuadre y lo recordaré la próxima vez.
				</p>
			</section>

			<section aria-label="Líneas del ticket" className="card mt-6 overflow-x-clip rounded-card">
				<ul>
					{rows.map((row, index) => {
						const open = editing === index && row.include;
						const value = parseAmount(row.amount);
						const missing = lacks(row);
						const exact = known.some((item) => plain(item.name) === plain(row.name.trim()));
						const options = open && !exact ? suggest(known, row.name, 4) : [];
						return (
							<li
								// biome-ignore lint/suspicious/noArrayIndexKey: a receipt's lines have no id and never reorder
								key={index}
								data-line={row.raw}
								className="[&:not(:first-child)]:border-line [&:not(:first-child)]:border-t"
							>
								<div className="flex min-h-16 items-center gap-1 py-1 pr-4 pl-2">
									{/* Beside the line's button, not in it: no control holds another. */}
									<Button
										clear
										rounded
										role="checkbox"
										aria-checked={row.include}
										aria-label={`Añadir ${row.raw}`}
										colors={{ clearBgIos: "bg-transparent active:bg-fill" }}
										className="size-11 shrink-0 px-0"
										onClick={() => change(index, { include: !row.include })}
									>
										<CheckMark checked={row.include} />
									</Button>
									<Button
										clear
										disabled={!row.include}
										aria-expanded={open}
										colors={{
											textIos: "text-ink",
											clearBgIos: "bg-transparent active:bg-fill",
											disabledText: "text-ink",
										}}
										className="h-auto min-h-14 min-w-0 flex-1 justify-start rounded-2xl px-2 py-1.5 text-left font-normal"
										onClick={() => setEditing(open ? -1 : index)}
									>
										<span className="block min-w-0 flex-1 whitespace-normal">
											<span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-ink2 text-xs uppercase tracking-[0.05em]">
												<span className="min-w-0 max-w-full truncate">{row.raw}</span>
												{row.remembered ? (
													<span className="shrink-0 rounded-full bg-fill px-2 py-0.5 font-semibold text-ink normal-case tracking-normal">
														Recordado
													</span>
												) : null}
											</span>
											<span
												className={`block font-semibold text-[1.0625rem] leading-snug [text-wrap:pretty] ${row.include ? "text-ink" : "text-ink2 line-through"}`}
											>
												{row.name.trim() || "Sin producto"}
											</span>
										</span>
									</Button>
									{row.include ? (
										<span
											className={`shrink-0 text-right text-sm tabular-nums ${missing ? "font-semibold text-ink" : "text-ink2"}`}
										>
											{missing ?? (value === null ? "" : formatAmount({ value, unit: row.unit }))}
										</span>
									) : (
										<span className="shrink-0 text-ink2 text-sm">No se añade</span>
									)}
								</div>
								<AnimatePresence initial={false}>
									{open ? (
										<motion.div
											key="editor"
											// Out from under the dock: the margin is the dock plus the tab bar.
											ref={(editor) => {
												editor?.scrollIntoView({ block: "nearest" });
											}}
											className="grid scroll-mb-48 grid-cols-[minmax(0,1fr)] gap-2 px-4 pb-4"
											initial={{ opacity: 0, y: -6 }}
											animate={{ opacity: 1, y: 0 }}
											exit={{ opacity: 0, transition: { duration: 0.1 } }}
											transition={{ duration: 0.18, ease: EASE_OUT }}
										>
											<ProductField
												aria-label={`Producto de ${row.raw}`}
												placeholder="¿Qué producto es?"
												value={row.name}
												onValue={(next) => change(index, { name: next })}
											/>
											<ul
												className="flex flex-wrap gap-2 empty:hidden"
												aria-label="Productos conocidos"
											>
												{options.map((item) => (
													<li key={item.food_id}>
														<Button
															tonal
															rounded
															inline
															colors={NEUTRAL}
															className="h-11 px-4"
															onClick={() => change(index, { name: item.name, unit: item.unit })}
														>
															{item.name}
														</Button>
													</li>
												))}
											</ul>
											<div className="flex items-center gap-2">
												<Field
													className="min-w-0 flex-1"
													aria-label={`Cantidad de ${row.raw}`}
													placeholder="Cantidad"
													inputMode="decimal"
													enterKeyHint="done"
													autoComplete="off"
													value={row.amount}
													onChange={(event) => change(index, { amount: event.target.value })}
												/>
												<Field
													type="select"
													dropdown
													className="w-24 shrink-0"
													aria-label={`Unidad de ${row.raw}`}
													value={row.unit}
													onChange={(event) => change(index, { unit: event.target.value as Unit })}
												>
													<UnitOptions />
												</Field>
											</div>
										</motion.div>
									) : null}
								</AnimatePresence>
							</li>
						);
					})}
				</ul>
			</section>

			<Dock>
				<div className="flex gap-2">
					<Button
						clear
						rounded
						colors={{ textIos: "text-ink", clearBgIos: "bg-card" }}
						className="size-14 shrink-0 px-0 shadow-edge"
						aria-label="Descartar el ticket"
						onClick={onClose}
					>
						<Icon name="close" size={24} />
					</Button>
					<Button
						large
						rounded
						disabled={ready === 0}
						// Solid when it cannot be pressed too: the list scrolls under it.
						colors={{ disabledBg: "bg-card", disabledText: "text-ink2" }}
						className="h-14 min-w-0 flex-1 px-3 shadow-edge"
						onClick={add}
					>
						{`Añadir a la despensa (${ready})`}
					</Button>
				</div>
			</Dock>
		</>
	);
}
