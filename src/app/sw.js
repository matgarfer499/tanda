// The service worker: keeps the app's own files so it opens without a connection.
// vite.config.ts fills in the two placeholders at build time. The week's data is not kept
// here: the app keeps its own copy of what it reads (src/shared/data/api.ts).
const CACHE = "tanda-app-__VERSION__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
	// No skipWaiting: a new version takes over when the app is next opened, so an open page
	// never loses the files of the version it is running.
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((names) =>
				Promise.all(
					names
						.filter((name) => name.startsWith("tanda-app-") && name !== CACHE)
						.map((name) => caches.delete(name)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);
	if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
	// The API needs the token and its answers change: the app handles those itself.
	if (url.pathname.startsWith("/api/")) return;
	if (event.request.mode === "navigate") {
		// Any route is the same page. The network first, so a new version arrives when online.
		event.respondWith(fetch(event.request).catch(() => caches.match("/", { cacheName: CACHE })));
		return;
	}
	// Built files have their content in their name: what is kept is always right.
	event.respondWith(
		caches.match(event.request, { cacheName: CACHE }).then((kept) => kept ?? fetch(event.request)),
	);
});

// A cook-mode timer ended (worker/push.ts). Always shown: the subscription promised that every
// push shows something (userVisibleOnly), and Safari is expected to end one that does not. An
// app that is open and in sight does not get here: it withdrew the timer when its own alarm
// rang. The message is declarative Web Push, which iOS 18.4 and later are meant to show by
// themselves, without this code; the same tag keeps it to one notification either way.
self.addEventListener("push", (event) => {
	let notice = {};
	try {
		notice = event.data.json().notification ?? {};
	} catch {
		// Not ours, or not JSON: still shown, with the words below.
	}
	event.waitUntil(
		self.registration.showNotification(String(notice.title ?? "Tanda"), {
			body: String(notice.body ?? "Temporizador terminado"),
			tag: String(notice.tag ?? "tanda"),
			data: { url: notice.navigate },
		}),
	);
});

// Where a notification may lead: cook mode or the pantry (a ticket read, worker/scans.ts) on
// this origin, or the app's first screen.
function target(link) {
	let url;
	try {
		url = new URL(link, self.location.origin);
	} catch {
		return "/";
	}
	const ours =
		url.origin === self.location.origin && /^\/(cocina\/[a-z0-9-]+|despensa)$/.test(url.pathname);
	return ours ? url.pathname + url.search : "/";
}

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const path = target(event.notification.data?.url);
	event.waitUntil(
		self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) =>
			// The app that is open keeps its place: its timers are on every screen.
			open[0] ? open[0].focus() : self.clients.openWindow(path),
		),
	);
});
