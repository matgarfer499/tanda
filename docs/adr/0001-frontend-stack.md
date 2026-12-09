# ADR 0001: Frontend stack

Date: 2026-12-09. Status: accepted.

## Context

Tanda is a single-user PWA installed on an iPhone. It reads one published week from an API, and
writes back shopping ticks, "cooked" marks, ratings and photos. What the stack has to carry:

1. One Cloudflare Worker serves the static app and the API on the same origin (free plan).
2. No server rendering: every screen sits behind a pasted token, there is nothing to index, and
   the app must start from the service-worker cache with no network.
3. The last phase is full offline use: cached reads for two weeks and a write queue that survives
   a closed app and replays when the network returns.
4. Styling with `tailwind-variants` (object style), strict TypeScript, tests in the Workers runtime.
5. The data contract is defined once and also emitted as JSON Schema for the Python publisher.

## Candidates

Versions are the latest on npm on the date above.

### A. React 19 + Vite 8 + TanStack Router + TanStack Query

- Offline writes are a library feature, not app code: TanStack Query pauses mutations while
  offline, persists them with the query cache (`persistQueryClient` over IndexedDB) and resumes
  them on reconnect, with per-mutation defaults so a queue restored after a restart still knows
  its function. Requirement 3 becomes configuration plus conflict rules.
- TanStack Router gives typed routes and typed search params (cook-mode step, servings and method
  live in the URL, so a reload in the kitchen lands on the same step).
- `@cloudflare/vite-plugin` runs the Worker inside `vite dev` in the real runtime, with the SPA
  served as static assets from the same config. First-party template for exactly this shape.
- Cost: the largest baseline of the two (about 103 kB gzip for the empty app with router and
  query), cached by the service worker after the first visit.

### B. Svelte 5 + SvelteKit 3 (static adapter, SPA mode)

- Smaller bundle and less ceremony per component; runes make timers and step state very direct.
  `tailwind-variants` works the same.
- SvelteKit's strengths (server load functions, form actions, SSR) are the parts this app turns
  off. In SPA mode it is mainly a router and a build.
- The offline queue is available here too: TanStack Query has a Svelte adapter and a
  `@tanstack/svelte-query-persist-client` package. React is where that feature is documented,
  exercised and tested first, but this is a difference of maturity, not of capability.
- Routing is by file and `load` function; search params are untyped strings, so the cook-mode
  state in the URL would be parsed and validated by hand.
- The Cloudflare adapter targets SSR on Workers; the static-assets-plus-API layout needs two
  builds wired by hand.

## Decision

**A: React 19, Vite 8, TanStack Router (file-based) and TanStack Query**, with:

- **Zod 4** as the single contract source in `src/contract/`; `z.toJSONSchema()` emits
  `schema/*.json` (draft 2020-12) for the publisher. Chosen over TypeBox (JSON Schema first, but
  weaker inference and error messages for the app) and Valibot (JSON Schema through an extra
  package).
- **Hono** for the Worker API (phase 2), validated with the same Zod schemas.
- **Tailwind CSS 4** + `tailwind-variants`; **Biome 2** for lint and format; **lefthook** for hooks;
  **Vitest 5** for unit tests, the Cloudflare Vitest integration for API tests, **Playwright
  WebKit** at 393×852 for the UI.
- One package, no monorepo: `src/` (app, feature folders), `src/contract/` (shared with the
  Worker), `worker/` (API, phase 2).

Both candidates can do the job. A wins on three points that matter here: the offline mutation
queue is on its most used and best documented adapter; typed search params fit cook mode; and
the Worker-plus-static-assets layout is the first-party path instead of two builds wired by
hand. Bundle size, Svelte's real advantage, matters least in an app that is installed once and
then served from cache.

## Consequences

- Offline writes follow TanStack Query's model: mutations must be idempotent or carry their own
  id, because a resumed mutation may be sent twice.
- React's larger runtime is accepted. Routes are code-split, so cook mode does not pay for the
  week view.
- If the queue model proves too coarse for conflict handling, the fallback is a hand-written
  IndexedDB queue behind the same mutation functions.
