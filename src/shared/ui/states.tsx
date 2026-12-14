import { useQueryClient } from "@tanstack/react-query";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "konsta/react";
import { ApiError } from "@/shared/data/api";
import { NoWeekError } from "@/shared/data/week";
import { ButtonLink, NEUTRAL, SettingsLink } from "@/shared/ui/button";
import { Screen } from "@/shared/ui/screen";

/** Shown while a screen reads its week. Appears late, so a fast read shows nothing at all. */
export function Loading() {
	return (
		<Screen align="center" aria-busy="true">
			<p className="animate-pulse text-center text-ink2 [animation-delay:400ms]">
				Abriendo la semana…
			</p>
		</Screen>
	);
}

/** What went wrong, in the cook's words, with the one thing to do about it. */
export function Problem({ error, reset }: ErrorComponentProps) {
	const client = useQueryClient();
	const retry = () => {
		void client.resetQueries();
		reset();
	};
	const [title, detail, settings] =
		error instanceof ApiError && error.status === 401
			? ["El token no es válido", "Pégalo de nuevo en Ajustes para leer tu semana.", true]
			: error instanceof NoWeekError
				? [
						"Todavía no hay ninguna semana",
						"Cuando el coach publique el menú, aparecerá aquí.",
						false,
					]
				: error instanceof ApiError
					? ["El servidor no responde bien", `Respondió con un error ${error.status}.`, false]
					: [
							"Sin conexión",
							"Esta semana aún no está guardada en el teléfono. Conéctate una vez para leerla.",
							false,
						];
	return (
		<Screen align="center" className="items-center gap-3 text-center">
			<h1 className="font-bold text-2xl">{title}</h1>
			<p className="text-ink2">{detail}</p>
			<div className="mt-3 flex gap-3">
				<Button large rounded inline tonal colors={NEUTRAL} className="px-6" onClick={retry}>
					Reintentar
				</Button>
				{settings ? (
					<ButtonLink large rounded inline className="px-6" to="/ajustes">
						Abrir Ajustes
					</ButtonLink>
				) : (
					// The tab bar is not on this screen: Ajustes must still be reachable.
					<SettingsLink />
				)}
			</div>
		</Screen>
	);
}
