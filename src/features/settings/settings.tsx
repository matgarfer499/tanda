import { useQueryClient } from "@tanstack/react-query";
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { Button } from "konsta/react";
import { type FormEvent, useState, useSyncExternalStore } from "react";
import { token } from "@/shared/data/api";
import { disablePush, enablePush, type PushState, usePushState } from "@/shared/data/push";
import { queued } from "@/shared/data/writes";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { Screen } from "@/shared/ui/screen";
import { Switch } from "@/shared/ui/switch";

const NOTICES: Record<PushState, string> = {
	unsupported:
		"No disponibles aquí. En el iPhone, instala Tanda desde Safari: Compartir → Añadir a pantalla de inicio, y ábrela desde su icono.",
	denied:
		"Bloqueados. Permítelos en los Ajustes del teléfono: Notificaciones → Tanda, y vuelve aquí.",
	off: "Desactivados. Actívalos y el teléfono te avisará cuando un temporizador termine, aunque esté bloqueado.",
	on: "Activados. El teléfono te avisa cuando un temporizador termina, aunque esté bloqueado, y el icono muestra lo que queda por comprar.",
};

/**
 * The switch for timer notifications. The system's question is only asked by a tap on it. The
 * line under it says the state in words, and what to do when it cannot be changed.
 */
function TimerNotices() {
	const state = usePushState();
	/** What the tap asked for, while it is being done: the switch shows it, then what really happened. */
	const [wanted, setWanted] = useState<boolean>();
	const [failed, setFailed] = useState(false);
	const signedIn = Boolean(token.get());
	const busy = wanted !== undefined;

	const toggle = (on: boolean) => {
		setWanted(on);
		setFailed(false);
		void (on ? enablePush() : disablePush())
			.catch(() => setFailed(true))
			.finally(() => setWanted(undefined));
	};

	return (
		<div className="card rounded-card p-5">
			<Switch
				label="Avisos de temporizador"
				className="font-semibold"
				checked={wanted ?? state === "on"}
				disabled={busy || !signedIn || state === "unsupported" || state === "denied"}
				onChange={toggle}
			/>
			<p className="mt-2 text-pretty text-ink2 text-sm" aria-live="polite">
				{failed
					? "No se han podido cambiar. Comprueba la conexión y prueba otra vez."
					: signedIn
						? NOTICES[state]
						: "Guarda primero el token de acceso."}
			</p>
		</div>
	);
}

/** Where the token is pasted, once per phone. It stays on the phone and travels only in a header. */
export function Settings() {
	const [value, setValue] = useState(token.get);
	const pending = useSyncExternalStore(queued.subscribe, queued.size);
	const client = useQueryClient();
	const navigate = useNavigate();
	const router = useRouter();
	const canGoBack = useCanGoBack();
	const [saved, setSaved] = useState(false);

	// Saving only saves: the week is chosen in Semana, and Volver leaves.
	const save = (event: FormEvent) => {
		event.preventDefault();
		if (!value.trim()) return;
		token.set(value);
		// Everything read with the old token is asked for again.
		void client.resetQueries();
		setSaved(true);
	};

	return (
		<Screen className="gap-5">
			<header className="flex items-center gap-3">
				<Button
					tonal
					rounded
					colors={NEUTRAL}
					aria-label="Volver"
					onClick={() => (canGoBack ? router.history.back() : void navigate({ to: "/" }))}
					className="size-11 shrink-0 px-0"
				>
					<Icon name="back" size={22} />
				</Button>
				<div>
					<p className="font-semibold text-ink2 text-sm">Tanda</p>
					<h1 className="font-bold text-3xl">Ajustes</h1>
				</div>
			</header>
			<div className="card rounded-card p-5">
				<form onSubmit={save} className="flex flex-col gap-4">
					<label htmlFor="token" className="font-semibold">
						Token de acceso
					</label>
					<p id="token-help" className="-mt-2 text-ink2 text-sm">
						El mismo que usa el coach para publicar tu semana. Se guarda solo en este teléfono.
					</p>
					<Field
						inputId="token"
						name="token"
						type="password"
						required
						autoComplete="off"
						autoCapitalize="none"
						autoCorrect="off"
						spellCheck="false"
						enterKeyHint="done"
						placeholder="Pega aquí el token"
						aria-describedby="token-help"
						value={value}
						onChange={(event) => {
							setValue(event.target.value);
							setSaved(false);
						}}
					/>
					<Button large rounded component="button" type="submit">
						Guardar
					</Button>
					<p className="-mt-1 text-ink2 text-sm" aria-live="polite">
						{saved ? "Token guardado en este teléfono." : ""}
					</p>
				</form>
			</div>
			<TimerNotices />
			<p className="px-1 text-ink2 text-sm" aria-live="polite">
				{pending
					? `${pending} ${pending === 1 ? "cambio" : "cambios"} por enviar: saldrán cuando haya conexión.`
					: "Todos tus cambios están enviados."}
			</p>
		</Screen>
	);
}
