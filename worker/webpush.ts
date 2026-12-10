/**
 * Web Push with WebCrypto, nothing else: the body encrypted for one subscriber (RFC 8291 over
 * the `aes128gcm` coding of RFC 8188) and the VAPID header that says who sends it (RFC 8292).
 * `webpush.test.ts` checks the body against the RFC's own example.
 */
const encoder = new TextEncoder();
const P256 = { name: "ECDH", namedCurve: "P-256" };

type Bytes = Uint8Array<ArrayBuffer>;

export const fromBase64Url = (text: string): Bytes =>
	Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const toBase64Url = (bytes: ArrayBuffer | Uint8Array): string =>
	btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer)))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");

function concat(...parts: Uint8Array[]): Bytes {
	const all = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
	let at = 0;
	for (const part of parts) {
		all.set(part, at);
		at += part.length;
	}
	return all;
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
	const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
	return new Uint8Array(
		await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8),
	);
}

/** A P-256 private key from the two base64url strings a VAPID pair is kept as. */
export const privateKey = (
	publicKey: string,
	d: string,
	algorithm: "ECDH" | "ECDSA",
): Promise<CryptoKey> => {
	const point = fromBase64Url(publicKey);
	const jwk = {
		kty: "EC",
		crv: "P-256",
		x: toBase64Url(point.slice(1, 33)),
		y: toBase64Url(point.slice(33)),
		d,
	};
	return crypto.subtle.importKey("jwk", jwk, { name: algorithm, namedCurve: "P-256" }, false, [
		algorithm === "ECDH" ? "deriveBits" : "sign",
	]);
};

/**
 * The message as only this subscriber can read it: `p256dh` and `auth` are the keys its browser
 * gave. `fixed` replaces what is random, for the RFC's example only.
 */
export async function encrypt(
	message: Uint8Array,
	p256dh: string,
	auth: string,
	fixed?: { salt: Bytes; publicKey: string; privateKey: string },
): Promise<Bytes> {
	const theirs = fromBase64Url(p256dh);
	let mine: Bytes;
	let secretKey: CryptoKey;
	if (fixed) {
		mine = fromBase64Url(fixed.publicKey);
		secretKey = await privateKey(fixed.publicKey, fixed.privateKey, "ECDH");
	} else {
		// A new key pair for every message: nothing links two messages to one sender key.
		const pair = (await crypto.subtle.generateKey(P256, true, ["deriveBits"])) as CryptoKeyPair;
		mine = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
		secretKey = pair.privateKey;
	}
	// Not written in place: the Workers types name this field `$public`, the runtime `public`.
	const withTheirs = {
		name: "ECDH",
		public: await crypto.subtle.importKey("raw", theirs, P256, false, []),
	};
	const shared = new Uint8Array(await crypto.subtle.deriveBits(withTheirs, secretKey, 256));
	const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
	const ikm = await hkdf(
		fromBase64Url(auth),
		shared,
		concat(encoder.encode("WebPush: info\0"), theirs, mine),
		32,
	);
	const key = await crypto.subtle.importKey(
		"raw",
		await hkdf(salt, ikm, encoder.encode("Content-Encoding: aes128gcm\0"), 16),
		"AES-GCM",
		false,
		["encrypt"],
	);
	const iv = await hkdf(salt, ikm, encoder.encode("Content-Encoding: nonce\0"), 12);
	// One record: the message, then 0x02, the mark of the last record.
	const sealed = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv },
		key,
		concat(message, new Uint8Array([2])),
	);
	// Header: salt, record size (4096, big-endian), the length of our public key, the key.
	return concat(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, new Uint8Array(sealed));
}

/**
 * The `Authorization` header a push service asks for: a token signed with the VAPID key, good
 * for twelve hours and for that service only. `subject` is where the service can reach the
 * sender: the app's own address, never a person's.
 */
export async function vapid(
	audience: string,
	subject: string,
	publicKey: string,
	d: string,
): Promise<string> {
	const part = (value: object) => toBase64Url(encoder.encode(JSON.stringify(value)));
	const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
	const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: audience, exp, sub: subject })}`;
	const signature = await crypto.subtle.sign(
		{ name: "ECDSA", hash: "SHA-256" },
		await privateKey(publicKey, d, "ECDSA"),
		encoder.encode(unsigned),
	);
	return `vapid t=${unsigned}.${toBase64Url(signature)}, k=${publicKey}`;
}
