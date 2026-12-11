/**
 * A notification when a cook-mode timer ends, for a phone that is locked. The phone says when
 * each running timer ends; a Durable Object keeps them and its alarm wakes at the next end; the
 * Worker then sends one Web Push to every subscribed phone.
 */
import { DurableObject } from "cloudflare:workers";
import { z } from "zod";
import { timestamp } from "../src/contract/week.ts";
import { encrypt, vapid } from "./webpush.ts";

/** The secret is optional, so `wrangler types` does not know it: without it nothing is sent. */
type PushEnv = Env & { VAPID_PRIVATE_KEY?: string };

/**
 * How long after a timer's end the push leaves. An app that is open and in sight rings by
 * itself and withdraws the timer in that time, so the cook is not told twice; a locked phone
 * cannot, and is told three seconds late.
 */
const GRACE_MS = 3000;
/** One cook: a handful of phones and browsers, a handful of timers. More is not this app. */
const MAX_SUBSCRIPTIONS = 5;
const MAX_TIMERS = 30;

/**
 * The address a browser gave for its push service is user input that this Worker will `fetch`:
 * only https, only the push services of Safari, Chrome and Firefox. `testHost` (the
 * PUSH_TEST_HOST var, empty when deployed) adds one plain-http host for the tests' fake service.
 */
export function isPushService(endpoint: string, testHost: string): boolean {
	const url = URL.parse(endpoint);
	if (!url || url.username || url.password) return false;
	if (testHost && url.protocol === "http:" && url.host === testHost) return true;
	return (
		url.protocol === "https:" &&
		url.port === "" &&
		(url.hostname.endsWith(".push.apple.com") ||
			url.hostname === "fcm.googleapis.com" ||
			url.hostname === "updates.push.services.mozilla.com")
	);
}

const base64Url = (length: number) =>
	z
		.string()
		.length(length)
		.regex(/^[A-Za-z0-9_-]+$/);
const endpoint = z.string().max(1000);
const subscription = (testHost: string) =>
	z.strictObject({
		endpoint: endpoint.refine((value) => isPushService(value, testHost), "not a push service"),
		// A P-256 point (65 bytes) and the 16-byte secret, as the browser encodes them.
		keys: z.strictObject({ p256dh: base64Url(87), auth: base64Url(22) }),
	});
/** Key: `id`, the phone's own name for the timer. It becomes the notification's `tag`. */
const timerId = z.string().min(1).max(200);
const Timer = z.strictObject({
	id: timerId,
	ends_at: timestamp,
	/** The notification's title: the timer's label. */
	title: z.string().trim().min(1).max(120),
	/** Where a tap on the notification goes: cook mode, and nowhere else. */
	url: z
		.string()
		.max(300)
		.regex(/^\/cocina\/[a-z0-9-]+(\?[A-Za-z0-9=&%._~-]*)?$/),
});

type Stored = { ends_at: number; title: string; url: string; origin: string };
type Http = {
	parsed<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>>;
	json(body: unknown, status?: number): Response;
	fail(status: number, error: string): Response;
	done(): Response;
};

/** `/api/push`, `/api/push/subscription` and `/api/push/timers`: see docs/api.md. */
export async function push(
	request: Request,
	env: PushEnv,
	http: Http,
	resource = "",
): Promise<Response> {
	const timers = env.PUSH_TIMERS.get(env.PUSH_TIMERS.idFromName("timers"));
	switch (`${request.method} ${resource}`) {
		case "GET ":
			return http.json({ public_key: env.VAPID_PUBLIC_KEY, timers: await timers.list() });
		case "PUT subscription": {
			const { endpoint, keys } = await http.parsed(request, subscription(env.PUSH_TEST_HOST));
			await env.DB.batch([
				env.DB.prepare(
					`INSERT INTO push_subscriptions (endpoint, p256dh, auth, at) VALUES (?, ?, ?, ?)
					ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, at = excluded.at`,
				).bind(endpoint, keys.p256dh, keys.auth, new Date().toISOString()),
				env.DB.prepare(
					`DELETE FROM push_subscriptions WHERE endpoint NOT IN
					(SELECT endpoint FROM push_subscriptions ORDER BY at DESC LIMIT ?)`,
				).bind(MAX_SUBSCRIPTIONS),
			]);
			return http.done();
		}
		case "DELETE subscription": {
			const gone = await http.parsed(request, z.strictObject({ endpoint }));
			await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?")
				.bind(gone.endpoint)
				.run();
			return http.done();
		}
		case "PUT timers": {
			const { id, ends_at, ...timer } = await http.parsed(request, Timer);
			await timers.schedule(id, {
				...timer,
				ends_at: Date.parse(ends_at),
				// The app's own address, as the phone reached it: the link in the notification.
				origin: new URL(request.url).origin,
			});
			return http.done();
		}
		case "DELETE timers": {
			const { id } = await http.parsed(request, z.strictObject({ id: timerId }));
			await timers.withdraw(id);
			return http.done();
		}
		default:
			return ["", "subscription", "timers"].includes(resource)
				? http.fail(405, "method not allowed")
				: http.fail(404, "not found");
	}
}

/**
 * The timers that are running, one entry per id, and one alarm set for the first to end. A
 * write sets a state: scheduling an id again replaces its end, withdrawing twice is harmless.
 */
export class PushTimers extends DurableObject<PushEnv> {
	async schedule(id: string, timer: Stored): Promise<void> {
		const all = await this.ctx.storage.list<Stored>();
		if (!all.has(id) && all.size >= MAX_TIMERS) {
			// Full of timers nobody withdrew: the one that ends first makes room.
			const [first] = [...all].sort(([, a], [, b]) => a.ends_at - b.ends_at);
			if (first) await this.ctx.storage.delete(first[0]);
		}
		await this.ctx.storage.put(id, timer);
		await this.arm();
	}

	async withdraw(id: string): Promise<void> {
		await this.ctx.storage.delete(id);
		await this.arm();
	}

	async list(): Promise<{ id: string; ends_at: string }[]> {
		const all = await this.ctx.storage.list<Stored>();
		return [...all].map(([id, timer]) => ({ id, ends_at: new Date(timer.ends_at).toISOString() }));
	}

	/** One alarm per object: it is set for the first end there is. */
	private async arm(): Promise<void> {
		const ends = [...(await this.ctx.storage.list<Stored>()).values()].map((t) => t.ends_at);
		if (ends.length) await this.ctx.storage.setAlarm(Math.min(...ends) + GRACE_MS);
		else await this.ctx.storage.deleteAlarm();
	}

	override async alarm(): Promise<void> {
		const now = Date.now();
		const due = [...(await this.ctx.storage.list<Stored>())].filter(
			([, timer]) => timer.ends_at + GRACE_MS <= now,
		);
		// Forgotten before they are sent: an alarm that fails runs again, and a push must not.
		await this.ctx.storage.delete(due.map(([id]) => id));
		await this.arm();
		await Promise.all(
			due.map(([id, timer]) =>
				notify(this.env, timer.origin, {
					title: timer.title,
					body: "Temporizador terminado",
					// The same timer ringing again replaces its notification.
					tag: id,
					path: timer.url,
				}),
			),
		);
	}
}

/**
 * One Web Push to every subscribed phone. `origin` is the app's address as the phone reached
 * it; `path` is where a tap on the notification goes.
 */
export async function notify(
	env: PushEnv,
	origin: string,
	message: { title: string; body: string; tag: string; path: string },
): Promise<void> {
	const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
	if (!publicKey || !privateKey) return;
	// Declarative Web Push: iOS 18.4 and later show it with no code running on the phone; any
	// other browser hands the same JSON to the service worker (src/app/sw.js), which shows it.
	const payload = new TextEncoder().encode(
		JSON.stringify({
			web_push: 8030,
			notification: {
				title: message.title,
				body: message.body,
				tag: message.tag,
				navigate: origin + message.path,
			},
		}),
	);
	const { results } = await env.DB.prepare(
		"SELECT endpoint, p256dh, auth FROM push_subscriptions",
	).all<{ endpoint: string; p256dh: string; auth: string }>();
	await Promise.all(
		results.map(async (sub) => {
			// Nothing of the subscription or the keys is logged: the status says enough.
			let status = 0;
			try {
				const response = await fetch(sub.endpoint, {
					method: "POST",
					// A push service answers; one that sends us elsewhere is not followed.
					redirect: "manual",
					headers: {
						authorization: await vapid(new URL(sub.endpoint).origin, origin, publicKey, privateKey),
						"content-encoding": "aes128gcm",
						"content-type": "application/octet-stream",
						// Ten minutes: a phone that was out of reach still hears about the pot.
						ttl: "600",
						urgency: "high",
					},
					body: await encrypt(payload, sub.p256dh, sub.auth),
				});
				status = response.status;
			} catch {
				// No connection to the push service, or a key that does not decode.
			}
			if (status === 404 || status === 410) {
				// The push service says this subscription is over.
				await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?")
					.bind(sub.endpoint)
					.run();
			} else if (status < 200 || status > 299) {
				console.warn(JSON.stringify({ message: "push not accepted", status }));
			}
		}),
	);
}
