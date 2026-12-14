# Tanda

Phone-first PWA for one cook's week of meals: Today, Week, Shopping, Recipe and Cook mode. A
publisher (the `coach` CLI, another repo) writes the week to the API; the phone reads it and writes
back shopping ticks, "cooked" marks, ratings and photos. UI text is Spanish; code, commits and
docs are English. `docs/progress.md` holds the build state: read it first.

## Invariants

- **Amounts are numbers.** Every quantity is `{ value, unit }`. Step text never states an amount:
  a step lists what it `uses` and the app prints `amount × fraction × servings / yields`.
- **Nutrition is published.** The app shows the publisher's numbers and scales grams; it computes
  no kcal or macros.
- **Writes set state.** A write-back says "this line is ticked", so replaying it is harmless.
- **Fixtures are synthetic.** Real menus, targets and tastes live only in the deployed database.
  Extend `src/contract/fixtures/sample-week.ts` when a test needs data.
- **Ids are stable.** Meals, shopping lines, steps and timers keep their id across a republish;
  write-backs key on them.

## The contract

`src/contract/` (Zod) is the single source for the app, the Worker and the publisher. After
editing it, run `pnpm schema` and commit `schema/*.json`; a test fails while they differ. Keys
are snake_case. A rule JSON Schema cannot express goes in `referenceProblems` in `week.ts`, with
a test.

## Layout

- `src/routes/`: TanStack Router file routes, kept thin: params, search and which feature renders.
- `src/features/<name>/`: one folder per feature with its components, hooks and tests.
- `src/shared/`: what two or more features use. `@/` is `src/`.
- `worker/`: the API (`docs/api.md`), one Worker that also serves the built app. `migrations/`:
  D1. Its tests run in workerd through Wrangler's test harness (`worker/api.test.ts`).
- `src/contract/` imports with relative paths and `.ts` extensions, so Node runs it directly.
- Styles: `tailwind-variants` in object style (`tv({ base, variants })`), one `tv` per component,
  as in `src/shared/ui/screen.tsx`.

## Libraries move fast here

Most of the stack is newer than your training data. Read the installed version in `package.json`
and its current docs (Context7) before using an API.

- Routing: the skills TanStack ships in `node_modules/@tanstack/react-router/skills/` and
  `node_modules/@tanstack/router-plugin/skills/`.
- Workers, D1, Wrangler: `.claude/skills/workers-best-practices/` and `.claude/skills/wrangler/`.
- Why this stack: `docs/adr/`. Product and UI research: `docs/research/`.

## UI work

The design is "Cristal": solid, quiet surfaces, translucent glass only on the chrome that floats
(the tab bar, a screen's bottom dock), spring motion, drawn and animated icons. `design/` holds
the approved prototype: match its screens and flows, build them with Konsta UI, and go further on
motion and icons with the skills in the table, which the owner wants to be the app's signature.
`docs/progress.md` lists his decisions.

Load the skill before the work it covers; they are installed in `~/.claude/skills/`.

| Work                                     | Skill                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| Any new screen or component              | `apple-design` (HIG, Liquid Glass rules), `mobile-native` (iOS Safari and PWA fixes)          |
| An animation or transition               | `animate`; `choreograph` when several elements move or a view changes                         |
| Drag, swipe, sheets, the cook-mode pager | `gestures`, `apple-motion`                                                                    |
| Checking motion in a change              | `review-animations`, `interrupt-ui`, `animation-performance` if a frame drops                 |
| Type, wrapping, numbers                  | `better-typography`                                                                           |
| A finished screen, as a whole            | `better-interface`, `avoid-ai-design`, `taste-skill:design-taste-frontend` (app-screen rules) |

- **Components**: every control comes from [Konsta UI](https://konstaui.com) (`konsta/react`,
  iOS theme, set once in `src/routes/__root.tsx`): the owner's rule, decided 2026-12-11 after
  Liquid Glass UI (a WebGL canvas per control) proved slow and buggy on his iPhone. Read a
  component's source in `node_modules/konsta/react/components/` and its classes in
  `node_modules/konsta/shared/classes/` before using it: the docs lag the installed version.
  What the screens share is in `src/shared/ui/` (`button`, `field`, `switch`, `check`, `sheet`,
  `toast`, `stars`, `tab-bar`): use those before reaching for Konsta directly.
  - Konsta's `Checkbox` and `Toggle` hide their input from the keyboard and screen readers. The
    row is the control (`<button role="checkbox" aria-checked>`, `Switch`) and Konsta draws the
    mark (`CheckMark`). No other bare HTML control: no `details`, `datalist` or unstyled
    `button`; a select is Konsta's, through `Field type="select"`.
  - Konsta's `Navbar`, `Toolbar`, `Toast`, `Sheet` and `Popup` bring their own backdrop blur and
    CSS transitions: use `Sheet` and `toast` from `src/shared/ui/` instead, and add no navbar.
  - Its `dark:` styles follow a `.dark` class on `<html>`, which `src/app/main.tsx` keeps in
    step with the system. A target is at least 44 pt: Konsta's default button is 34, so pass
    `large` or a height.
- **Fluidity** is what the owner cares about most: it should feel like a well-made native app.
  - Every touch answers on pointer-down, within a frame: `:active` styles (`press`, Konsta's
    buttons), never a state set on release or after a delay.
  - Screen, tab and sheet transitions are springs that start from where the element is and can
    be interrupted or reversed mid-way without a jump. Sheets and the cook-mode pager follow the
    finger 1:1 (a motion value, no React state per move) and keep the release velocity.
  - Animate only `transform` and `opacity`. No animated height, width or margin: a section that
    opens snaps to its size and its content fades in. Motion's `layout` and `layoutId` are
    transforms and are fine.
  - No blur on anything that scrolls or moves, and one `backdrop-filter` layer on screen at
    most (`glass`); everything in the page is `card`. `e2e/screens.spec.ts` counts them.
  - Delight is small and means something (a shopping line ticked, a recipe finished, a timer
    ending), is quick, and never delays the next touch.
  - No layout shift when data or pictures arrive: reserve their space.
  - Content stays clear of the status bar with safe-area insets, never with a bar or blur at
    the top. The installed app uses the `default` status bar style (iOS paints the bar and the
    inset is 0 there): never `black-translucent`, under which iOS 26+ blurs the top itself.
- **Animated icons**: [lucide-animated](https://lucide-animated.com) (MIT, Lucide icons animated
  with Motion), one component per icon via `npx shadcn@latest add`. They animate on hover: on a
  phone trigger them from the component's ref on press or state change. Read a component before
  adding it. Icons with meaning of their own (vessels, flame, steam) stay drawn in-house as in
  `design/app.js`. Every utensil has its drawing in `shared/icons/vessel.tsx` (the prototype
  lacks the microwave and the Thermomix); a method is drawn by its appliance (`methodUtensil`).
- Every animation has a `prefers-reduced-motion` answer and the floating glass a
  `prefers-reduced-transparency` one.

## Checks

Run in this order; all must pass before a change is done.

```sh
pnpm check       # Biome: lint + format (pnpm fix applies safe fixes)
pnpm typecheck   # tsc --noEmit, strict
pnpm test        # Vitest
pnpm build       # Vite production build
pnpm e2e         # Playwright WebKit at 393×852, for any change a user can see
pnpm perf        # Chromium, 4x slower CPU: no main-thread task over 50 ms while the app is used
```

`pnpm e2e` needs WebKit's system libraries: `docs/dev-setup.md`. Look at the screenshots of a UI
change, do not only assert on them (`SHOTS=<folder> pnpm e2e e2e/screens.spec.ts` saves every
screen in light and dark). `pnpm perf` runs alone, on a laptop and not in CI; when it fails, fix
the long task in the app and leave the 50 ms limit where it is.

## Seeing a change

A change a user can see: use `.claude/skills/verify` before the PR.

## Sensitive paths

Stop and explain before merging a change to `migrations/` (applied to production on merge),
`worker/auth.ts` (the bearer token), `wrangler.jsonc` (bindings, vars) or `.github/`.

## Review

`REVIEW.md` lists what counts as a failure.
