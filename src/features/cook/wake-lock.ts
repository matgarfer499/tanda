import { useEffect } from "react";

/**
 * Keeps the screen on while cook mode is open. The browser drops the lock whenever the page is
 * hidden, so it is asked for again when the page comes back. Where there is no Wake Lock, or it
 * is refused (low battery), nothing happens: the phone just dims as usual.
 */
export function useWakeLock(): void {
	useEffect(() => {
		if (!("wakeLock" in navigator)) return;
		let lock: WakeLockSentinel | undefined;
		let open = true;
		const acquire = async () => {
			if (document.visibilityState !== "visible" || lock?.released === false) return;
			try {
				const granted = await navigator.wakeLock.request("screen");
				if (open) lock = granted;
				else void granted.release();
			} catch {
				// Refused: not worth a message.
			}
		};
		void acquire();
		document.addEventListener("visibilitychange", acquire);
		return () => {
			open = false;
			document.removeEventListener("visibilitychange", acquire);
			void lock?.release();
		};
	}, []);
}
