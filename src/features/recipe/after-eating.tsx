/** What the cook writes back once the dish is eaten: stars and a note, "cooked", the dish's photo. */
import { Button } from "konsta/react";
import { useRef, useState } from "react";
import { useUploadPhoto } from "@/shared/data/photos";
import type { Tanda } from "@/shared/data/week";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { starsLabel } from "@/shared/ui/ratings";
import { Stars } from "@/shared/ui/stars";
import { toast } from "@/shared/ui/toast";
import { ratedOn } from "./model";
import { usePreviousRating } from "./previous";

/** A chosen control: the inverse of the page, readable in light and dark at any size. */
const CHOSEN = { tonalBgIos: "bg-accent-ink active:bg-accent-ink/80", tonalTextIos: "text-page" };

export function AfterEating({
	recipeId,
	method,
	meal,
	tanda,
}: {
	recipeId: string;
	/** The method on show: a "cooked" mark says which one, so the coach offers it first. */
	method: string;
	/** The slot the dish is being cooked for, when it is one of the week's. */
	meal: string | undefined;
	tanda: Tanda;
}) {
	const { stamp, write, today, rating, isCooked } = tanda;
	const current = rating(recipeId);
	const cooked = meal ? isCooked(meal, recipeId) : false;
	const [note, setNote] = useState(current?.note ?? "");
	const previous = usePreviousRating(recipeId, tanda.week.week_id).data;

	const rate = (stars: number, text = note, date = today) =>
		write({
			ratings: [{ ...stamp(), recipe: recipeId, stars, note: text.trim(), date }],
		});
	/** The note travels with the rating; without one it waits for the cook to choose. */
	const live = useRef(current);
	live.current = current;
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const saveNote = (text: string) => {
		clearTimeout(timer.current);
		const there = live.current;
		// A note written days later does not move the day the dish was eaten.
		if (there && text.trim() !== there.note) rate(there.stars, text, there.date);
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
		<div className="card flex flex-col gap-4 rounded-card p-5">
			<h2 id="after-eating" className="font-bold text-ink text-xl">
				Después de comer
			</h2>
			{previous ? (
				<section
					aria-label="La última vez"
					className="rounded-2xl bg-fill px-4 py-3 text-ink text-sm"
				>
					<p>
						<b>La última vez</b> ({ratedOn(previous.date)}): {previous.stars} de 5,{" "}
						{starsLabel(previous.stars).toLowerCase()}
					</p>
					{previous.note ? <p className="mt-1 text-ink2">«{previous.note}»</p> : null}
				</section>
			) : null}
			<div className="flex flex-col items-center gap-1">
				<Stars value={current?.stars} onChange={(stars) => rate(stars)} />
				{current ? <p className="text-ink2 text-sm">Valorada el {ratedOn(current.date)}</p> : null}
			</div>
			<Field
				aria-label="Qué cambiarías la próxima vez"
				placeholder="¿Qué cambiarías la próxima vez?"
				enterKeyHint="done"
				maxLength={500}
				inputClassName="text-ellipsis"
				value={note}
				onChange={(event) => type(event.target.value)}
				onBlur={() => saveNote(note)}
			/>
			<div className="flex flex-col gap-3">
				{meal ? (
					<Button
						large
						rounded
						tonal
						colors={cooked ? CHOSEN : NEUTRAL}
						aria-pressed={cooked}
						onClick={() =>
							write({ cooked: [{ ...stamp(), meal, recipe: recipeId, method, cooked: !cooked }] })
						}
						className="gap-2"
					>
						<Icon name="check" size={20} play={cooked} />
						Cocinado
					</Button>
				) : null}
				<Button
					large
					rounded
					tonal
					colors={NEUTRAL}
					disabled={busy}
					aria-busy={busy}
					onClick={() => file.current?.click()}
					className="gap-2"
				>
					<Icon name="camera" size={20} play={busy} />
					{busy ? "Subiendo la foto…" : "Añadir tu foto"}
				</Button>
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
		</div>
	);
}
