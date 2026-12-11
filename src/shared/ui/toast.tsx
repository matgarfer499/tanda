import { Button, Toast } from "konsta/react";
import { useEffect, useRef, useSyncExternalStore } from "react";

type Options = {
	description?: string;
	/** One thing to do about it, such as taking it back. */
	action?: { label: string; onAction: () => void };
};
type Shown = Options & { id: number; title: string };

let current: Shown | null = null;
let count = 0;
const listeners = new Set<() => void>();
const show = (next: Shown | null) => {
	current = next;
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

/**
 * Says that something happened, over whatever screen is open. One at a time: a new one takes
 * the place of the last.
 */
export function toast(title: string, options: Options = {}) {
	show({ ...options, title, id: ++count });
}
toast.success = toast;
toast.error = toast;

/**
 * Where the toasts show: under the status bar, clear of the tab bar and the docks. Mounted once,
 * at the root. Konsta's toast is frosted glass that moves; here it is solid, so nothing is
 * blurred while it slides.
 */
export function Toaster() {
	const shown = useSyncExternalStore(subscribe, () => current);
	// It keeps its words while it leaves.
	const last = useRef(shown);
	if (shown) last.current = shown;
	const view = shown ?? last.current;

	useEffect(() => {
		if (!shown) return;
		const wait = setTimeout(() => show(null), shown.action ? 6000 : 3500);
		return () => clearTimeout(wait);
	}, [shown]);

	return (
		<Toast
			opened={shown !== null}
			position="center"
			role="status"
			onClick={() => show(null)}
			className={`top-[max(0.75rem,env(safe-area-inset-top))] bottom-auto! [transition-property:transform,translate,opacity,visibility] [&>.k-glass]:bg-ink! [&>.k-glass]:text-page! [&>.k-glass]:shadow-lg! [&>.k-glass]:backdrop-blur-none! ${shown ? "" : "invisible -translate-y-full!"}`}
			button={
				view?.action ? (
					<Button
						clear
						inline
						rounded
						className="h-11 px-3 font-semibold"
						onClick={() => view.action?.onAction()}
					>
						{view.action.label}
					</Button>
				) : undefined
			}
		>
			<div className="min-w-0">
				<p className="font-semibold leading-snug">{view?.title}</p>
				{view?.description ? (
					<p className="text-sm leading-snug opacity-75">{view.description}</p>
				) : null}
			</div>
		</Toast>
	);
}
