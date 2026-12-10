import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type Handler = (event: Record<string, unknown>) => void;

/** sw.js as the browser runs it, with a service worker's globals stood in. */
function worker(open: { focus: () => Promise<void> }[] = []) {
	const handlers: Record<string, Handler> = {};
	const waited: Promise<unknown>[] = [];
	const self = {
		location: { origin: "https://tanda.example" },
		addEventListener: (type: string, handler: Handler) => {
			handlers[type] = handler;
		},
		registration: { showNotification: vi.fn(async () => {}) },
		clients: { matchAll: async () => open, openWindow: vi.fn(async () => {}) },
	};
	const source = readFileSync("src/app/sw.js", "utf8").replace("__FILES__", "[]");
	runInNewContext(source, { self, URL, caches: {} });
	const dispatch = async (type: string, event: Record<string, unknown>) => {
		handlers[type]?.({ ...event, waitUntil: (work: Promise<unknown>) => waited.push(work) });
		await Promise.all(waited);
	};
	return { self, dispatch };
}

const clicked = (url: unknown) => ({ notification: { close: vi.fn(), data: { url } } });

describe("push", () => {
	it("shows the timer's notification, tagged so a repeat replaces it", async () => {
		const { self, dispatch } = worker();
		const notification = {
			title: "Hervir las lentejas",
			body: "Temporizador terminado",
			tag: "2026-01-05/lentejas/olla/hervir",
			navigate: "https://tanda.example/cocina/lentejas?step=2",
		};
		await dispatch("push", { data: { json: () => ({ web_push: 8030, notification }) } });
		expect(self.registration.showNotification).toHaveBeenCalledExactlyOnceWith(
			"Hervir las lentejas",
			{
				body: "Temporizador terminado",
				tag: notification.tag,
				data: { url: notification.navigate },
			},
		);
	});

	it("shows something for a push it cannot read: a silent one costs the subscription", async () => {
		const { self, dispatch } = worker();
		await dispatch("push", { data: null });
		await dispatch("push", { data: { json: () => "text" } });
		expect(self.registration.showNotification).toHaveBeenCalledTimes(2);
		expect(self.registration.showNotification).toHaveBeenLastCalledWith("Tanda", {
			body: "Temporizador terminado",
			tag: "tanda",
			data: { url: undefined },
		});
	});
});

describe("notificationclick", () => {
	it("opens cook mode at the timer's step when the app is closed", async () => {
		const { self, dispatch } = worker();
		const event = clicked("https://tanda.example/cocina/lentejas?step=2");
		await dispatch("notificationclick", event);
		expect(event.notification.close).toHaveBeenCalled();
		expect(self.clients.openWindow).toHaveBeenCalledExactlyOnceWith("/cocina/lentejas?step=2");
	});

	it("brings the open app to the front instead of opening another", async () => {
		const app = { focus: vi.fn(async () => {}) };
		const { self, dispatch } = worker([app]);
		await dispatch("notificationclick", clicked("https://tanda.example/cocina/lentejas"));
		expect(app.focus).toHaveBeenCalled();
		expect(self.clients.openWindow).not.toHaveBeenCalled();
	});

	it.each([
		"https://example.com/cocina/lentejas",
		"//example.com/cocina/lentejas",
		"https://tanda.example/api/weeks",
		"https://tanda.example/cocina/../ajustes",
		"https://tanda.example/cocina/a/b",
		"javascript:alert(1)",
		"http://[",
		undefined,
		42,
	])("goes to the first screen, not to %s", async (url) => {
		const { self, dispatch } = worker();
		await dispatch("notificationclick", clicked(url));
		expect(self.clients.openWindow).toHaveBeenCalledExactlyOnceWith("/");
	});
});
