# Review guide

What matters when reviewing this repo. Reviewers read this before reporting.

## What counts as a failure here

- A quantity shown to the cook that differs from the published week: wrong scaling by servings,
  a step amount that does not match its ingredient, or any nutrition number computed in the app
  (nutrition only ever comes from the publisher).
- A write-back that is lost or applied to the wrong thing: a shopping tick, "cooked" mark, rating
  or photo that does not survive a reload or a republished week.
- An API route that answers without the bearer token, or the token reaching a log, a URL or the
  repo.
- Personal data (real menus, targets, tastes) in code, fixtures, docs or issues. Fixtures are
  synthetic.
- A cook-mode screen that breaks at 393×852: text too small to read at arm's length, a target
  under 44 pt, a timer that drifts after the screen sleeps.
- The contract in `src/contract/` and the emitted JSON Schema drifting apart.

## How to report

- Report correctness, security and behaviour regressions; style, naming and formatting belong to the linters.
- Cite `file:line` from code you opened for every finding.
- Mark findings that predate this change as **pre-existing**.
- Open with a summary: the number of findings, or the line "No issues found."

## Ignore

- `pnpm-lock.yaml`, `src/routeTree.gen.ts`, `schema/*.json` (emitted from `src/contract/`),
  `worker-configuration.d.ts`, `.claude/skills/workers-best-practices/` and `.claude/skills/wrangler/` (vendored, see `.claude/skills/NOTICE.md`), `docs/research/`.

## Risky paths

Listed in `.github/risk-paths`. A PR touching them merges only with Matías's `human-ok` label.
