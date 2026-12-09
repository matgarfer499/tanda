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

`REVIEW.md` lists what counts as a failure. A PR touching a path in `.github/risk-paths` waits
for the owner's `human-ok` label.
