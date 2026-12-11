import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { routeTree } from "@/routeTree.gen";
import { ApiError } from "@/shared/data/api";
import { resumePush } from "@/shared/data/push";
import "./styles.css";

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			// Reads answer from the phone's own copy when there is no connection (`read`), so they
			// must run offline too; by default the library would hold them until the network is back.
			networkMode: "always",
			staleTime: 30_000,
			// A refusal will not change by asking again; a dropped connection already fell back.
			retry: (failures, error) => !(error instanceof ApiError) && failures < 1,
		},
	},
});
const router = createRouter({ routeTree, context: { queryClient }, scrollRestoration: true });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

const root = document.getElementById("root");
if (!root) throw new Error("#root is missing from index.html");

createRoot(root).render(
	<StrictMode>
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>
	</StrictMode>,
);

// Asks the browser not to evict the kept week, the queue and the photos. No answer is needed.
void navigator.storage?.persist?.().catch(() => {});
void resumePush();

// The service worker keeps the app's own files for opening it without a connection.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
	window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js"));
}
