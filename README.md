# Tanda

A phone-first web app for one cook's week: what to eat today, what to buy, and how to cook each
dish one step at a time, with the amounts and timers inside the step.

_Tanda_ is Spanish for a batch: most lunches here are cooked once and eaten several times.

> **Status: in progress.** The foundations are in place (stack, data contract, checks). Screens,
> API and deployment follow; [docs/progress.md](docs/progress.md) is the live build log.

## Why it exists

The weekly plan used to arrive as a PDF: dense, hard to read on a phone, with recipe steps of one
line each. Tanda replaces it with an installed web app for the three moments that matter:

- **Shopping:** one list grouped by shop and aisle, ticked off as you go.
- **Today:** what to eat, what comes from a batch already cooked, what to cook now.
- **Cooking:** one step per screen in large type, the screen kept awake, each step showing its
  own quantities, named timers, and a cue for when it is done.

## How it fits together

```mermaid
flowchart LR
    P["Publisher<br/>(Python CLI, separate repo)"] -- "PUT week<br/>validated with JSON Schema" --> A
    subgraph CF["Cloudflare, free plan"]
        A["Worker API"] --- D[("D1")]
        S["Static assets<br/>(the PWA)"]
    end
    S --> Ph["iPhone<br/>installed PWA"]
    A -- "week" --> Ph
    Ph -- "ticks · cooked · ratings · photos" --> A
    A -- "write-backs" --> P
```

The publisher plans the week and owns every nutrition number. The app only reads, scales gram
amounts by servings, and writes back what happened in the kitchen. The API, the database and
the deployment are the next phases; the contract between the three is already fixed.

## One contract, two languages

[`src/contract/`](src/contract) defines the published week once, in Zod. From it come the
TypeScript types the app and the Worker use, and the JSON Schema files in [`schema/`](schema) that
the Python publisher validates against. A test fails if the two drift.

Two rules shape it:

- **Amounts are data, not text.** A step never says "150 g of chicken". It lists the ingredients
  it uses and what share of each, and the app prints the amount for the servings chosen. Changing
  servings cannot leave a stale number in a sentence.
- **Writes set state.** "This line is ticked", not "toggle this line", so a write replayed by the
  offline queue does no harm.

Rules a schema language cannot express, such as the shares of a split ingredient adding up to
one, are checked by the same module and [tested](src/contract/contract.test.ts).

## Stack

|                   |                                                                              |
| ----------------- | ---------------------------------------------------------------------------- |
| App               | React 19, TanStack Router and Query, Tailwind CSS 4 with `tailwind-variants` |
| Build and tooling | Vite 8, TypeScript 7 (strict), Biome 2, lefthook                             |
| Contract          | Zod 4, emitted as JSON Schema draft 2020-12                                  |
| Tests             | Vitest 5; Playwright WebKit at an iPhone viewport (393×852)                  |
| Hosting (planned) | Cloudflare Workers with static assets and D1                                 |

Why React and not Svelte for an offline PWA is argued in
[ADR 0001](docs/adr/0001-frontend-stack.md). The product and UI research behind the design is in
[docs/research](docs/research) (in Spanish).

## Run it

```sh
pnpm install
pnpm dev
```

```sh
pnpm check       # lint and format
pnpm typecheck
pnpm test
pnpm build
pnpm e2e         # WebKit; see docs/dev-setup.md
```

## Repository map

```
src/contract/    the data contract and a synthetic sample week
src/routes/      file-based routes
src/features/    one folder per feature
src/shared/      shared UI and helpers
schema/          JSON Schema emitted from the contract
e2e/             Playwright suite
docs/            ADRs, research, build log
```

## Working with coding agents

This project is built largely by coding agents under review rules. [CLAUDE.md](CLAUDE.md) is their
guide, [REVIEW.md](REVIEW.md) says what counts as a failure, and changes to risky paths (auth,
migrations, deploy config, CI) wait for a human label before merging.

## Licence

[MIT](LICENSE). Skills under `.claude/skills/` copied from Cloudflare are Apache-2.0; see
[the notice](.claude/skills/NOTICE.md).
