# Build progress

Loop state for the Tanda build. One section per phase; an item is done only with a commit or PR
link and a check that showed it working.

## State (2026-12-10)

Phase 1 is closed by the owner: direction **Cristal**, prototype in `design/`. Phases 2 to 7 run
in one autonomous build from `~/dev/app-recetas/loop-prompt.md`.

| Phase                        | State       | Evidence                                                                                                                                                                                     |
| ---------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 · API and D1               | in review   | section below                                                                                                                                                                                |
| 3 · Coach side               | in review   | built and pushed on `feat/tanda-publish` (coach repo), 1607 tests pass; its review is running; it sits on the owner's unmerged `feat/supermarket-catalogue`, so its PR waits for that branch |
| 4 · Screens                  | in progress | foundation on `feat/screens`; four agents on the screens                                                                                                                                     |
| 5 · Kitchen features and PWA | in progress | service worker, manifest and icons are in; the rest comes with the screens                                                                                                                   |
| 6 · Deploy                   | blocked     | see Blockers: the account needs a workers.dev subdomain                                                                                                                                      |
| 7 · Offline                  | in progress | queue, kept reads and rules are in (`docs/offline.md`); the offline e2e test is missing                                                                                                      |

## Phase 2 · API and D1

| Item                                                                                                                  | Where                                                | Evidence                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Contract: `food_id` on ingredients and shopping lines, `utensil` per step, `MealSwap`, `PantryItem`, one `WriteBatch` | `src/contract/`                                      | `pnpm test`: contract tests and schema drift test pass                                                         |
| Worker API with the bearer check, D1 migration, write-backs kept apart from the week                                  | `worker/`, `migrations/0001_init.sql`, `docs/api.md` | `worker/api.test.ts`: 24 tests in workerd                                                                      |
| Latest write per key wins, replays harmless (the base of phase 7)                                                     | `worker/index.ts` `write`                            | test "keeps the latest write, whatever order they arrive in"                                                   |
| Photos in D1 as JPEG up to 500 KB                                                                                     | `worker/index.ts` `photos`                           | `wrangler r2 bucket list`: "Please enable R2 through the Cloudflare Dashboard" (needs a payment method), so D1 |

Decisions:

- **One generic `state` table** (kind, scope, key, at, body) for every write-back: one upsert,
  one conflict rule, and a new kind of write needs no migration.
- **A swap is two placements** (`meal` shows what was published for `shows`), not "swap A and B":
  the second form undoes itself when replayed.
- **The pantry holds absolute amounts** per food and unit; 0 means it ran out.
- **The utensil is one enum** naming the drawing: pot, pan, oven, air-fryer, microwave,
  thermomix, bowl.
- **Tests in workerd without `@cloudflare/vitest-pool-workers`** (it wants Vitest 4): Wrangler's
  `createTestHarness` runs the real `wrangler.jsonc` and applies the migrations.
- **Photos are fetched with the header**, never `<img src>`: the token must not be in a URL.
- The prototype in `design/` still guesses the vessel from the text; it is the visual reference
  only and was not updated.

## Phase 4 · Screens

Liquid Glass UI in WebKit and without WebGL2 (a page with every component used, driven with
Playwright at 393×852 on 2026-12-10; the page was not kept):

| Browser                           | WebGL2 | Result                                                                                                                                                                               |
| --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| WebKit (Playwright 2388)          | yes    | Tabs, card, buttons, button group, badge, input, select, accordion, dialog, toast, action button, slide to confirm, checkbox and switch all draw and answer taps. No console errors. |
| Chromium                          | yes    | The same.                                                                                                                                                                            |
| Chromium with `--disable-3d-apis` | no     | Everything keeps a plain CSS look and works, **except `Checkbox` and `Switch`, which are invisible**: they draw only on the canvas. Their labels stay and still toggle.              |

- The glass canvases draw a little past their box, which made the page scroll sideways in
  WebKit: `body { overflow-x: clip }` in `src/app/styles.css`.
- `GlassTabs` items are `role="radio"` in a `radiogroup`, not tabs.
- Frame rate here means nothing (software GL: 16 fps in WebKit, 28 in Chromium, 61 without the
  canvas): it has to be looked at on the iPhone.
- For the owner: on a phone without WebGL2 the checkbox and the switch do not draw. Every iPhone
  since iOS 15 has WebGL2, so the app keeps the library; the screens show the state of a row
  in the row itself too (dimmed, struck through), so nothing depends on the canvas alone.

## Phase 1 · Design (closed)

His decisions:

- Direction: Cristal, after Liquid Glass UI (his reference). The prototype is a CSS stand-in.
- A meal swap is a plain swap between two days: no batch checks, no warnings.
- "Tupper" and "De tanda" are the same thing: one label, "De tanda".
- Cook mode follows the system light/dark setting.
- The app uses Liquid Glass UI components, no bare HTML controls; animation and icons follow the
  skills named in `CLAUDE.md` › UI work (2026-12-10).
- Microwave and Thermomix drawings: not needed in the prototype, required in the app (phase 4).
- Liquid Glass UI is vendored in `src/shared/liquid-glass/` (2026-12-10).

Owner's feedback on round 1 (his words, translated):

1. No food photos on the recipes.
2. No way to reorder meals: "today I cooked Thursday's dinner because I felt like it more".
3. Cook mode is poor: it needs icons and clearer signals, such as a flame that is fuller or lower
   for the heat level.
4. Direction B is discarded outright.
5. Thumb use is not considered at all: where things sit, reach. It does not follow a standard for
   mobile app design.
6. A is very bland. B is saturated, with too many mixed things that cannot be understood even
   when focusing on them. C is "for someone with 7 dioptres of myopia in each eye".
7. No animation, icons or fluid steps through a recipe. All three are dizzying to follow.

Also decided by him: cook mode **follows the system** light/dark setting. Branch protection and
auto-merge stay off.

What round 2 must show (my reading of the above):

- Recipe photos in Today, Week and the recipe itself, with a no-photo fallback. Only images the
  repo may publish (generated or openly licensed, credited).
- Moving or swapping a meal to another day, as a real interaction. This is a new feature: it
  needs a write-back in the contract (phase 2) and the publisher must accept it (phase 3).
- Cook mode with drawn icons that carry information (heat level, appliance, timer state) and a
  clear order: what to do, with what, until when.
- Controls in the thumb zone: primary actions in the bottom third, nothing required at the top
  corners, standard iOS patterns (tab bar, sheets, swipe between steps).
- A type scale between A and C; fewer devices per screen than B.
- Prototypes that move: tappable steps with transitions, timers that run, ticks that animate.

- Prototype (same link since round 1): <https://claude.ai/artifact/62wjXv7DDqDFs13rHeJKJX> (private to the owner).
- Source: `design/` (`pnpm design`, `pnpm design:shots`).

## Blockers

- **The Cloudflare account has no workers.dev subdomain** (2026-12-10). `wrangler deploy` uploads
  nothing until one is registered: "You need to register a workers.dev subdomain before
  publishing to workers.dev". Wrangler tried the name `tanda` by itself and it is taken; choosing
  another name is the owner's: at
  `https://dash.cloudflare.com/?to=/:account/workers/onboarding`, or by running
  `pnpm exec wrangler deploy` in his own terminal and answering its question. Phase 6 waits for
  this. Done already: the D1 database `tanda` exists and has migration `0001_init.sql` applied.
- **No sudo here**, so `playwright install --with-deps webkit` cannot run. Worked around without
  touching the system: the libraries are unpacked under `~/.cache/tanda-webkit-libs/` and the
  suite runs with
  `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 TANDA_WEBKIT=~/.cache/tanda-webkit-libs/webkit-run.sh pnpm e2e`.
  The clean fix is `sudo pnpm exec playwright install-deps webkit`. This WebKit has no Apple
  system fonts: prototypes and the app must ship their own font files to be judged from
  screenshots.

## Needs the owner's check on the iPhone

- The prototypes with the real system font: every screenshot here used Inter as a stand-in,
  because this machine's WebKit has no Apple fonts.

## Phase 1 · Design directions (round 1 rejected, round 2 next)

| Item                                                                                             | State       | Evidence                                                                              |
| ------------------------------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------- |
| Seven-day synthetic week (batches, office days, an eat-out meal, a split ingredient, two timers) | done        | `src/contract/fixtures/sample-week.ts`; `pnpm test` 30 passed                         |
| Amount scaling and formatting, tested                                                            | done        | `src/shared/amounts.ts`, `amounts.test.ts`                                            |
| Three directions × four screens, generated from the fixture                                      | done        | `design/a.ts`, `b.ts`, `c.ts`; `pnpm design` wrote 12 screens                         |
| WebKit screenshots at 393×852, looked at                                                         | done        | `pnpm design:shots`: every cook, today and C screen is 852 high; no sideways overflow |
| One private artifact page                                                                        | done        | URL above, version `1796845345-f4e6`                                                  |
| Owner's choice                                                                                   | waiting     |                                                                                       |
| Design tokens from the chosen direction                                                          | not started |                                                                                       |

Decisions and why:

- **A plain page, not the Design canvas type.** The owner has to judge type size and tap targets on
  his iPhone at real size with the system font; a canvas shows scaled artboards.
- **Directions.** A "Nativa y callada", B "Libreta de tandas", C "Encimera de noche", as proposed
  in `docs/research/02b-apps-y-principios.md`. B's serif is Literata, on dish names only.
- **No photos** in any prototype: the design has to hold without them, and third-party recipe
  photos do not belong in a published page.
- **Step text states no amount**, also not "half the carrot": the uses list says "la mitad".

Skills and checks, one line each:

- `frontend-design`, `taste-skill` (app-screen rules): loaded and followed while building.
- taste-skill `inspect.mjs --app` on all 12 screens: fixed the missing `h1`s, 10 px tab labels,
  struck-through text at 3.3:1 and C's three-line headline. Left on purpose: A's 34 px large title
  (it is the iOS large title), disabled "Anterior"/"Atrás" contrast (disabled controls), desktop
  voids (the app is phone-only), cook-mode text scrolling under the sticky pager on short screens.
- avoid-ai-design `detect.mjs` on the 12 screens and the overview: 0 findings after adding
  `:focus-visible`.
- `apple-design`, `apple-motion`, `better-typography`, `better-interface` as one review over the
  screenshots (subagent). `better-interface` loaded but its six sub-skills are not installed
  (`better-accessibility`, `-layout`, `-writing`, `-colors`, `-ui`, `-motion`). Ten defects, all
  applied: an invalid `font` shorthand that dropped every button label's size and weight, A's
  see-through tab bar and 2.2:1 checkbox ring, "Salir" under 44 pt, B's small cook-mode text, C's
  colour-only active tab, B's tint-only batches (now a letter too), Spanish typography (no
  grouping in four-digit numbers, "del 5 al 11", en dash in ranges, no-break space before units),
  orphan last lines.
- Not done: Dynamic Type (sizes are px); motion (nothing moves yet; the review's motion notes per
  direction go into phase 4/5 for the chosen one). Mobbin was used through the saved research
  (`docs/research/02a-mobbin.md`), not searched again.

Checks on the phase's last commit:

```text
$ biome check        Checked 39 files in 7ms. No fixes applied.
$ tsc --noEmit       (no output)
$ vitest run         Test Files 2 passed (2) · Tests 30 passed (30)
$ vite build         ✓ built in 176ms
$ playwright test    1 passed (604ms)   # E2E_BASE_URL=http://localhost:4199: port 4173 was taken by another project
```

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
