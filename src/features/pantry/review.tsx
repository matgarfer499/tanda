import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type { Receipt, ReceiptAlias } from "@/contract/receipt";
import type { Week } from "@/contract/week";
import { formatAmount } from "@/shared/amounts";
import { usePantry } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { GlassInput } from "@/shared/liquid-glass/glass-input";
import { GlassSelect } from "@/shared/liquid-glass/glass-select";
import { toast } from "@/shared/liquid-glass/glass-toast";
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
const UNITS = [
	{ value: "g", label: "g" },
	{ value: "ml", label: "ml" },
	{ value: "unit", label: "uds" },
];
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
	onClose: () => void;
};

/**
 * What the reader understood of a receipt, for the cook to correct: the shop, and per line the
 * product, how much, and whether it goes to the pantry at all. Nothing is written until
 * "Añadir a la despensa"; then the amounts add onto what is at home and every correction is
 * remembered for the next receipt.
 */
export function Review({ receipt, week, aliases, remember, onClose }: Props) {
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

			<section className="glass mt-5 grid gap-3 rounded-card p-4" aria-label="Tienda">
				<GlassSelect
					label="Tienda"
					className="w-full! [&>:first-child]:text-ink2!"
					value={chain ? lineKey(chain) : OTHER}
					options={[
						...chains.map((name) => ({ value: lineKey(name), label: name })),
						{ value: OTHER, label: "Otra" },
					]}
					onValueChange={(next) => setChain(chains.find((name) => lineKey(name) === next) ?? "")}
				/>
				<p className="text-ink2 text-sm">
					Esto es lo que he entendido. Corrige lo que no cuadre y lo recordaré la próxima vez.
				</p>
			</section>

			<section aria-label="Líneas del ticket" className="glass mt-6 overflow-x-clip rounded-card">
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
									<GlassButton
										material="tinted"
										pull={false}
										role="checkbox"
										aria-checked={row.include}
										aria-label={`Añadir ${row.raw}`}
										className={`size-11 shrink-0 px-0! [&_svg]:size-5 ${row.include ? "bg-accent text-on-accent" : "bg-fill text-transparent"}`}
										onClick={() => change(index, { include: !row.include })}
									>
										<Icon name="check" size={20} play={row.include} />
									</GlassButton>
									<GlassButton
										material="tinted"
										pull={false}
										disabled={!row.include}
										aria-expanded={open}
										className="h-auto! min-h-14 min-w-0 flex-1 shrink! justify-start! rounded-2xl! bg-transparent px-2! py-1.5 text-left disabled:opacity-100!"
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
									</GlassButton>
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
											<GlassInput
												size="lg"
												className="h-12! w-full"
												aria-label={`Producto de ${row.raw}`}
												placeholder="¿Qué producto es?"
												autoComplete="off"
												autoCapitalize="sentences"
												enterKeyHint="next"
												clearLabel="Borrar el producto"
												value={row.name}
												onValueChange={(next: string) => change(index, { name: next })}
											/>
											<ul
												className="flex flex-wrap gap-2 empty:hidden"
												aria-label="Productos conocidos"
											>
												{options.map((item) => (
													<li key={item.food_id}>
														<GlassButton
															material="tinted"
															size="lg"
															className="h-11 bg-fill text-ink"
															onClick={() => change(index, { name: item.name, unit: item.unit })}
														>
															{item.name}
														</GlassButton>
													</li>
												))}
											</ul>
											<div className="flex items-center gap-2">
												<div className="min-w-0 flex-1">
													<GlassInput
														size="lg"
														className="h-12! w-full"
														aria-label={`Cantidad de ${row.raw}`}
														placeholder="Cantidad"
														inputMode="decimal"
														autoComplete="off"
														enterKeyHint="done"
														clearable={false}
														value={row.amount}
														onValueChange={(next: string) => change(index, { amount: next })}
													/>
												</div>
												<GlassSelect
													label={<span className="sr-only">Unidad de {row.raw}</span>}
													className="w-24! shrink-0 gap-0!"
													value={row.unit}
													options={UNITS}
													onValueChange={(next) => next && change(index, { unit: next as Unit })}
												/>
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
					<GlassButton
						size="lg"
						pull={false}
						className="size-14! shrink-0 px-0! [&_svg]:size-6"
						aria-label="Descartar el ticket"
						onClick={onClose}
					>
						<Icon name="close" size={24} />
					</GlassButton>
					<GlassButton
						size="lg"
						material="tinted"
						pull={false}
						disabled={ready === 0}
						className="h-14! min-w-0 flex-1 shrink! bg-accent px-3! text-base! text-on-accent"
						onClick={add}
					>
						{`Añadir a la despensa (${ready})`}
					</GlassButton>
				</div>
			</Dock>
		</>
	);
}
