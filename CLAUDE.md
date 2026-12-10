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

Most of the stack is a major version newer than your training data (Vite 8, TypeScript 7,
Vitest 5, Zod 4, Biome 2). Read the installed version in `package.json` and its current docs
(Context7) before using an API.

- Routing: the skills TanStack ships in `node_modules/@tanstack/react-router/skills/` and
  `node_modules/@tanstack/router-plugin/skills/`.
- Workers, D1, Wrangler: `.claude/skills/workers-best-practices/` and `.claude/skills/wrangler/`.
- Why this stack: `docs/adr/`. Product and UI research: `docs/research/`.

## UI work

The design is "Cristal": translucent glass over the dish's colours, spring motion, drawn and
animated icons. `design/` holds the approved prototype: match its screens and flows, build them
with the library below, and go further on motion and icons with the skills in the table, which
the owner wants to be the app's signature. `docs/progress.md` lists his decisions.

Load the skill before the work it covers; they are installed in `~/.claude/skills/`.

| Work                                     | Skill                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| Any new screen or component              | `apple-design` (HIG, Liquid Glass rules), `mobile-native` (iOS Safari and PWA fixes)          |
| An animation or transition               | `animate`; `choreograph` when several elements move or a view changes                         |
| Drag, swipe, sheets, the cook-mode pager | `gestures`, `apple-motion`                                                                    |
| Before a UI PR                           | `review-animations`, `interrupt-ui`, `animation-performance` if a frame drops                 |
| A screen that feels static               | `find-animation-opportunities`                                                                |
| Type, wrapping, numbers                  | `better-typography`                                                                           |
| A finished screen, as a whole            | `better-interface`, `avoid-ai-design`, `taste-skill:design-taste-frontend` (app-screen rules) |

- **Components**: every control comes from Liquid Glass UI, vendored in `src/shared/liquid-glass/`
  (its `README.md` says where it came from and how to update it): the owner's rule, decided
  2026-12-10. Import from `@/shared/liquid-glass`. No bare HTML controls: no native `select`,
  `datalist`, `details`, checkbox or unstyled `button`; the prototype uses some and the app must
  not. Do not edit the vendored files: customise through props and class names. Read a
  component's page (`https://liquidglass.onemorethink.dev/docs/<name>`) before using it. It
  draws in WebGL2 and keeps a plain CSS look without it; check that fallback and the frame rate
  on a real iPhone early in phase 4, and report to the owner if it does not hold instead of
  swapping the library out.
- **Animated icons**: [lucide-animated](https://lucide-animated.com) (MIT, Lucide icons animated
  with Motion), one component per icon via `npx shadcn@latest add`. They animate on hover: on a
  phone trigger them from the component's ref on press or state change. Read a component before
  adding it. Icons with meaning of their own (vessels, flame, steam) stay drawn in-house as in
  `design/app.js`. Every appliance in the contract gets its drawing in the app: the prototype
  lacks the microwave and the Thermomix.
- Every animation has a `prefers-reduced-motion` answer, every glass surface a
  `prefers-reduced-transparency` one, and blur stays on floating chrome and top-level cards.

## Checks

Run in this order; all must pass before a change is done.

```sh
pnpm check       # Biome: lint + format (pnpm fix applies safe fixes)
pnpm typecheck   # tsc --noEmit, strict
pnpm test        # Vitest
pnpm build       # Vite production build
pnpm e2e         # Playwright WebKit at 393×852, for any change a user can see
```

`pnpm e2e` needs WebKit's system libraries: `docs/dev-setup.md`. Look at the screenshots of a UI
change, do not only assert on them.

## Review

`REVIEW.md` lists what counts as a failure.
