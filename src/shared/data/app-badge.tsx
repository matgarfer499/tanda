import { CatchBoundary, useLocation } from "@tanstack/react-router";
import { Suspense, useEffect } from "react";
import { setBadge, toBuy, usePushState } from "./push.ts";
import { useTanda } from "./week.ts";

function Count() {
	const tanda = useTanda();
	const count = toBuy(tanda.week.shopping, tanda.tick);
	useEffect(() => {
		const show = () => setBadge(count);
		show();
		// iOS can drop the number while the app is away: put back when it returns.
		document.addEventListener("visibilitychange", show);
		return () => document.removeEventListener("visibilitychange", show);
	}, [count]);
	return null;
}

/**
 * Keeps the number on the app's icon at the lines of this week's list still to buy. It shows
 * nothing itself. The week is read apart from the screen: while it loads, or when there is no
 * week or no valid token, the screen says so and the icon just keeps its number.
 */
export function AppBadge() {
	const path = useLocation({ select: (location) => location.pathname });
	// iOS shows a badge only once notifications are allowed, so it follows that switch.
	if (usePushState() !== "on") return null;
	return (
		<CatchBoundary getResetKey={() => path} errorComponent={() => null}>
			<Suspense>
				<Count />
			</Suspense>
		</CatchBoundary>
	);
}
