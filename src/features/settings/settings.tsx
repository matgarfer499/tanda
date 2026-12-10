import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState, useSyncExternalStore } from "react";
import { token } from "@/shared/data/api";
import { queued } from "@/shared/data/writes";
import { GlassButton, GlassCard } from "@/shared/liquid-glass";
import { GlassInput } from "@/shared/liquid-glass/glass-input";
import { Screen } from "@/shared/ui/screen";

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
			<p className="px-1 text-ink2 text-sm" aria-live="polite">
				{pending
					? `${pending} ${pending === 1 ? "cambio" : "cambios"} por enviar: saldrán cuando haya conexión.`
					: "Todos tus cambios están enviados."}
			</p>
		</Screen>
	);
}
