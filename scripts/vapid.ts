/**
 * Makes a VAPID key pair for timer notifications (worker/push.ts) and appends it to the file
 * named, as two dotenv lines: `node scripts/vapid.ts .dev.vars`. Only the public half is
 * printed: the private key goes to the file and nowhere else.
 */
import { appendFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
	console.error("Usage: node scripts/vapid.ts <file>   (.dev.vars for local development)");
	process.exit(1);
}
const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
	"sign",
]);
const point = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey));
const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
const publicKey = point.toString("base64url");
appendFileSync(file, `VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${d}\n`, { mode: 0o600 });
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
