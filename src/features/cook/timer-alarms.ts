import { useEffect } from "react";
import { toast } from "@/shared/liquid-glass/glass-toast";
import { ring } from "./alarm.ts";
import { useTimers } from "./timer-store.ts";

/**
 * Rings for every timer that runs out, whatever screen is open: the cook who leaves cook mode to
 * tick the shopping list still hears the lentils. Mounted once, at the root.
 */
export function useTimerAlarms(): void {
	const { all, markAlerted } = useTimers();
	useEffect(() => {
		const waiting = Object.entries(all).flatMap(([key, record]) =>
			record.status === "running" && !record.alerted ? [{ key, endsAt: record.endsAt }] : [],
		);
		if (!waiting.length) return;
		const fire = () => {
			const due = waiting.filter((timer) => timer.endsAt <= Date.now());
			for (const timer of due) markAlerted(timer.key);
			if (!due.length) return;
			ring();
			// Cook mode shows its own "listo": the toast is for every other screen.
			if (!location.pathname.startsWith("/cocina/")) toast("Un temporizador ha terminado");
		};
		fire();
		// Asked for again when the page comes back: a timer that ran out in the background rings now.
		const wait = setTimeout(
			fire,
			Math.max(0, Math.min(...waiting.map((t) => t.endsAt)) - Date.now()),
		);
		document.addEventListener("visibilitychange", fire);
		return () => {
			clearTimeout(wait);
			document.removeEventListener("visibilitychange", fire);
		};
	}, [all, markAlerted]);
}
