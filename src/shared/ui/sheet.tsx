import { Sheet as KonstaSheet } from "konsta/react";
import {
	animate,
	motion,
	useDragControls,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type ComponentType,
	type ReactNode,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";

/** Konsta's sheet surface, moved by Motion instead of its own CSS transition. */
const Surface = KonstaSheet as unknown as ComponentType<
	ComponentProps<typeof motion.div> & {
		component: typeof motion.div;
		opened: boolean;
		backdrop: boolean;
	}
>;
/** Surface kept below the screen's edge, so pulling the sheet up shows no gap under it. */
const SPARE = 32;

/**
 * A bottom sheet. It rises on a spring, follows the finger 1:1 by its header, and on release
 * goes where the gesture was heading with the speed it was thrown at: shut past half its height,
 * back up otherwise. It can be caught while it rises. The page behind dims as far as the sheet
 * is up, is inert while it is open, and gets its focus back; Escape and a tap outside close it.
 */
export function Sheet({
	open,
	onClose,
	title,
	description,
	children,
}: {
	open: boolean;
	onClose: () => void;
	title: string;
	description?: string;
	children: ReactNode;
}) {
	const reduce = useReducedMotion();
	const titleId = useId();
	const panel = useRef<HTMLDivElement>(null);
	const controls = useDragControls();
	// In the page while it is open or still leaving.
	const [mounted, setMounted] = useState(open);
	if (open && !mounted) setMounted(true);
	/** How far down "shut" is: its own height, measured once it is in the page. */
	const [travel, setTravel] = useState(0);
	const y = useMotionValue(0);
	const dim = useTransform(y, (at) => (travel ? Math.min(1, Math.max(0, 1 - at / travel)) : 0));
	/** The finger's speed when it let go, for the spring that follows. */
	const thrown = useRef(0);
	const close = useRef(onClose);
	close.current = onClose;

	useLayoutEffect(() => {
		if (!mounted) return setTravel(0);
		const height = (panel.current?.offsetHeight ?? 0) - SPARE;
		y.jump(height);
		setTravel(height);
	}, [mounted, y]);

	// A spring from wherever the sheet is now: opening over a close, or the reverse, never jumps.
	useEffect(() => {
		if (!mounted || !travel) return;
		const velocity = thrown.current;
		thrown.current = 0;
		let live = true;
		const move = animate(
			y,
			open ? 0 : travel,
			reduce
				? { duration: 0.01 }
				: {
						type: "spring",
						duration: open ? 0.45 : 0.35,
						bounce: 0,
						...(velocity ? { velocity } : {}),
					},
		);
		if (!open) void move.then(() => live && setMounted(false));
		return () => {
			live = false;
			move.stop();
		};
	}, [open, mounted, travel, reduce, y]);

	useEffect(() => {
		if (!open) return;
		const before = document.activeElement as HTMLElement | null;
		const app = document.getElementById("root");
		app?.setAttribute("inert", "");
		// The page behind stays where it is while the sheet is up.
		document.documentElement.style.overflow = "hidden";
		panel.current?.focus({ preventScroll: true });
		const key = (event: KeyboardEvent) => {
			if (event.key === "Escape") close.current();
		};
		document.addEventListener("keydown", key);
		return () => {
			app?.removeAttribute("inert");
			document.documentElement.style.overflow = "";
			document.removeEventListener("keydown", key);
			before?.focus({ preventScroll: true });
		};
	}, [open]);

	if (!mounted) return null;
	return createPortal(
		<>
			<motion.div
				aria-hidden="true"
				className={`fixed inset-0 z-40 bg-black/40 ${open ? "" : "pointer-events-none"}`}
				style={{ opacity: dim }}
				onClick={onClose}
			/>
			<Surface
				component={motion.div}
				opened
				backdrop={false}
				ref={panel}
				role="dialog"
				aria-modal="true"
				aria-labelledby={titleId}
				tabIndex={-1}
				// Konsta parks it at the bottom edge with `translate`; Motion's `y` adds to that.
				className={`mx-auto max-w-md -translate-y-[calc(100%-32px)]! text-ink outline-none transition-none! ${open ? "" : "pointer-events-none"}`}
				style={{ y }}
				drag="y"
				dragControls={controls}
				dragListener={false}
				dragConstraints={{ top: 0 }}
				dragElastic={{ top: 0.06, bottom: 0 }}
				dragMomentum={false}
				onDragEnd={(_event, info) => {
					// Where it would come to rest, not where it was let go.
					const landing = y.get() + info.velocity.y * 0.2;
					if (landing > travel / 2) {
						thrown.current = info.velocity.y;
						onClose();
					} else {
						animate(
							y,
							0,
							reduce
								? { duration: 0.01 }
								: { type: "spring", duration: 0.4, bounce: 0.15, velocity: info.velocity.y },
						);
					}
				}}
			>
				<div className="flex max-h-[min(85dvh,40rem)] flex-col px-4 pb-[calc(max(1rem,env(safe-area-inset-bottom))+32px)]">
					{/* shortcut: only the header drags the sheet, so the list under it scrolls freely;
					    drag from the list at its top if that is ever missed. */}
					<div
						className="-mx-4 shrink-0 cursor-grab touch-none px-4 pt-3 pb-3"
						onPointerDown={(event) => controls.start(event)}
					>
						<span aria-hidden="true" className="mx-auto block h-1.5 w-10 rounded-full bg-ink/20" />
						<h2 id={titleId} className="mt-3 font-bold text-xl leading-tight">
							{title}
						</h2>
						{description ? <p className="mt-1 text-ink2">{description}</p> : null}
					</div>
					{children}
				</div>
			</Surface>
		</>,
		document.body,
	);
}
