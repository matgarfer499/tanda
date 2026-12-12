import { Button } from "konsta/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useSyncExternalStore } from "react";

type Options = {
	description?: string;
	/** A toast with the key of one on screen takes its place, and its seconds start again. */
	key?: string;
	/** One thing to do about it, such as taking it back. */
	action?: { label: string; onAction: () => void };
};
type Shown = Options & { id: number; title: string };

/** The most on screen at once: a fourth pushes the oldest out. */
const MOST = 3;
let shown: Shown[] = [];
let count = 0;
const listeners = new Set<() => void>();
const set = (next: Shown[]) => {
	shown = next;
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const dismiss = (id: number) => {
	clearTimeout(timers.get(id));
	timers.delete(id);
	set(shown.filter((toast) => toast.id !== id));
};

/**
 * Says that something happened, over whatever screen is open. Each one stays a few seconds (a
 * little longer when it offers something to do) and they stack. Ones that repeat (a deletion
 * after a deletion) pass a `key`: the new one replaces the old in place, so there is one
 * "Deshacer" and it undoes the latest.
 */
export function toast(title: string, options: Options = {}) {
	const same = options.key === undefined ? undefined : shown.find((t) => t.key === options.key);
	const id = same?.id ?? ++count;
	const next = { ...options, title, id };
	set(same ? shown.map((t) => (t.id === id ? next : t)) : [...shown, next].slice(-MOST));
	clearTimeout(timers.get(id));
	timers.set(
		id,
		setTimeout(() => dismiss(id), options.action ? 6000 : 3500),
	);
}
toast.success = toast;
toast.error = toast;

/**
 * Where the toasts show: under the status bar, clear of the tab bar and the docks. Mounted once,
 * at the root. Solid, not Konsta's frosted toast: nothing is blurred while it moves. A tap
 * sends one away.
 */
export function Toaster() {
	const toasts = useSyncExternalStore(subscribe, () => shown);
	const reduce = useReducedMotion();
	const away = { opacity: 0, y: reduce ? 0 : -16 };
	return (
		// Always there and empty until a toast comes: a screen reader only says what is added to a
		// live region it already knows.
		<div
			role="log"
			aria-live="polite"
			className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-md flex-col gap-2 px-4"
		>
			<AnimatePresence initial={false} mode="popLayout">
				{toasts.map((item) => (
					<motion.div
						key={item.id}
						layout="position"
						initial={away}
						animate={{ opacity: 1, y: 0 }}
						exit={away}
						transition={{ type: "spring", duration: 0.4, bounce: 0 }}
						onClick={() => dismiss(item.id)}
						className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-2xl bg-ink py-2 ps-4 pe-2 text-page shadow-lg"
					>
						<div className="min-w-0 flex-1 py-1">
							<p className="font-semibold leading-snug">{item.title}</p>
							{item.description ? (
								<p className="text-sm leading-snug opacity-75">{item.description}</p>
							) : null}
						</div>
						{item.action ? (
							<Button
								clear
								inline
								rounded
								colors={{ textIos: "text-page", clearBgIos: "bg-transparent active:bg-page/20" }}
								className="h-11 shrink-0 px-3 font-semibold"
								onClick={() => item.action?.onAction()}
							>
								{item.action.label}
							</Button>
						) : null}
					</motion.div>
				))}
			</AnimatePresence>
		</div>
	);
}
