# Build progress

Loop state for the Tanda build. One section per phase; an item is done only with a commit or PR
link and a check that showed it working.

## State (2026-12-11)

The UI moved from Liquid Glass UI to Konsta UI on 2026-12-11: see "Konsta UI" below.

Phase 1 is closed by the owner: direction **Cristal**, prototype in `design/`. Phases 2 to 7 run
in one autonomous build from `~/dev/app-recetas/loop-prompt.md`.

| Phase                        | State                             | Evidence                                                                                                                                                                                                             |
| ---------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 · API and D1               | done                              | [#14](https://github.com/matgarfer499/tanda/pull/14) merged with CI green                                                                                                                                            |
| 3 · Coach side               | done, merged                      | in the coach's `main` since `ea24ffb`; was branch `feat/tanda-publish`: 1613 tests pass, reviewed; published to and pulled from the deployed app with a synthetic week. Its PR is the owner's: see "Needs the owner" |
| 4 · Screens                  | done                              | [#15](https://github.com/matgarfer499/tanda/pull/15) merged with CI green                                                                                                                                            |
| 5 · Kitchen features and PWA | done                              | #15                                                                                                                                                                                                                  |
| 6 · Deploy                   | done, but his real week is not in | `https://tanda.matgarfer499.workers.dev`; the Playwright suite against it: 80 passed (2026-12-10). His saved week cannot be published as it is: see "Needs the owner"                                                |
| 7 · Offline                  | done                              | #15; `docs/offline.md`, `e2e/offline.spec.ts`                                                                                                                                                                        |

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

The screens were first built on Liquid Glass UI (a WebGL canvas per control). It was replaced by
Konsta UI on 2026-12-11: see "Konsta UI" below.

### What was built (PR #15)

| Screen                      | Where                                | Proof (`pnpm e2e`, WebKit 393×852, real Worker on a local D1)                                                                               |
| --------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Today, Week, the swap sheet | `src/features/today`, `week`, `swap` | `e2e/today.spec.ts` (8), `e2e/week.spec.ts` (6): hero and rows, swap written to the API and undone, next week                               |
| Shopping, Pantry            | `src/features/shopping`, `pantry`    | `e2e/shopping.spec.ts` (9), `e2e/pantry.spec.ts` (6): ticks, hide ticked, "Finalizar compra" into the pantry, plus and minus, add a product |
| Recipe                      | `src/features/recipe`                | `e2e/recipe.spec.ts` (19): servings scale every amount, methods, ratings, cooked, photo upload                                              |
| Cook mode                   | `src/features/cook`                  | `e2e/cook.spec.ts` (23): pager, vessel and heat, timers across steps and reloads, Shortcuts link, wake lock, send-off                       |
| Settings                    | `src/features/settings`              | `e2e/smoke.spec.ts` (3): token entry, a wrong token says so                                                                                 |

Each screen's screenshots (light and dark, WebKit and Chromium for the blur) were compared with
the prototype's in `design/`.

Review of the whole branch (`/code-review medium --fix`, 2026-12-10): 14 findings, 13 fixed.
Left as it is: Today and Week show only the first dish of a meal; the contract allows several,
the coach publishes one. Security review of the diff: no findings.

Known limits:

- The `review-animations` skill can only be started by the owner; the agents reviewed their
  motion by hand against the same rules. Run `/review-animations` on the app once.
- The e2e suite has one retry: this machine's clock (WSL2) steps back at times, and "the later
  write wins" reads it. On a full run here one or two tests pass on the retry.
- The sample week's pictures do not load in the test browser, so screenshots show the tinted
  initial instead of a photo.
- Steps the coach publishes without a title get ids `paso-N`: inserting a step moves the ids
  after it, and a timer running on the phone would lose its step. No write-back keys on them.

## Phase 5 · Kitchen features and PWA

| Item                                                                                                    | Where                                                                   | Proof                                                                   |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Timers kept as end times, running across steps, ringing on any screen                                   | `src/features/cook/timers.ts`, `timer-store.ts`, `timer-alarms.ts`      | unit tests; e2e "a timer is its end time…", "pause keeps what is left…" |
| "Temporizador del sistema" (`shortcuts://run-shortcut?name=Temporizador%20Tanda&input=text&text=<min>`) | `timers.ts` `systemTimerUrl`                                            | e2e "the system timer is a link…"                                       |
| Wake lock, asked again when the page comes back                                                         | `src/features/cook/wake-lock.ts`                                        | e2e "wake lock" (with a stand-in for the API)                           |
| Servings and method selectors, in the URL                                                               | `src/features/recipe`                                                   | e2e "servings scale every amount…", "a recipe with two methods…"        |
| Ratings, "cooked", own photo (resized to 1280 px JPEG)                                                  | `recipe/after-eating.tsx`, `cook/send-off.tsx`, `shared/data/photos.ts` | e2e in `recipe.spec.ts` and `cook.spec.ts`                              |
| Manifest, icons, service worker that keeps the app's files                                              | `public/`, `src/app/sw.js`, `vite.config.ts`                            | `e2e/offline.spec.ts` opens routes never loaded, with no connection     |

## Phase 6 · Deploy

- One Worker `tanda` on the free plan, D1 `tanda` (migration applied 2026-12-10), secret
  `API_TOKEN` set at the first deploy. The owner registered the account's subdomain:
  `https://tanda.matgarfer499.workers.dev`.
- The token is in `~/.config/tanda/secrets.env` on the owner's machine (mode 600), outside
  every repo.
- Photos are in D1: R2 asks for a payment method.

Checked on the deployed app (2026-12-10):

| Check                                                          | Result                                     |
| -------------------------------------------------------------- | ------------------------------------------ |
| `GET /api/weeks` without the token                             | 401                                        |
| `E2E_BASE_URL=… pnpm e2e`                                      | 80 passed (6.3m)                           |
| A 480 KB photo, the cap, from D1                               | stored in 0.41 s, served in 0.35 to 0.40 s |
| `coach mealplan publish` (synthetic week 2035-12-17)           | `"sent": true`                             |
| A rating written as the phone does, then `coach mealplan pull` | `applied: 1`; pulled again: `unchanged: 1` |
| The test weeks withdrawn afterwards                            | 204; the pantry has only rows at 0         |

Found by doing it: Cloudflare answers 403 to Python's default User-Agent before the Worker
runs, so the coach names itself (`coach-tanda/1`, commit `23c3038` there).

The sample week (2035-12-24) is left published on purpose: with no real week in, the app shows
it, and the owner is trying the app with it. Withdraw it with
`DELETE /api/weeks/2035-12-24` once a real week is published.

## Phase 7 · Offline

`docs/offline.md` has what is kept on the phone, how the queue behaves and the conflict rules.
`e2e/offline.spec.ts`: with no connection, this week and the next read, the recipe and cook
mode open, a tick waits in the queue, and it goes out by itself when the connection is back.
Photos are not queued: an upload needs a connection.

## Round 2 · what the owner asked for after trying it (2026-12-10)

Built by six agents in worktrees and joined in one PR. Checked on the joined branch:
`pnpm test` 235 passed (22 files), `pnpm e2e` 124 passed.

| Asked                                                                                      | Built                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The pantry's add form out of line                                                          | The three controls share one height and line                                                                                                                                                      |
| Delete a pantry product with a swipe                                                       | Swipe right: "Eliminar" uncovers, a full swipe deletes, the toast undoes; a focusable button for keyboard and VoiceOver                                                                           |
| Scan receipts to fill the pantry, as suggestions he corrects, corrections remembered       | `POST /api/receipts` reads the photo with Workers AI (`worker/receipts.ts`); a review screen, nothing written until he confirms; aliases per shop in `/api/receipt-aliases`                       |
| The coach uploads dish pictures                                                            | `/api/images` in D1 (R2 needs a payment method), a 24 px preview in the list, the Cache API and a prefetch of the week's pictures; `coach mealplan image` in the coach repo                       |
| No gradient behind Week, then behind every tab                                             | No dish backdrop on Today, Week, Shopping or Pantry; the recipe and cook mode keep it                                                                                                             |
| The folding sections show their text when they close; rows leave their box under the mouse | The kit's bounce off on the accordion; room for the rows' hover swell                                                                                                                             |
| Stars after eating                                                                         | `Rating.stars` 1 to 5 in the contract (the four words are gone), on the recipe and the send-off; the last rating of the dish shown; the coach maps 5, 4, 2, 1 to its tastes and keeps 3 as a note |
| No sub-headings in the ingredients                                                         | One list in the published order                                                                                                                                                                   |
| The tab bar sized like Apple Music's                                                       | 64 px bar, 27 px icons, 11 px labels                                                                                                                                                              |
| "Finalizar compra" only closes the purchase; its label replayed on every tick              | Writes `bought` ticks and nothing to the pantry; the words come in once, the count rolls                                                                                                          |
| Timer notifications with the phone locked                                                  | Web Push from a Durable Object alarm (`worker/push.ts`), a switch in settings                                                                                                                     |
| A number on the icon, protected storage                                                    | `setAppBadge` with the lines left to buy; `navigator.storage.persist()` at start                                                                                                                  |
| An icon of its own                                                                         | A pot whose steam is seven strokes, today's in orange                                                                                                                                             |

Not proved anywhere yet: the receipt reader on a real receipt (the tests use a stand-in, the
local server cannot reach the model), a push arriving on a locked iPhone, and the CPU time of
encrypting a push on the free plan.

## Round 3 · tickets, quantities, gallery, the pending count, dish pictures (2026-12-11)

What the owner reported after the Konsta build, the cause found, and what changed.

| Problem                             | Cause                                                                                                                                                                                                      | Change                                                                                                                                                                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scanning blocks the app and is slow | The reading was one long request owned by the Pantry screen: leaving it lost the result. The slow part is the vision model                                                                                 | Background job: the Durable Object `ReceiptScans` keeps the photo, reads it on an alarm, deletes the photo, sends a Web Push; Pantry shows "Leyendo…" and then "Verifica los productos", which opens nothing by itself             |
| No quantities                       | The model only gives a size the ticket prints; nothing knew a pack                                                                                                                                         | Mercadona/Lidl picker; the coach uploads each chain's range (name, pack size, no prices) to `PUT /api/catalogues/:chain`, kept in D1; the job fills each line from it (`worker/catalogue-match.ts`, a port of the coach's matcher) |
| Camera only                         | `capture="environment"` on the one file input                                                                                                                                                              | The upload sheet has "Hacer foto" and "Elegir de la galería" (a second input without `capture`)                                                                                                                                    |
| "32 pendientes"                     | The icon counts the week's lines not ticked: 32 lines. His shop went in through a scanned ticket, which writes the pantry and never ticked a line. The deployed data gives 28 today (4 finished on 11 Dec) | Confirming a ticket ticks the week's lines its foods cover; icon and "Quedan" share one rule. His existing lines were left as they are                                                                                             |
| No dish photos                      | Missing in the data: 0 rows in `images`, every `recipe.image` null. The coach never publishes one: `coach mealplan image` runs only by hand with a file                                                    | `POST /api/images/:recipe/generate` draws one with Workers AI; the coach calls it on publish for dishes without a picture (coach PR)                                                                                               |

Decisions:

- **The job is a Durable Object alarm**, already used by the timers and on the free plan; no
  Queue or paid feature. Its reading is kept before the matching, so a cut-short alarm never asks
  the model twice.
- **The matching runs in the Durable Object, not the Worker**: on his real cache it takes 9 to
  19 ms of CPU (measured on this laptop), over the Worker's 10 ms on the free plan.
- **The coach refreshes the catalogue**: Lidl's range is ~900 paced page reads and Open Food Facts
  needs a contact and rate limits, which a free Worker cannot do. "Weekly" rides on the weekly
  publish; the coach's own cache is refreshed with `coach supermarkets sync`.
- **Generated pictures** carry no credit line and no claim to be his dish; his own photo still wins.

Checks: `pnpm test` 252 passed; `pnpm e2e` 147 passed; `pnpm perf` passed on the second run
(the first had one 51 ms task in a cook-mode swipe, code this round does not touch).

Needs the phone: the push when a ticket is read, the photo library in the iOS picker, a real
ticket against the real catalogue once the coach has uploaded it.

## Konsta UI (2026-12-11)

The owner's decision after using the app on his iPhone: Liquid Glass UI (`src/shared/liquid-glass/`,
`@ui-sdk/core`, `@ui-sdk/react`) is gone and every control is [Konsta UI](https://konstaui.com)
5.6 (React, iOS theme). **Why:** the kit drew a WebGL canvas per control, so a screen of rows
meant dozens of canvases and several backdrop blurs; on the phone it was slow and buggy, and no
tuning of ours could change what the kit did per control. The look stays "Cristal", but only the
chrome that floats is glass (the tab bar, a screen's bottom dock: one `backdrop-filter` layer on
screen at most); everything in the page is a solid `card`. The rules are in `CLAUDE.md`, "UI work".

**Found before starting:** `feat/round2` was not in main. It was open as PR #17 with CI green, and
the Worker already served that build, so #17 was squash-merged first and this work starts from it.

**What changed**

- Every screen in `src/features/` and everything in `src/shared/ui/` is on Konsta. Screens, flows
  and texts are the same. `Sheet` (follows the finger by its header, keeps the release velocity)
  and `toast` (up to three, stacked) are ours on Motion, because Konsta's own bring a backdrop
  blur and CSS transitions that cannot be caught mid-way.
- **Week, a dish row that did not open.** Root cause: the link was an overlay the kit forced to its
  button height (43 px) on rows 98 to 123 px tall, so most of the row was not the link. Now the
  link is the row and the swap button sits beside it. `e2e/week.spec.ts` taps five spots on every
  row of the week.
- **The blur band at the top, standalone.** First blamed on the kit's top toast region (removed),
  but the band stayed on every screen, only from the home-screen icon (iOS 27.2.1, iPhone 13).
  Root cause: iOS 26+ draws its own blur over the top ~40 pt of a home-screen app that runs under
  a `black-translucent` status bar, and no CSS turns it off. The status bar style is now
  `default` (2026-12-12, the owner's choice): iOS paints a solid status bar in the page's colour
  and the app starts below it, so `env(safe-area-inset-top)` is 0 there. `e2e/screens.spec.ts`
  checks the tag, and still fails on any `backdrop-filter` in the top 47 px and on more than one
  such layer per screen. iOS reads the tag only when the icon is added: re-add it.
- **Pantry:** the card listing what tonight's dish lacks is removed with its code (`need.tsx`,
  `tonight.ts`, `missingFor`, `usePantry().has`) and tests. The API was not used by anything else
  on the phone and is unchanged (the Worker is out of scope).
- Controls the keyboard and a screen reader can reach: Konsta's `Checkbox` and `Toggle` hide their
  input, so the row is the control (`role="checkbox"`, `role="switch"`) and Konsta draws the mark.
- Tests the agents had to change, all on selectors and none on behaviour: the recipe sections
  (`[data-glass-accordion-*]` to `[data-fold]`), the letters of "Finalizar compra"
  (`glass-letter` to `finish-letter`), the pantry's "Deshacer" (now inside its toast) and the
  "Tienda" select (`option:checked`).

**Fluidity, measured** with `pnpm perf` (`e2e/perf.spec.ts`: Chromium at 393×852, CPU slowed four
times, a trace of each interaction). A long task is a main-thread task over 50 ms inside the
interaction; dropped frames are the 16.7 ms slots between two animation frames that got none. The
"after" window is 500 ms longer per interaction (it now includes the screen settling), so it can
only find more: the comparison is not in the new build's favour.

| Interaction              | Dropped before | Long tasks before (ms)   | Dropped after | Long tasks after (ms) |
| ------------------------ | -------------- | ------------------------ | ------------- | --------------------- |
| tab Semana               | 80             | 519, 95, 55, 52, 494, 55 | 2             | none                  |
| tab Compra               | 70             | 445, 86, 63, 148, 54, 84 | 0             | none                  |
| tab Despensa             | 50             | 56, 52, 465, 330         | 1             | none                  |
| tab Hoy                  | 48             | 78, 586, 158             | 1             | none                  |
| recipe open              | 42             | 470, 60, 787             | 1             | none                  |
| recipe close             | 35             | 624, 51, 565             | 0             | none                  |
| cook swipe forward       | 9              | 71                       | 2             | none                  |
| cook swipe forward again | 4              | 84                       | 1             | none                  |
| cook swipe back          | 2              | none                     | 1             | none                  |
| shopping scroll down     | 20             | none                     | 0             | none                  |
| shopping scroll up       | 19             | none                     | 0             | none                  |
| **Total**                | **379**        | **27 tasks**             | **9**         | **0 tasks**           |

Three long tasks were left after the migration itself (Week 76 ms, Shopping 52 ms, the first cook
swipe 61 ms), all React rendering a whole screen in one go. Fixed in the app, the limit untouched:
Week renders its days and Shopping its list one beat after the first frame, in slices
(`useDeferredValue`), and the pager starts its slide with the finger's speed before React renders
the step.

**Not checked by any test here** (the list for the phone is in "Needs the owner's check on the
iPhone"): the feel at 120 Hz, the top edge in standalone mode, the row tap on the device, iOS's
native picker for the selects, the swipe and the sheet under a real finger. The `review-animations`
skill named in `CLAUDE.md` is not installed on this machine, so that pass was done by hand with
`interrupt-ui` and `animation-performance`.

**Found on the way, not fixed:** `pnpm test` fails locally (32 Worker tests answer 401) while a
`.dev.vars` file exists, because its token overrides the test harness's. CI has no such file and
passes. The fix is in the Worker's test setup, which this change did not touch.

## Phase 1 · Design (closed)

His decisions:

- Direction: Cristal, after Liquid Glass UI (his reference). The prototype is a CSS stand-in.
- A meal swap is a plain swap between two days: no batch checks, no warnings.
- "Tupper" and "De tanda" are the same thing: one label, "De tanda".
- Cook mode follows the system light/dark setting.
- The app uses Liquid Glass UI components, no bare HTML controls; animation and icons follow the
  skills named in `CLAUDE.md` › UI work (2026-12-10). **Replaced on 2026-12-11**: the controls
  are Konsta UI's, glass stays only on floating chrome ("Konsta UI" below).
- Microwave and Thermomix drawings: not needed in the prototype, required in the app (phase 4).
- Liquid Glass UI is vendored in `src/shared/liquid-glass/` (2026-12-10). Deleted 2026-12-11.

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

- **No sudo here**, so `playwright install --with-deps webkit` cannot run. Worked around without
  touching the system: the libraries are unpacked under `~/.cache/tanda-webkit-libs/` and the
  suite runs with
  `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 TANDA_WEBKIT=~/.cache/tanda-webkit-libs/webkit-run.sh pnpm e2e`.
  The clean fix is `sudo pnpm exec playwright install-deps webkit`. This WebKit has no Apple
  system fonts: prototypes and the app must ship their own font files to be judged from
  screenshots.

## Needs the owner

- **The coach PR.** `feat/tanda-publish` is built on `feat/supermarket-catalogue`, his own
  branch, which is not in `main` (and was not on the remote: its 39 commits went up inside
  `feat/tanda-publish`). A PR to `main` would carry them, so none is open. Once that branch is
  merged, open the PR; it touches `coach/cli.py`, so that repo's gate will ask for `human-ok`.
- **His real week.** The latest saved menu has its steps as lines of text; the app needs the
  recipe formula (steps with a utensil, timers, amounts as numbers), and `coach mealplan publish`
  refuses it, dish by dish. Regenerate the week with `/menu` on `feat/tanda-publish`, then
  publish. Nothing of his data was published.
- **The Shortcut.** Create a shortcut named "Temporizador Tanda" that starts a timer for the
  minutes it receives as input.

## Needs the owner's check on the iPhone

Round 2:

- Remove the app from the home screen and add it again: iOS keeps the old icon otherwise.
- Settings, "Avisos de temporizador": the permission prompt, then a timer with the phone locked
  (one notification about 3 s after the end, with sound; none when the app is open and in sight);
  the number on the icon follows the lines left to buy.
- Scan one real receipt: the shop, the lines, the amounts; correct it and scan a second one from
  the same shop to see the corrections remembered.
- The swipe to delete in the pantry: its feel, and that it does not fight iOS's back gesture.
- The pink light on a recipe card under the mouse (desktop, his recording): not reproduced.

- Install to the home screen from `https://tanda.matgarfer499.workers.dev`, paste the token in
  Ajustes.
- How it feels at 120 Hz: taps answering on touch-down, the swap sheet and the cook-mode pager
  following the finger, scrolling Shopping, and battery over a cooking session.
- Opened from the home-screen icon: the top of every screen is sharp (no blur band) and clear
  of the status bar; in Week, a tap anywhere on a dish opens it.
- Wake lock keeps the screen on in cook mode; a timer that ends with the app in the background
  rings when it comes back (iOS may want a tap first).
- The "Sistema" button opens Shortcuts and starts the timer.
- VoiceOver: the swap sheet closes, ticks and ratings say their state, the tab bar reads as four
  choices.
- The swipe between steps and the drag of the swap sheet, by feel.
- The swap sheet while it is still rising: a scroll then can shut it (seen in the tests on a
  slow browser). Check a quick scroll of a long list of days does not.
- Text size set larger in iOS: nothing cut off.
- White text on the blue buttons in dark mode is about 3:1: fine for its size, check it reads.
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
