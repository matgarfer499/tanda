/**
 * Tickets read in the background. The phone sends the photo and goes on; this Durable Object
 * keeps it, reads it on an alarm (up to 15 minutes of wall time, on the free plan), fills the
 * amounts from the chain's catalogue, drops the photo and tells the phone by Web Push. The
 * reading waits here until the cook verifies it or discards it.
 */
import { DurableObject } from "cloudflare:workers";
import { type Chain, MAX_SCANS, type ReceiptScan } from "../src/contract/receipt.ts";
import { products, withPacks } from "./catalogue.ts";
import { notify } from "./push.ts";
import { ReadError, readReceipt } from "./receipts.ts";

type ScanEnv = Env & { VAPID_PRIVATE_KEY?: string };

/** What is kept of a ticket: the scan, and what the alarm needs to read it. */
type Job = ReceiptScan & {
	/** The app's address as the phone reached it: the link in the notification. */
	origin: string;
	/** Read with the stand-in: decided at the request, which an alarm does not have. */
	sample: boolean;
	attempts: number;
};

/**
 * A reading that stops halfway (the alarm cut short) is tried once more, then given up: each
 * try spends the day's free allocation.
 */
const MAX_ATTEMPTS = 2;

const jobKey = (id: string) => `job:${id}`;
const photoKey = (id: string) => `photo:${id}`;

export class ReceiptScans extends DurableObject<ScanEnv> {
	/** Keeps the ticket and wakes the reader. False when there is no room left. */
	async submit(
		scan: { id: string; chain: Chain; at: string; origin: string; sample: boolean },
		photo: Uint8Array,
	): Promise<boolean> {
		if ((await this.jobs()).length >= MAX_SCANS) return false;
		const job: Job = { ...scan, status: "reading", reason: null, receipt: null, attempts: 0 };
		await this.ctx.storage.put({ [jobKey(scan.id)]: job, [photoKey(scan.id)]: photo });
		await this.ctx.storage.setAlarm(Date.now());
		return true;
	}

	async list(): Promise<ReceiptScan[]> {
		return (await this.jobs())
			.sort((a, b) => b.at.localeCompare(a.at))
			.map(({ origin: _origin, sample: _sample, attempts: _attempts, ...scan }) =>
				// A reading still being matched is not handed out yet.
				scan.status === "reading" ? { ...scan, receipt: null } : scan,
			);
	}

	/** Forgets a ticket, read or not. Twice is harmless. */
	async remove(id: string): Promise<void> {
		await this.ctx.storage.delete([jobKey(id), photoKey(id)]);
	}

	private async jobs(): Promise<Job[]> {
		return [...(await this.ctx.storage.list<Job>({ prefix: "job:" })).values()];
	}

	override async alarm(): Promise<void> {
		for (const job of await this.jobs()) {
			if (job.status === "reading") await this.read(job);
		}
	}

	/**
	 * Never throws: an alarm that fails runs again, and a reading must not be paid twice. The
	 * model's reading is kept before the catalogue is matched, so a try cut short there (the
	 * matching is the CPU-heavy part, some 10 to 20 ms) does not ask the model again, and the
	 * last try hands over the reading without packs rather than nothing.
	 */
	private async read(job: Job): Promise<void> {
		if (job.attempts >= MAX_ATTEMPTS) {
			await this.finish(
				job.receipt ? { ...job, status: "done" } : { ...job, status: "failed", reason: "failed" },
			);
			return;
		}
		let kept: Job = { ...job, attempts: job.attempts + 1 };
		// Counted before the work: a try that never comes back still counts.
		if (!(await this.keep(kept))) return;
		try {
			if (!kept.receipt) {
				const photo = await this.ctx.storage.get<Uint8Array>(photoKey(job.id));
				if (!photo) throw new ReadError("failed");
				kept = { ...kept, receipt: await readReceipt(this.env.AI, photo, job.sample, job.chain) };
				if (!(await this.keep(kept))) return;
			}
			const range = await products(this.env.DB, job.chain);
			const receipt = kept.receipt as NonNullable<Job["receipt"]>;
			await this.finish({ ...kept, status: "done", receipt: withPacks(receipt, job.chain, range) });
		} catch (error) {
			const reason = error instanceof ReadError ? error.reason : "failed";
			if (!(error instanceof ReadError)) {
				// The message only: no photo, no reading.
				console.error(
					JSON.stringify({ message: "scan failed", error: String(error).slice(0, 200) }),
				);
			}
			await this.finish({ ...kept, status: "failed", reason, receipt: null });
		}
	}

	/**
	 * Stores the job unless the cook discarded it meanwhile (the model's answer is awaited, so a
	 * DELETE can land mid-read): false when he did, and a discarded ticket never comes back.
	 */
	private async keep(job: Job): Promise<boolean> {
		if (!(await this.ctx.storage.get(jobKey(job.id)))) return false;
		await this.ctx.storage.put(jobKey(job.id), job);
		return true;
	}

	private async finish(job: Job): Promise<void> {
		if (!(await this.keep(job))) return;
		await this.ctx.storage.delete(photoKey(job.id));
		try {
			// Generic words: the notification passes through Apple's servers.
			await notify(this.env, job.origin, {
				title: job.status === "done" ? "Ticket leído" : "No se pudo leer el ticket",
				body:
					job.status === "done"
						? "Verifica los productos en la despensa."
						: "Ábrelo en la despensa.",
				tag: `scan-${job.id}`,
				path: "/despensa",
			});
		} catch {
			// The reading is kept: the pantry shows it with or without a notification.
		}
	}
}
