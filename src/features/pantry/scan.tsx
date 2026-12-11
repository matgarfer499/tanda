import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Segmented, SegmentedButton } from "konsta/react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useRef, useState } from "react";
import type { Chain, ReceiptScan } from "@/contract/receipt";
import { discardScan, ScanError, scansQuery, submitReceipt } from "@/shared/data/receipts";
import { Icon } from "@/shared/icons";
import { NEUTRAL } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { toast } from "@/shared/ui/toast";
import "./receipt.css";

// The contract's chains, checked by type alone: importing its CHAINS would bring Zod and every
// schema into the pantry's bundle (a long task when the tab first opens).
const CHAINS = Object.keys({ Mercadona: true, Lidl: true } satisfies Record<
	Chain,
	true
>) as Chain[];

/** Why a ticket could not be sent or read, in words: [title, what to do]. */
const PROBLEMS: Record<ScanError["reason"] | "exhausted", [title: string, description: string]> = {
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
	full: [
		"Hay demasiados tickets sin verificar",
		"Verifica o descarta los que tienes en la despensa antes de escanear otro.",
	],
	failed: ["No se pudo leer el ticket", "El lector ha fallado. Inténtalo de nuevo en un momento."],
};

const CHAIN_KEY = "tanda.receipt-chain";
const SPRING = { type: "spring", duration: 0.35, bounce: 0 } as const;

/**
 * Floats over the tab bar, in the thumb's reach: the place of the screen's main action. What
 * stands in it is solid: the tab bar under it is the screen's one frosted layer.
 */
export function Dock({ children }: { children: ReactNode }) {
	return (
		<div
			// Over the page's buttons and fields, which Konsta stands at z-10.
			className="pointer-events-none fixed inset-x-0 bottom-(--dock) z-20 flex justify-center px-5"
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

/** The chain picked last time: one cook mostly shops at the same place. */
function lastChain(): Chain {
	const kept = localStorage.getItem(CHAIN_KEY);
	return CHAINS.find((chain) => chain === kept) ?? "Mercadona";
}

/**
 * "Escanear ticket": a sheet to say which shop it is from, then the camera or the photo
 * library. The photo goes to be read in the background; the pantry shows it until it is ready.
 */
export function Scan() {
	const client = useQueryClient();
	const camera = useRef<HTMLInputElement>(null);
	const library = useRef<HTMLInputElement>(null);
	const [open, setOpen] = useState(false);
	const [chain, setChain] = useState(lastChain);

	const pick = (chosen: Chain) => {
		setChain(chosen);
		localStorage.setItem(CHAIN_KEY, chosen);
	};
	const send = (picked: File | undefined) => {
		if (!picked) return;
		setOpen(false);
		submitReceipt(picked, chain, client).then(
			() =>
				toast("Leyendo el ticket", {
					description: "Sigue con lo tuyo: te aviso cuando esté listo para verificar.",
				}),
			(error: unknown) => {
				const [title, description] = PROBLEMS[error instanceof ScanError ? error.reason : "failed"];
				toast.error(title, { description });
			},
		);
	};
	/** The two ways to a photo: the phone's own pickers, not shown. */
	const input = (ref: typeof camera, testId: string, capture: boolean) => (
		<input
			ref={ref}
			type="file"
			accept="image/*"
			{...(capture ? { capture: "environment" } : {})}
			className="sr-only"
			tabIndex={-1}
			aria-hidden="true"
			data-testid={testId}
			onChange={(event) => {
				send(event.target.files?.[0]);
				event.target.value = "";
			}}
		/>
	);

	return (
		<>
			<Dock>
				<Button large rounded className="h-14 gap-2 shadow-edge" onClick={() => setOpen(true)}>
					<Icon name="camera" size={22} play={open} />
					Escanear ticket
				</Button>
			</Dock>
			<Sheet
				open={open}
				onClose={() => setOpen(false)}
				title="Escanear ticket"
				description="Con la tienda sé cuánto trae cada paquete. Lo leo mientras sigues usando la app."
			>
				<div className="grid gap-3 pt-1 pb-1">
					<Segmented
						strong
						rounded
						role="radiogroup"
						aria-label="Tienda"
						colors={{ strongBgIos: "bg-fill", strongHighlightBgIos: "bg-card" }}
					>
						{CHAINS.map((name) => (
							<SegmentedButton
								key={name}
								role="radio"
								aria-checked={name === chain}
								active={name === chain}
								className={`h-11 ${name === chain ? "text-ink!" : "text-ink2!"}`}
								onClick={() => pick(name)}
							>
								{name}
							</SegmentedButton>
						))}
					</Segmented>
					<Button large rounded className="h-14 gap-2" onClick={() => camera.current?.click()}>
						<Icon name="camera" size={22} />
						Hacer foto
					</Button>
					<Button
						large
						rounded
						tonal
						colors={NEUTRAL}
						className="h-14 gap-2"
						onClick={() => library.current?.click()}
					>
						<Icon name="images" size={22} />
						Elegir de la galería
					</Button>
				</div>
			</Sheet>
			{input(camera, "receipt-input", true)}
			{input(library, "receipt-library", false)}
		</>
	);
}

const lines = (scan: ReceiptScan) => {
	const count = scan.receipt?.lines.length ?? 0;
	return count === 1 ? "1 línea" : `${count} líneas`;
};

/**
 * The tickets sent to be read, at the top of the pantry: one being read says so, one read waits
 * for the cook to tap it and verify its products. Nothing opens by itself.
 */
export function Scans({ onVerify }: { onVerify: (scan: ReceiptScan) => void }) {
	const client = useQueryClient();
	const { data } = useQuery(scansQuery);
	const scans = data?.scans ?? [];
	if (!scans.length) return null;
	return (
		<ul aria-label="Tickets" className="mt-6 grid gap-3">
			<AnimatePresence initial={false} mode="popLayout">
				{scans.map((scan) => (
					<motion.li
						key={scan.id}
						className="min-w-0"
						layout="position"
						initial={{ opacity: 0, scale: 0.96 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{ opacity: 0, scale: 0.96 }}
						transition={SPRING}
					>
						{scan.status === "reading" ? (
							<div role="status" className="card flex items-center gap-4 rounded-card px-5 py-3">
								<ReadingReceipt />
								<div className="min-w-0 flex-1">
									<p className="font-semibold text-lg leading-snug">
										Leyendo el ticket de {scan.chain}…
									</p>
									<p className="text-ink2 text-sm">Puedes seguir usando la app.</p>
								</div>
							</div>
						) : scan.status === "done" ? (
							<Button
								clear
								colors={{ textIos: "text-ink", clearBgIos: "bg-card active:bg-fill" }}
								className="card h-auto min-h-18 w-full justify-start overflow-hidden gap-3 rounded-card py-3 pr-3 pl-4 text-left font-normal"
								onClick={() => onVerify(scan)}
							>
								<span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-white">
									<Icon name="check" size={20} />
								</span>
								<span className="block min-w-0 flex-1 whitespace-nowrap">
									<span className="block truncate font-semibold leading-snug">
										Verifica los productos
									</span>
									<span className="block truncate text-ink2 text-sm">
										Ticket de {scan.chain} · {lines(scan)}
									</span>
								</span>
								<Icon name="next" size={20} className="text-ink2" />
							</Button>
						) : (
							<div className="card flex items-center gap-3 rounded-card py-3 pr-2 pl-5">
								<div className="min-w-0 flex-1">
									<p className="font-semibold leading-snug">
										{PROBLEMS[scan.reason ?? "failed"][0]}
									</p>
									<p className="text-ink2 text-sm">{PROBLEMS[scan.reason ?? "failed"][1]}</p>
								</div>
								<Button
									clear
									rounded
									colors={{ textIos: "text-ink2", clearBgIos: "bg-transparent active:bg-fill" }}
									className="size-11 shrink-0 px-0"
									aria-label={`Descartar el ticket de ${scan.chain}`}
									onClick={() => discardScan(scan.id, client)}
								>
									<Icon name="close" size={20} />
								</Button>
							</div>
						)}
					</motion.li>
				))}
			</AnimatePresence>
		</ul>
	);
}
