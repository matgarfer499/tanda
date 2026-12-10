/** What the cook writes back once the dish is eaten: a rating, "cooked", the dish's photo. */
import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useRef, useState } from "react";
import type { WriteBacks } from "@/contract/write-back";
import { useUploadPhoto } from "@/shared/data/photos";
import type { Tanda } from "@/shared/data/week";
import { Icon, type IconName } from "@/shared/icons";
import { GlassButton, GlassCard } from "@/shared/liquid-glass";
import { GlassInput } from "@/shared/liquid-glass/glass-input";
import { toast } from "@/shared/liquid-glass/glass-toast";

type RatingValue = WriteBacks["ratings"][number]["rating"];

const RATINGS: { value: RatingValue; label: string; icon: IconName }[] = [
	{ value: "loved", label: "Me encantó", icon: "loved" },
	{ value: "liked", label: "Me gustó", icon: "liked" },
	{ value: "disliked", label: "No me gustó", icon: "disliked" },
	{ value: "never_again", label: "Nunca más", icon: "never-again" },
];

/** A chosen control: the inverse of the page, readable in light and dark at any size. */
const CHOSEN = "bg-accent-ink text-page";
const OPEN = "bg-fill text-ink";

/** Lands with a spring when it becomes the chosen one. */
function Lands({ chosen, children }: { chosen: boolean; children: ReactNode }) {
	const still = useReducedMotion();
	return (
		<motion.div
			initial={false}
			animate={{ scale: chosen ? 1.04 : 1 }}
			transition={still ? { duration: 0 } : { type: "spring", duration: 0.45, bounce: 0.4 }}
		>
			{children}
		</motion.div>
	);
}

export function AfterEating({
	recipeId,
	meal,
	tanda,
}: {
	recipeId: string;
	/** The slot the dish is being cooked for, when it is one of the week's. */
	meal: string | undefined;
	tanda: Tanda;
}) {
	const { stamp, write, today, rating, isCooked } = tanda;
	const current = rating(recipeId);
	const cooked = meal ? isCooked(meal, recipeId) : false;
	const [note, setNote] = useState(current?.note ?? "");

	const rate = (value: RatingValue, text = note, date = today) =>
		write({
			ratings: [{ ...stamp(), recipe: recipeId, rating: value, note: text.trim(), date }],
		});
	/** The note travels with the rating; without one it waits for the cook to choose. */
	const live = useRef(current);
	live.current = current;
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const saveNote = (text: string) => {
		clearTimeout(timer.current);
		const there = live.current;
		// A note written days later does not move the day the dish was eaten.
		if (there && text.trim() !== there.note) rate(there.rating, text, there.date);
	};
	// Typing saves a moment after the last key, so nothing is lost if the cook just leaves.
	const type = (text: string) => {
		setNote(text);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => saveNote(text), 700);
	};

	const upload = useUploadPhoto();
	const [busy, setBusy] = useState(false);
	const file = useRef<HTMLInputElement>(null);
	const send = (picked: File | undefined) => {
		if (!picked) return;
		setBusy(true);
		upload(recipeId, picked)
			.catch(() =>
				toast.error("No se pudo subir la foto", {
					description: "Las fotos necesitan conexión. Inténtalo de nuevo cuando la tengas.",
				}),
			)
			.finally(() => setBusy(false));
	};

	return (
		<GlassCard className="flex flex-col gap-4 p-5" aria-labelledby="after-eating">
			<h2 id="after-eating" className="font-bold text-ink text-xl">
				Después de comer
			</h2>
			<fieldset className="m-0 grid min-w-0 grid-cols-2 gap-3 border-0 p-0">
				<legend className="sr-only">Valoración</legend>
				{RATINGS.map(({ value, label, icon }) => {
					const chosen = current?.rating === value;
					return (
						<Lands key={value} chosen={chosen}>
							<GlassButton
								material="tinted"
								size="lg"
								pull={false}
								aria-pressed={chosen}
								icon={<Icon name={icon} size={30} play={chosen} />}
								iconPosition="start"
								onClick={() => rate(value)}
								className={`h-auto! min-h-24 w-full flex-col gap-2 rounded-3xl py-3 [&_svg]:size-8! ${chosen ? CHOSEN : OPEN}`}
							>
								{label}
							</GlassButton>
						</Lands>
					);
				})}
			</fieldset>
			<GlassInput
				aria-label="Nota sobre el plato"
				placeholder="Una nota (opcional)"
				maxLength={500}
				clearLabel="Borrar la nota"
				enterKeyHint="done"
				className="w-full"
				value={note}
				onValueChange={type}
				onBlur={() => saveNote(note)}
			/>
			<div className="flex flex-col gap-3">
				{meal ? (
					<GlassButton
						material="tinted"
						size="lg"
						pull={false}
						aria-pressed={cooked}
						icon={<Icon name="check" size={20} play={cooked} />}
						iconPosition="start"
						onClick={() =>
							write({ cooked: [{ ...stamp(), meal, recipe: recipeId, cooked: !cooked }] })
						}
						className={`h-12! w-full ${cooked ? CHOSEN : OPEN}`}
					>
						Cocinado
					</GlassButton>
				) : null}
				<GlassButton
					size="lg"
					pull={false}
					disabled={busy}
					aria-busy={busy}
					icon={<Icon name="camera" size={20} play={busy} />}
					iconPosition="start"
					onClick={() => file.current?.click()}
					className="w-full"
				>
					{busy ? "Subiendo la foto…" : "Añadir tu foto"}
				</GlassButton>
				{/* The one native control: the phone's own camera and library picker. Not shown. */}
				<input
					ref={file}
					type="file"
					accept="image/*"
					className="sr-only"
					tabIndex={-1}
					aria-hidden="true"
					data-testid="photo-input"
					onChange={(event) => {
						send(event.target.files?.[0]);
						event.target.value = "";
					}}
				/>
			</div>
		</GlassCard>
	);
}
