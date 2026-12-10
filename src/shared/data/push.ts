/**
 * The phone's side of timer notifications (`worker/push.ts`): the switch in Ajustes subscribes
 * this phone to Web Push, and each running timer tells the server when it ends, so the phone
 * says so even when it is locked. The number on the app's icon follows the same switch: iOS
 * shows it only once notifications are allowed.
 */
import { useSyncExternalStore } from "react";
import { api } from "./api.ts";

const FLAG = "tanda.push";

/**
 * `unsupported`: this browser cannot, or the app is open in a tab and not installed (iOS only
 * has Web Push in the app on the home screen). `denied`: the cook said no to the system's question.
 */
export type PushState = "unsupported" | "denied" | "off" | "on";

/** Opened from its own icon. `navigator.standalone` is iOS's older word for it. */
const installed = () =>
	matchMedia("(display-mode: standalone)").matches ||
	(navigator as { standalone?: boolean }).standalone === true;

export function pushState(): PushState {
	const able = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
	if (!able || !installed()) return "unsupported";
	if (Notification.permission === "denied") return "denied";
	const on = Notification.permission === "granted" && localStorage.getItem(FLAG) === "1";
	return on ? "on" : "off";
}

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
function changed() {
	for (const listener of listeners) listener();
}
export const usePushState = () => useSyncExternalStore(subscribe, pushState);

const send = (subscription: PushSubscription) => {
	const { endpoint, keys } = subscription.toJSON();
	return api("/push/subscription", { method: "PUT", body: JSON.stringify({ endpoint, keys }) });
};

/**
 * Subscribes this phone. Call it straight from a tap: iOS only asks for permission then.
 * Throws when the server or the push service cannot be reached.
 */
export async function enablePush(): Promise<void> {
	// Before any other wait, so the question is still part of the tap.
	const answer = await Notification.requestPermission();
	changed();
	if (answer !== "granted") return;
	const registration = await navigator.serviceWorker.getRegistration();
	if (!registration) throw new Error("no service worker");
	const { public_key } = (await (await api("/push")).json()) as { public_key: string };
	if (!public_key) throw new Error("the server has no VAPID key");
	const subscription = await registration.pushManager.subscribe({
		// Safari refuses a subscription that could push without showing anything.
		userVisibleOnly: true,
		// As bytes: not every browser takes the base64url text the server keeps.
		applicationServerKey: Uint8Array.from(
			atob(public_key.replace(/-/g, "+").replace(/_/g, "/")),
			(char) => char.charCodeAt(0),
		),
	});
	await send(subscription);
	localStorage.setItem(FLAG, "1");
	changed();
}

/** Off at once on this phone; the server is told when it can be reached. */
export async function disablePush(): Promise<void> {
	localStorage.removeItem(FLAG);
	changed();
	void navigator.clearAppBadge?.().catch(() => {});
	const registration = await navigator.serviceWorker.getRegistration();
	const subscription = await registration?.pushManager.getSubscription();
	if (!subscription) return;
	// Offline, the server keeps an address that no longer answers: the push service says so
	// at the next push and the server drops it.
	await api("/push/subscription", {
		method: "DELETE",
		body: JSON.stringify({ endpoint: subscription.endpoint }),
	}).catch(() => {});
	await subscription.unsubscribe();
}

/**
 * On startup: the server is told this phone's subscription again (it forgets one the push
 * service refused), and a subscription the system took away turns the switch off.
 */
export async function resumePush(): Promise<void> {
	if (pushState() !== "on") return;
	try {
		const registration = await navigator.serviceWorker.getRegistration();
		const subscription = await registration?.pushManager.getSubscription();
		if (subscription) await send(subscription);
		else if (registration) {
			localStorage.removeItem(FLAG);
			changed();
		}
	} catch {
		// No connection: the next start tries again.
	}
}

let last: Promise<unknown> = Promise.resolve();
/**
 * Tells the server when a running timer ends or, with no `timer`, that it no longer will
 * (paused, reset, or it rang with the app in sight). One after another, so a start and a quick
 * pause arrive in that order. It never fails: a timer started offline just has no push, and
 * the alarm of the open app does not depend on any of this.
 */
export function pushTimer(id: string, timer?: { endsAt: number; title: string; url: string }) {
	if (pushState() !== "on") return;
	const body = timer
		? {
				id,
				ends_at: new Date(timer.endsAt).toISOString(),
				title: timer.title.slice(0, 120),
				url: timer.url,
			}
		: { id };
	last = last
		.then(() =>
			api("/push/timers", { method: timer ? "PUT" : "DELETE", body: JSON.stringify(body) }),
		)
		.catch(() => {});
}

/** Shopping lines still to buy: not ticked in the shop and not taken home. */
export function toBuy(
	lines: { id: string }[],
	tick: (item: string) => { checked: boolean; bought?: boolean | undefined } | undefined,
): number {
	return lines.filter((line) => {
		const state = tick(line.id);
		return !state?.checked && !state?.bought;
	}).length;
}

/** The number on the app's icon; 0 takes it away. Nothing where the browser has no badge. */
export function setBadge(count: number): void {
	if (!("setAppBadge" in navigator)) return;
	void (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
}
