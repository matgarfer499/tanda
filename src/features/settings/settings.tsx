import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState, useSyncExternalStore } from "react";
import { token } from "@/shared/data/api";
import { disablePush, enablePush, type PushState, usePushState } from "@/shared/data/push";
import { queued } from "@/shared/data/writes";
import { GlassButton, GlassCard } from "@/shared/liquid-glass";
import { Switch } from "@/shared/liquid-glass/controls/Switch";
import { GlassInput } from "@/shared/liquid-glass/glass-input";
import { Screen } from "@/shared/ui/screen";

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
 * kit's switch is a WebGL canvas, so the line under it always says the state in words.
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
		<GlassCard className="rounded-card p-5">
			<div className="[&>div]:flex [&>div]:min-h-11 [&>div]:w-full [&>div]:justify-between [&_label>span]:font-semibold [&_label>span]:text-base [&_label>span]:text-ink">
				<Switch
					label="Avisos de temporizador"
					labelSide="left"
					checked={wanted ?? state === "on"}
					disabled={busy || !signedIn || state === "unsupported" || state === "denied"}
					onChange={toggle}
				/>
			</div>
			<p className="mt-2 text-pretty text-ink2 text-sm" aria-live="polite">
				{failed
					? "No se han podido cambiar. Comprueba la conexión y prueba otra vez."
					: signedIn
						? NOTICES[state]
						: "Guarda primero el token de acceso."}
			</p>
		</GlassCard>
	);
}

/** Where the token is pasted, once per phone. It stays on the phone and travels only in a header. */
export function Settings() {
	const [value, setValue] = useState(token.get);
	const pending = useSyncExternalStore(queued.subscribe, queued.size);
	const client = useQueryClient();
	const navigate = useNavigate();

	const save = (event: FormEvent) => {
		event.preventDefault();
		if (!value.trim()) return;
		token.set(value);
		// Everything read with the old token is asked for again.
		void client.resetQueries();
		void navigate({ to: "/" });
	};

	return (
		<Screen className="gap-5">
			<header>
				<p className="font-semibold text-ink2 text-sm">Tanda</p>
				<h1 className="font-bold text-3xl">Ajustes</h1>
			</header>
			<GlassCard className="rounded-card p-5">
				<form onSubmit={save} className="flex flex-col gap-4">
					<label htmlFor="token" className="font-semibold">
						Token de acceso
					</label>
					<p id="token-help" className="-mt-2 text-ink2 text-sm">
						El mismo que usa el coach para publicar tu semana. Se guarda solo en este teléfono.
					</p>
					<GlassInput
						id="token"
						name="token"
						type="password"
						size="lg"
						className="w-full"
						required
						autoComplete="off"
						autoCapitalize="none"
						autoCorrect="off"
						spellCheck={false}
						enterKeyHint="done"
						placeholder="Pega aquí el token"
						clearLabel="Borrar"
						aria-describedby="token-help"
						value={value}
						onChange={(event) => setValue(event.currentTarget.value)}
					/>
					<GlassButton
						type="submit"
						size="xl"
						material="tinted"
						className="w-full bg-accent text-on-accent"
					>
						Guardar y abrir la semana
					</GlassButton>
				</form>
			</GlassCard>
			<TimerNotices />
			<p className="px-1 text-ink2 text-sm" aria-live="polite">
				{pending
					? `${pending} ${pending === 1 ? "cambio" : "cambios"} por enviar: saldrán cuando haya conexión.`
					: "Todos tus cambios están enviados."}
			</p>
		</Screen>
	);
}
