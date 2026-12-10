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
