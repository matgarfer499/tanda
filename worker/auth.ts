/** Every API route needs `Authorization: Bearer <API_TOKEN>`. One cook, one token. */
export async function authorised(request: Request, token: string | undefined): Promise<boolean> {
	const sent = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
	// An unset secret must not turn into "any token passes".
	if (!sent || !token) return false;
	// Hashed first so the comparison takes the same time whatever the lengths are.
	const encoder = new TextEncoder();
	const [a, b] = await Promise.all([
		crypto.subtle.digest("SHA-256", encoder.encode(sent)),
		crypto.subtle.digest("SHA-256", encoder.encode(token)),
	]);
	return crypto.subtle.timingSafeEqual(a, b);
}
