/**
 * Draws the dish pictures again from their recipes (`POST /api/images/:recipe/generate`).
 *
 *   TANDA_TOKEN=… node scripts/regenerate-pictures.ts <base-url> [recipe-id] [--yes]
 *
 * With an id, that dish. Without, every picture stored with no preview, which is how a generated
 * one looks; an upload sent without its preview looks the same, so the list is only printed until
 * you add `--yes`. It spends Workers AI allocation and replaces the pictures: one dish first.
 */
const yes = process.argv.includes("--yes");
const [base, only] = process.argv.slice(2).filter((arg) => arg !== "--yes");
const token = process.env.TANDA_TOKEN;
if (!base || !token) {
	console.error(
		"usage: TANDA_TOKEN=… node scripts/regenerate-pictures.ts <base-url> [recipe-id] [--yes]",
	);
	process.exit(2);
}
const call = (path: string, init?: RequestInit) =>
	fetch(new URL(path, base), { ...init, headers: { authorization: `Bearer ${token}` } });

let recipes: string[] = only ? [only] : [];
if (!only) {
	const listing = await call("/api/images");
	if (!listing.ok) {
		console.error(`GET /api/images answered ${listing.status}`);
		process.exit(1);
	}
	const { images } = (await listing.json()) as { images: { recipe: string; preview?: string }[] };
	recipes = images.filter((image) => !image.preview).map((image) => image.recipe);
}
if (!only && !yes) {
	console.log(`${recipes.join("\n")}\n${recipes.length} would be redrawn: add --yes to do it`);
	process.exit(0);
}
let drawn = 0;
for (const recipe of recipes) {
	const answer = await call(`/api/images/${recipe}/generate`, { method: "POST", body: "{}" });
	if (answer.ok) drawn++;
	console.log(recipe, answer.status);
	if (answer.status === 429) break;
}
console.log(`${drawn} of ${recipes.length} drawn`);
process.exit(drawn === recipes.length ? 0 : 1);
