/**
 * Receipts: sending a photo of one to be read in the background, the readings that wait to be
 * verified, and what the cook taught the app about its lines (aliases). Sending needs a connection. Aliases are sent as the cook confirms; when that
 * fails they wait on the phone and go with the next try, so a correction is never typed twice.
 */
import { type QueryClient, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import type {
	Chain,
	ReceiptAlias,
	ReceiptAliases,
	ReceiptScan,
	ReceiptScans,
} from "../../contract/receipt.ts";
import { ApiError, amend, api, read } from "./api.ts";
import { resize } from "./photos.ts";

/** Long side in px and JPEG quality: small print still reads, and it stays under the API's 1 MB. */
const MAX_SIDE = 1600;
const QUALITY = 0.8;
const PENDING_KEY = "tanda.aliases";
const PATH = "/receipt-aliases";

const aliasesQuery = queryOptions({
	queryKey: ["receipt-aliases"],
	queryFn: () => read<ReceiptAliases>(PATH),
});

/** `stored` with `newer` laid over it: per chain and line, the later `at` wins, as on the server. */
export function mergeAliases(stored: ReceiptAlias[], newer: ReceiptAlias[]): ReceiptAlias[] {
	const byKey = new Map<string, ReceiptAlias>();
	for (const alias of [...stored, ...newer]) {
		const key = `${alias.chain.toLowerCase()}/${alias.raw}`;
		const there = byKey.get(key);
		if (!there || Date.parse(alias.at) > Date.parse(there.at)) byKey.set(key, alias);
	}
	return [...byKey.values()];
}

function pending(): ReceiptAlias[] {
	try {
		return JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]") as ReceiptAlias[];
	} catch {
		return [];
	}
}

/** Why a ticket could not be sent, for the screen to say it in words. */
export class ScanError extends Error {
	constructor(readonly reason: "offline" | "unreadable" | "full" | "failed") {
		super(`scan ${reason}`);
	}
}

/**
 * The tickets sent to be read and what became of them. Asked again every few seconds while one
 * is still being read, and whenever the app comes back to the front.
 */
export const scansQuery = queryOptions({
	queryKey: ["receipts"],
	queryFn: async (): Promise<ReceiptScans> => {
		// Discards the server has not heard of yet: sent again, and never shown meanwhile.
		await Promise.all(discarded().map(sendDiscard));
		const { scans } = await read<ReceiptScans>("/receipts");
		const gone = new Set(discarded());
		return { scans: scans.filter((scan) => !gone.has(scan.id)) };
	},
	refetchInterval: (query) =>
		query.state.data?.scans.some((scan) => scan.status === "reading") ? 4000 : false,
});

/**
 * Sends the photo of a ticket to be read in the background: scaled down on the phone, read by
 * the server, which says by push when it is done. Resolves once the server has the photo; it
 * belongs to no screen, so leaving the pantry meanwhile loses nothing.
 */
export async function submitReceipt(file: Blob, chain: Chain, client: QueryClient): Promise<void> {
	let jpeg: Blob;
	try {
		jpeg = await resize(file, MAX_SIDE, QUALITY);
	} catch {
		// Not a picture the phone can open.
		throw new ScanError("unreadable");
	}
	let id: string;
	try {
		const sent = await api(`/receipts?chain=${encodeURIComponent(chain)}`, {
			method: "POST",
			body: jpeg,
		});
		id = ((await sent.json()) as { id: string }).id;
	} catch (error) {
		if (!(error instanceof ApiError)) throw new ScanError("offline");
		if (error.status === 429) throw new ScanError("full");
		throw new ScanError([413, 415].includes(error.status) ? "unreadable" : "failed");
	}
	// On the pantry at once, before the next answer from the server.
	const scan: ReceiptScan = {
		id,
		chain,
		at: new Date().toISOString(),
		status: "reading",
		reason: null,
		receipt: null,
	};
	client.setQueryData(scansQuery.queryKey, (stored) => ({
		scans: [scan, ...(stored?.scans ?? []).filter((one) => one.id !== id)],
	}));
	void client.invalidateQueries({ queryKey: scansQuery.queryKey });
}

/** Forgets a ticket: verified into the pantry, or discarded. Gone from the screen at once. */
export function discardScan(id: string, client: QueryClient): void {
	const without = (stored?: ReceiptScans) => ({
		scans: (stored?.scans ?? []).filter((scan) => scan.id !== id),
	});
	client.setQueryData(scansQuery.queryKey, without);
	amend<ReceiptScans>("/receipts", without);
	// Kept on the phone until the server has it: a ticket already added to the pantry must not
	// come back to be added twice.
	setDiscarded([...new Set([...discarded(), id])]);
	void sendDiscard(id);
}

const DISCARDED_KEY = "tanda.receipt-discarded";

function discarded(): string[] {
	try {
		return JSON.parse(localStorage.getItem(DISCARDED_KEY) ?? "[]") as string[];
	} catch {
		return [];
	}
}

function setDiscarded(ids: string[]): void {
	try {
		localStorage.setItem(DISCARDED_KEY, JSON.stringify(ids));
	} catch {
		// Storage full: the DELETE below is still sent.
	}
}

/** Offline it stays in the list to send again; once the server answers it is dropped. */
async function sendDiscard(id: string): Promise<void> {
	try {
		await api(`/receipts/${id}`, { method: "DELETE" });
	} catch (error) {
		if (!(error instanceof ApiError) || error.status >= 500) return;
	}
	setDiscarded(discarded().filter((one) => one !== id));
}

/** Sends the aliases that wait. They stay on the phone until the server has them. */
async function send(): Promise<void> {
	const waiting = pending();
	if (!waiting.length) return;
	try {
		await api(PATH, { method: "POST", body: JSON.stringify({ aliases: waiting }) });
	} catch (error) {
		// A batch the server calls malformed cannot go better next time.
		if (!(error instanceof ApiError && error.status === 400)) return;
	}
	const sent = new Set(waiting.map((alias) => JSON.stringify(alias)));
	const left = pending().filter((alias) => !sent.has(JSON.stringify(alias)));
	localStorage.setItem(PENDING_KEY, JSON.stringify(left));
	// The kept copy gets them too, so a receipt read without a fresh answer still knows them.
	amend<ReceiptAliases>(PATH, (kept) => ({ aliases: mergeAliases(kept.aliases, waiting) }));
}

/** The aliases, and `remember(aliases)` to add to them. */
export function useReceiptAliases() {
	const client = useQueryClient();
	const { data } = useQuery(aliasesQuery);

	// What an earlier visit could not send goes now.
	useEffect(() => void send(), []);

	return useMemo(
		() => ({
			aliases: mergeAliases(data?.aliases ?? [], pending()),
			remember(aliases: ReceiptAlias[]) {
				if (!aliases.length) return;
				localStorage.setItem(PENDING_KEY, JSON.stringify(mergeAliases(pending(), aliases)));
				// On the screen at once, whatever the connection does.
				client.setQueryData(aliasesQuery.queryKey, (stored) => ({
					aliases: mergeAliases(stored?.aliases ?? [], aliases),
				}));
				void send();
			},
		}),
		[client, data],
	);
}
