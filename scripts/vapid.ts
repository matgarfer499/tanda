/**
 * Makes a VAPID key pair for timer notifications (worker/push.ts) and writes it as two dotenv
 * lines. The second line is a private key: send the output to a file, as docs/dev-setup.md says.
 */
if (process.stdout.isTTY) {
	console.error("This prints a private key. Send it to a file: node scripts/vapid.ts >> .dev.vars");
	process.exit(1);
}
const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
	"sign",
]);
const point = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey));
const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
console.log(`VAPID_PUBLIC_KEY=${point.toString("base64url")}\nVAPID_PRIVATE_KEY=${d}`);
