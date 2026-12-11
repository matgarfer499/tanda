/**
 * Receipts: sending a photo of one to be read, and what the cook taught the app about its
 * lines (aliases). Reading needs a connection. Aliases are sent as the cook confirms; when that
 * fails they wait on the phone and go with the next try, so a correction is never typed twice.
 */
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import type { Receipt, ReceiptAlias, ReceiptAliases } from "../../contract/receipt.ts";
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

/** Why a receipt could not be read, for the screen to say it in words. */
export class ScanError extends Error {
	constructor(readonly reason: "offline" | "unreadable" | "exhausted" | "failed") {
		super(`scan ${reason}`);
	}
}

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

/** Reads the photo of a receipt: scaled down on the phone, read by the API, stored nowhere. */
export async function scanReceipt(file: Blob): Promise<Receipt> {
	let jpeg: Blob;
	try {
		jpeg = await resize(file, MAX_SIDE, QUALITY);
	} catch {
		// Not a picture the phone can open.
		throw new ScanError("unreadable");
	}
	try {
		return (await (await api("/receipts", { method: "POST", body: jpeg })).json()) as Receipt;
	} catch (error) {
		if (!(error instanceof ApiError)) throw new ScanError("offline");
		if (error.status === 429) throw new ScanError("exhausted");
		throw new ScanError([413, 415, 422].includes(error.status) ? "unreadable" : "failed");
	}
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
