import { describe, expect, it } from "vitest";
import { encrypt, fromBase64Url, toBase64Url, vapid } from "./webpush.ts";

describe("encrypt", () => {
	it("produces the body of the example in RFC 8291, section 5 and appendix A", async () => {
		const body = await encrypt(
			new TextEncoder().encode("When I grow up, I want to be a watermelon"),
			"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
			"BTBZMqHH6r4Tts7J_aSIgg",
			{
				salt: fromBase64Url("DGv6ra1nlYgDCS1FRnbzlw"),
				publicKey:
					"BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
				// The RFC's example key, published in the RFC: not a secret.
				privateKey: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
			},
		);
		expect(toBase64Url(body)).toBe(
			"DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml" +
				"mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT" +
				"pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
		);
	});
});

describe("vapid", () => {
	it("signs a token for one push service that its public key verifies", async () => {
		const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
			"sign",
			"verify",
		]);
		const publicKey = toBase64Url(await crypto.subtle.exportKey("raw", pair.publicKey));
		const d = (await crypto.subtle.exportKey("jwk", pair.privateKey)).d ?? "";
		const header = await vapid("https://web.push.apple.com", "https://tanda.example", publicKey, d);
		const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(header) ?? [];
		expect(key).toBe(publicKey);
		const [head = "", claims = "", signature = ""] = (token ?? "").split(".");
		const read = (part: string) => JSON.parse(new TextDecoder().decode(fromBase64Url(part)));
		expect(read(head)).toEqual({ typ: "JWT", alg: "ES256" });
		expect(read(claims)).toMatchObject({
			aud: "https://web.push.apple.com",
			sub: "https://tanda.example",
		});
		// A push service refuses a token that lasts more than a day.
		expect(read(claims).exp - Date.now() / 1000).toBeLessThan(24 * 3600);
		expect(
			await crypto.subtle.verify(
				{ name: "ECDSA", hash: "SHA-256" },
				pair.publicKey,
				fromBase64Url(signature),
				new TextEncoder().encode(`${head}.${claims}`),
			),
		).toBe(true);
	});
});
