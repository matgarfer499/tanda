/** Writes schema/*.json from the Zod contract. Run with `pnpm schema`. */
import { mkdirSync, writeFileSync } from "node:fs";
import { jsonSchemas, serialise } from "../src/contract/json-schema.ts";

const dir = new URL("../schema/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [name, schema] of Object.entries(jsonSchemas())) {
	writeFileSync(new URL(name, dir), serialise(schema));
	console.log(`schema/${name}`);
}
