import { Button } from "konsta/react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Receipt } from "@/contract/receipt";
import { ScanError, scanReceipt } from "@/shared/data/receipts";
import { Icon } from "@/shared/icons";
import { Roll } from "@/shared/ui/roll";
import { toast } from "@/shared/ui/toast";
import "./receipt.css";

/** What the wait says, in turn: reading takes several seconds. */
const WAITING = [
	"Leyendo el ticket…",
	"Buscando la tienda…",
	"Descifrando las abreviaturas…",
	"Emparejando con tus productos…",
];

const PROBLEMS: Record<ScanError["reason"], [title: string, description: string]> = {
	offline: [
		"Escanear necesita conexión",
		"El ticket se lee en el servidor. Inténtalo de nuevo cuando tengas conexión.",
	],
	unreadable: [
		"No he podido leer el ticket",
		"Prueba con otra foto: el ticket entero, plano y con buena luz.",
	],
	exhausted: [
		"Se acabaron las lecturas de hoy",
		"El lector gratuito tiene un tope diario. Mañana vuelve a estar disponible.",
	],
	failed: ["No se pudo leer el ticket", "El lector ha fallado. Inténtalo de nuevo en un momento."],
};

/**
 * Floats over the tab bar, in the thumb's reach: the place of the screen's main action. What
 * stands in it is solid: the tab bar under it is the screen's one frosted layer.
 */
export function Dock({ children }: { children: ReactNode }) {
	return (
		<div
			// Over the page's buttons and fields, which Konsta stands at z-10.
			className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-5"
			style={{ bottom: "calc(max(0.75rem, env(safe-area-inset-bottom)) + 4.5rem)" }}
		>
			<div className="pointer-events-auto w-full max-w-md">{children}</div>
		</div>
	);
}

/** A receipt being read: its lines come in under a beam that sweeps down it. */
function ReadingReceipt() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 40 52"
			className="receipt-reading h-13 w-10 shrink-0 text-ink"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M6 3h28v44l-4.7-3-4.6 3-4.7-3-4.7 3-4.6-3L6 47z" className="fill-fill" />
			<path d="M12 13h16M12 21h16M12 29h10M12 37h13" className="receipt-lines" />
			<path d="M2 8h36" className="receipt-beam stroke-accent" strokeWidth="3" />
		</svg>
	);
}

/**
 * "Escanear ticket": opens the phone's camera, sends the photo to be read and hands the
 * reading to `onRead`. While it reads, the button gives way to the wait.
 */
export function Scan({ onRead }: { onRead: (receipt: Receipt) => void }) {
	const file = useRef<HTMLInputElement>(null);
	const [reading, setReading] = useState(false);
	const [said, setSaid] = useState(0);
	useEffect(() => {
		if (!reading) return setSaid(0);
		const timer = setInterval(() => setSaid((now) => (now + 1) % WAITING.length), 2400);
		return () => clearInterval(timer);
	}, [reading]);

	const send = (picked: File | undefined) => {
		if (!picked) return;
		setReading(true);
		scanReceipt(picked)
			.then(onRead, (error: unknown) => {
				const [title, description] = PROBLEMS[error instanceof ScanError ? error.reason : "failed"];
				toast.error(title, { description });
			})
			.finally(() => setReading(false));
	};

	return (
		<Dock>
			<AnimatePresence mode="popLayout" initial={false}>
				{reading ? (
					<motion.div
						key="reading"
						role="status"
						className="flex items-center gap-4 rounded-card bg-card px-5 py-3 shadow-edge"
						initial={{ opacity: 0, scale: 0.96 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{ opacity: 0, scale: 0.96 }}
						transition={{ type: "spring", duration: 0.35, bounce: 0 }}
					>
						<ReadingReceipt />
						<div className="min-w-0 flex-1">
							<p className="font-semibold text-lg leading-snug">
								<Roll className="block" text={WAITING[said] ?? ""} value={said} />
							</p>
							<p className="text-ink2 text-sm">Tarda unos segundos.</p>
						</div>
					</motion.div>
				) : (
					<motion.div
						key="scan"
						initial={{ opacity: 0, scale: 0.96 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{ opacity: 0, scale: 0.96 }}
						transition={{ type: "spring", duration: 0.35, bounce: 0 }}
					>
						<Button
							large
							rounded
							className="h-14 gap-2 shadow-edge"
							onClick={() => file.current?.click()}
						>
							<Icon name="camera" size={22} play={reading} />
							Escanear ticket
						</Button>
					</motion.div>
				)}
			</AnimatePresence>
			{/* The one native control: the phone's own camera. Not shown. */}
			<input
				ref={file}
				type="file"
				accept="image/*"
				capture="environment"
				className="sr-only"
				tabIndex={-1}
				aria-hidden="true"
				data-testid="receipt-input"
				onChange={(event) => {
					send(event.target.files?.[0]);
					event.target.value = "";
				}}
			/>
		</Dock>
	);
}
