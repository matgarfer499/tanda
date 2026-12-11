import { Button } from "konsta/react";
import { AnimatePresence, motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import type { Week } from "@/contract/week";
import { usePantry } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { toast } from "@/shared/ui/toast";
import {
	addTo,
	knownProducts,
	parseAmount,
	plain,
	resolveProduct,
	suggest,
	type Unit,
} from "./stock";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** The units an amount comes in, as the options of a select. */
export function UnitOptions() {
	return (
		<>
			<option value="g">g</option>
			<option value="ml">ml</option>
			<option value="unit">uds</option>
		</>
	);
}

/** A product's name: a field that offers to empty itself while it holds something. */
export function ProductField({
	value,
	onValue,
	...props
}: {
	value: string;
	onValue: (value: string) => void;
	"aria-label": string;
	placeholder: string;
}) {
	return (
		<div className="relative">
			<Field
				autoComplete="off"
				autoCapitalize="sentences"
				enterKeyHint="next"
				inputClassName="pe-8"
				value={value}
				onChange={(event) => onValue(event.target.value)}
				{...props}
			/>
			{value ? (
				<Button
					type="button"
					clear
					rounded
					colors={{ textIos: "text-ink2", clearBgIos: "bg-transparent active:bg-fill" }}
					className="absolute end-0 top-0 size-11 px-0"
					aria-label="Borrar el producto"
					onClick={(event) => {
						onValue("");
						// The keyboard stays up: the cook is about to type another name.
						event.currentTarget.parentElement?.querySelector("input")?.focus();
					}}
				>
					<Icon name="close" size={18} />
				</Button>
			) : null}
		</div>
	);
}

/**
 * Adds something to the pantry: a known product (every food of the week and of the pantry,
 * found by name) or a new one, which gets an id from its name. Adding to what is there adds up.
 */
export function AddForm({ week }: { week: Week }) {
	const pantry = usePantry();
	const [name, setName] = useState("");
	const [amount, setAmount] = useState("");
	// Until the cook picks one, the unit is the one the product usually comes in.
	const [picked, setPicked] = useState<Unit | null>(null);
	const known = useMemo(() => knownProducts(week, pantry.items), [week, pantry.items]);

	const exact = known.some((item) => plain(item.name) === plain(name.trim()));
	const options = exact ? [] : suggest(known, name);
	const product = resolveProduct(known, name);
	const value = parseAmount(amount);
	const unit = picked ?? known.find((item) => item.food_id === product?.food_id)?.unit ?? "g";

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!product || value === null) return;
		pantry.set(addTo(pantry.items, known, product, { value, unit }));
		toast(`${product.name}, en la despensa`);
		setName("");
		setAmount("");
		setPicked(null);
	};

	return (
		<form
			onSubmit={submit}
			className="card mt-8 grid grid-cols-[minmax(0,1fr)] gap-3 overflow-x-clip rounded-card p-4"
		>
			<h2 className="font-semibold text-ink2 text-sm">Añadir un producto</h2>
			<ProductField aria-label="Producto" placeholder="Producto" value={name} onValue={setName} />
			<ul className="-mt-1 flex flex-wrap gap-2 empty:hidden" aria-label="Productos conocidos">
				<AnimatePresence mode="popLayout" initial={false}>
					{options.map((item) => (
						<motion.li
							key={item.food_id}
							layout="position"
							initial={{ opacity: 0, scale: 0.92 }}
							animate={{ opacity: 1, scale: 1, transition: { duration: 0.18, ease: EASE_OUT } }}
							exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
						>
							<Button
								type="button"
								tonal
								rounded
								inline
								colors={NEUTRAL}
								className="h-11 px-4"
								onClick={() => setName(item.name)}
							>
								{item.name}
							</Button>
						</motion.li>
					))}
				</AnimatePresence>
			</ul>
			<div className="flex items-center gap-2">
				<Field
					className="min-w-0 flex-1"
					aria-label="Cantidad"
					placeholder="Cantidad"
					inputMode="decimal"
					enterKeyHint="done"
					autoComplete="off"
					value={amount}
					onChange={(event) => setAmount(event.target.value)}
				/>
				<Field
					type="select"
					dropdown
					className="w-24 shrink-0"
					aria-label="Unidad"
					value={unit}
					onChange={(event) => setPicked(event.target.value as Unit)}
				>
					<UnitOptions />
				</Field>
				<Button
					type="submit"
					rounded
					className="size-11 shrink-0 px-0"
					aria-label="Añadir a la despensa"
					disabled={!product || value === null}
				>
					<Icon name="plus" size={20} play={value} />
				</Button>
			</div>
		</form>
	);
}
