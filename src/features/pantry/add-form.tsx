import { AnimatePresence, motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import type { Week } from "@/contract/week";
import { usePantry } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { GlassButton } from "@/shared/liquid-glass";
import { GlassInput } from "@/shared/liquid-glass/glass-input";
import { GlassSelect } from "@/shared/liquid-glass/glass-select";
import { toast } from "@/shared/liquid-glass/glass-toast";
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
const UNITS = [
	{ value: "g", label: "g" },
	{ value: "ml", label: "ml" },
	{ value: "unit", label: "uds" },
];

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
			className="glass mt-8 grid grid-cols-[minmax(0,1fr)] gap-3 overflow-x-clip rounded-card p-4"
		>
			<h2 className="font-semibold text-ink2 text-sm">Añadir un producto</h2>
			<GlassInput
				size="lg"
				className="w-full"
				aria-label="Producto"
				placeholder="Producto"
				autoComplete="off"
				autoCapitalize="sentences"
				enterKeyHint="next"
				clearLabel="Borrar el producto"
				value={name}
				onValueChange={(next: string) => setName(next)}
			/>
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
							<GlassButton
								material="tinted"
								size="lg"
								className="h-11 bg-fill text-ink"
								onClick={() => setName(item.name)}
							>
								{item.name}
							</GlassButton>
						</motion.li>
					))}
				</AnimatePresence>
			</ul>
			{/* One height in rem for the three: the kit sizes the input in px and the others in rem, and its select keeps a gap for a label that is not shown. */}
			<div className="flex items-center gap-2">
				<div className="min-w-0 flex-1">
					<GlassInput
						size="lg"
						className="h-12! w-full"
						aria-label="Cantidad"
						placeholder="Cantidad"
						inputMode="decimal"
						autoComplete="off"
						enterKeyHint="done"
						clearable={false}
						value={amount}
						onValueChange={(next: string) => setAmount(next)}
					/>
				</div>
				<GlassSelect
					label={<span className="sr-only">Unidad</span>}
					className="w-24! shrink-0 gap-0!"
					value={unit}
					options={UNITS}
					onValueChange={(next) => next && setPicked(next as Unit)}
				/>
				<GlassButton
					type="submit"
					material="tinted"
					size="lg"
					className="size-12 bg-accent px-0! text-on-accent [&_svg]:size-5"
					aria-label="Añadir a la despensa"
					disabled={!product || value === null}
				>
					<Icon name="plus" size={20} play={value} />
				</GlassButton>
			</div>
		</form>
	);
}
