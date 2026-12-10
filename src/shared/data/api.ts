/** The phone's side of `docs/api.md`: the token, and reads that still answer without a connection. */

const TOKEN_KEY = "tanda.token";
const READ_PREFIX = "tanda.read:";

export const token = {
	get: () => localStorage.getItem(TOKEN_KEY) ?? "",
	set: (value: string) => localStorage.setItem(TOKEN_KEY, value.trim()),
};

/** The server answered, and it was not a yes. */
export class ApiError extends Error {
	constructor(readonly status: number) {
		super(`API ${status}`);
	}
}

/** Throws `ApiError` on a refusal and whatever `fetch` throws when there is no connection. */
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
	const response = await fetch(`/api${path}`, {
		...init,
		// The token travels in the header only: never in a URL, so never in a log or the history.
		headers: { ...init.headers, authorization: `Bearer ${token.get()}` },
	});
	if (!response.ok) throw new ApiError(response.status);
	return response;
}

/**
 * GET as JSON. Each answer is kept, and given back when the connection fails or the server
 * breaks (5xx), so the week reads the same offline. A refusal (401, 404) is the server's answer
 * and is never papered over.
 */
export async function read<T>(path: string): Promise<T> {
	const key = READ_PREFIX + path;
	try {
		const text = await (await api(path)).text();
		try {
			localStorage.setItem(key, text);
		} catch {
			// Storage full: the answer is still good, it just will not be there offline.
		}
		return JSON.parse(text) as T;
	} catch (error) {
		const kept = localStorage.getItem(key);
		const refused = error instanceof ApiError && error.status < 500;
		if (refused || kept === null) throw error;
		return JSON.parse(kept) as T;
	}
}

/** Changes a kept answer, when there is one: what was sent must read the same without a connection. */
export function amend<T>(path: string, change: (kept: T) => T): void {
	const key = READ_PREFIX + path;
	try {
		const kept = localStorage.getItem(key);
		if (kept !== null) localStorage.setItem(key, JSON.stringify(change(JSON.parse(kept) as T)));
	} catch {
		// Storage full or a broken copy: the next read replaces it.
	}
}

/** Drops kept answers whose path does not start with one of `keep`: weeks that are over. */
export function forget(prefix: string, keep: string[]): void {
	for (const key of Object.keys(localStorage)) {
		const path = key.startsWith(READ_PREFIX + prefix) ? key.slice(READ_PREFIX.length) : null;
		if (path && !keep.some((kept) => path.startsWith(kept))) localStorage.removeItem(key);
	}
}
