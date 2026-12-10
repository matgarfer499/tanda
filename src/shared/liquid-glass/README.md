# Liquid Glass UI (vendored)

The app's controls, as the owner decided: [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs)
by Bilal Abdullah Gürşen, MIT (`LICENSE` here). React components drawn in WebGL2, on
`@ui-sdk/core` and `@ui-sdk/react` (Apache-2.0, pinned at 0.1.0-beta.13, the version the kit
names).

- Source: the registry entry `https://liquidglass.onemorethink.dev/r/liquid-glass.json`, fetched
  on 2026-12-10, every file written as it came. The library has no npm package.
- Do not edit these files; the kit says to customise through props and class names only. The one
  change is the first line of each file, `// @ts-nocheck`: the code does not pass this repo's
  `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`. Its exported types still apply
  to the code that uses it.
- Biome skips this folder (`biome.json`).
- To update: fetch the registry entry again, read the diff, replace the files, put the first
  line back.

Import from `@/shared/liquid-glass`. Before using a component read its page, for example
`https://liquidglass.onemorethink.dev/docs/button`.
