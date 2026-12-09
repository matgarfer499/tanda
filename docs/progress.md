# Build progress

Loop state for the Tanda build. One section per phase; an item is done only with a commit or PR
link and a check that showed it working.

## Current phase: 1 · Design directions (not started)

Next: three static HTML prototypes (Today, Cook mode step, Shopping, Week) with synthetic data,
WebKit screenshots at 393×852, one private artifact page, then the question to the owner. The
loop stops there until he answers.

## Open PRs waiting for `human-ok`

None. #2 was labelled by the owner and merged on 2026-12-09; main now has CI and the risk
gate. Branch protection and auto-merge are not applied (the owner has not asked for them).

## Blockers

- **Wrangler is not logged in** on this machine (`wrangler whoami`: "You are not
  authenticated"). Needed from phase 6 (deploy, secret, remote D1). Local Worker development and
  tests in phase 2 do not need it. Only the owner can run `wrangler login`.
- **No sudo here**, so `playwright install --with-deps webkit` cannot run. Worked around without
  touching the system: the libraries are unpacked under `~/.cache/tanda-webkit-libs/` and the
  suite runs with
  `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 TANDA_WEBKIT=~/.cache/tanda-webkit-libs/webkit-run.sh pnpm e2e`.
  The clean fix is `sudo pnpm exec playwright install-deps webkit`. This WebKit has no Apple
  system fonts: prototypes and the app must ship their own font files to be judged from
  screenshots.

## Notes for later phases

- The coach repo has no JSON Schema validator (`pyproject.toml` depends on `pyyaml` only). Phase 3
  must either add `jsonschema` to its dev group (a risk path there) or validate another way.
- `coach tastes rate` takes `DISH RATING [--source] [--note] [--date]`, with ratings
  `loved | liked | disliked | never_again`. The write-back uses the same scale and keys on the
  recipe id; the publisher maps the id back to the dish name.
- `@cloudflare/vitest-pool-workers` 0.23 wants Vitest 4; this repo is on Vitest 5. Check
  `@cloudflare/vitest-plugin` (1.11) and its peer range before writing the phase 2 tests.

## Needs the owner's check on the iPhone

Nothing yet.

## Phase 0 · Foundations (done)

| Item                                                                                                                                                   | Where                                                                                 | Evidence                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Public repo, MIT, Conventional Commits from the first commit                                                                                           | `8168a15`                                                                             | `gh repo create` output                                |
| Review guide                                                                                                                                           | [#1](https://github.com/matgarfer499/tanda/pull/1)                                    | merged                                                 |
| Review setup (`.github/`)                                                                                                                              | [#2](https://github.com/matgarfer499/tanda/pull/2)                                    | open, waits for `human-ok`                             |
| Stack ADR and scaffold: React 19, TanStack Router/Query, Tailwind 4 + `tailwind-variants`, TS 7 strict, Biome 2, lefthook, `@/` alias, feature folders | [#3](https://github.com/matgarfer499/tanda/pull/3), `docs/adr/0001-frontend-stack.md` | checks below                                           |
| Data contract in Zod with emitted JSON Schema, write-backs, synthetic sample week                                                                      | [#4](https://github.com/matgarfer499/tanda/pull/4)                                    | 13 tests, drift test                                   |
| Agent base: `CLAUDE.md`, `AGENTS.md`, Cloudflare skills (Apache-2.0, pinned), TanStack skills referenced from `node_modules`, WebKit e2e suite         | [#5](https://github.com/matgarfer499/tanda/pull/5)                                    | e2e below                                              |
| Research reports (audited for personal data, three small edits) and README                                                                             | [#6](https://github.com/matgarfer499/tanda/pull/6)                                    | merged                                                 |
| CI runs the checks                                                                                                                                     | in #2                                                                                 | run on the PR: `checks pass 53s` (includes WebKit e2e) |

Decisions taken in this phase:

- No Worker in the scaffold: `wrangler.jsonc`, auth and migrations arrive in phase 2 through
  gated PRs.
- No project-specific skill written. The conventions fit in `CLAUDE.md`; official skills cover
  Workers, Wrangler and the router. `better-interface` sub-skills are missing locally (noted in
  the research); not needed until phase 1.
- Method variants are whole methods (ingredients, steps, times, nutrition each), so a variant
  that changes amounts carries the publisher's own numbers.
- Contract keys are snake_case and amounts are `{ value, unit }`, never display strings.

Checks on main at the end of the phase (2026-12-09):

```
$ pnpm check && pnpm typecheck && pnpm test && pnpm build && pnpm e2e
Checked 30 files in 7ms. No fixes applied.
$ tsc --noEmit
 Test Files  1 passed (1)
      Tests  20 passed (20)
✓ built in 176ms
  ✓  1 [webkit] › e2e/smoke.spec.ts:3:1 › the app starts and fits the phone without sideways scroll (187ms)

  1 passed (2.5s)
```

Phase-end review:

- `/code-review medium --fix` over `src`, `scripts`, `e2e` and the Vite and Playwright configs
  (`.github/` was read by the owner in #2, not by this review): 13 findings, one round. The
  review ran from a session started outside the repo, so it did not load `REVIEW.md`. Six fixed by the
  review (repeated timer ids, a timer range running backwards, repeated day dates, a recipe twice
  in one meal, three shares of 0.33 rejected by float noise, an empty `E2E_BASE_URL`). The seven
  it left open were decided and applied: `week_id` must be the first day and days ascend;
  a dish not cooked today needs `cooked_on`; recipe images are https only; ids are capped at 64
  characters; timestamps accept an offset (Python writes `+00:00`); local e2e never reuses a
  running preview server. Tests went from 13 to 20. The fixture now also covers a meal eaten out
  and a dish that is assembled, not cooked (`appliance: "none"`).
- `code-simplifier`: four small edits in `week.ts` and `json-schema.ts`, no behaviour change.
- `/security-review`: not run. The phase has no auth, token, upload or request handling; the
  contract's input limits were covered by the code review (id length cap).
