/**
 * Draws the dish pictures again from their recipes (`POST /api/images/:recipe/generate`).
 *
 *   TANDA_TOKEN=… node scripts/regenerate-pictures.ts <base-url> [recipe-id]
 *
 * With an id, that dish. Without, every generated picture: the ones stored with no preview, since
 * the publisher's own uploads always carry one. It spends Workers AI allocation and replaces the
 * pictures, so run it on purpose, one dish first.
 */
const [base, only] = process.argv.slice(2);
const token = process.env.TANDA_TOKEN;
if (!base || !token) {
	console.error("usage: TANDA_TOKEN=… node scripts/regenerate-pictures.ts <base-url> [recipe-id]");
	process.exit(2);
}
const call = (path: string, init?: RequestInit) =>
	fetch(new URL(path, base), { ...init, headers: { authorization: `Bearer ${token}` } });

let recipes: string[] = only ? [only] : [];
if (!only) {
	const { images } = (await (await call("/api/images")).json()) as {
		images: { recipe: string; preview?: string }[];
	};
	recipes = images.filter((image) => !image.preview).map((image) => image.recipe);
}
let failed = 0;
for (const recipe of recipes) {
	const answer = await call(`/api/images/${recipe}/generate`, { method: "POST", body: "{}" });
	if (!answer.ok) failed++;
	console.log(recipe, answer.status);
	if (answer.status === 429) break;
}
console.log(`${recipes.length - failed} of ${recipes.length} drawn`);
process.exit(failed ? 1 : 0);
