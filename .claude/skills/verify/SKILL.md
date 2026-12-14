---
name: verify
description: Sees a tanda change working in the real app, beyond the unit tests - starts the Worker over a local D1 with a week published, opens the screens in WebKit at the iPhone viewport and looks at them. Use before opening a PR for any change a user can see or touch (a screen, a flow, motion, the API behind a screen), or when asked to run, try or screenshot the app.
---

# Verify a change in the running app

`pnpm e2e` proves the flows still pass; this skill is for looking at what changed. Logic with no
visible effect needs only the Checks in `CLAUDE.md`.

## 1. A browser that runs here

WebKit needs system libraries this machine lacks (`docs/dev-setup.md`). On Matías's machine the
wrapper already exists:

```sh
export PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1
export TANDA_WEBKIT=$HOME/.cache/tanda-webkit-libs/webkit-run.sh
```

Keep `E2E_WORKERS=2` or fewer on any e2e run here (one Worker per test worker): more runs the machine out of memory (exit 137).

## 2. See the touched screens

The quickest look, with the synthetic week published by the suite itself:

```sh
SHOTS=<scratch dir> E2E_WORKERS=2 E2E_PORT=<free port> pnpm e2e e2e/screens.spec.ts
```

`E2E_PORT` keeps it off another session's run on 4173. It saves every screen in light and dark at
393×852 in about a minute. Open the PNGs of the screens the change
touches and look at them: spacing, wrapping, glass, the empty and loading states. A run that
passed is not a look.

For a flow (a sheet, a swipe, cook mode, a timer), run the spec that covers it
(`e2e/<area>.spec.ts`) and, if none drives the new state, add the steps to it: the check then
stays in CI.

## 3. Driving it by hand

When a screenshot is not enough (motion, a gesture, timing), run the app and drive it:

```sh
echo 'API_TOKEN=dev-token' > .dev.vars          # skip if .dev.vars exists: never overwrite it
pnpm exec wrangler d1 migrations apply tanda --local
pnpm build && pnpm exec wrangler dev            # http://localhost:8787
```

Paste `dev-token` in Ajustes. Publish the sample week the way `e2e/fixtures.ts` does (a `PUT
/api/weeks/<week_id>` with `src/contract/fixtures/sample-week.ts`). Drive it with Playwright from a
scratch script at a 393×852 viewport and take screenshots mid-motion as well as at rest. Stop
`wrangler dev` when done.

## 4. Never against production

`E2E_BASE_URL` pointed at the deployed app writes to the real database and empties the pantry.
Only with Matías's explicit OK.

## 5. Report

Which screens and states you looked at, the screenshot paths, and what you could not check here:
wake lock, notifications, "Add to Home Screen" and iOS Safari itself are checked by hand on the
phone. Say so instead of implying they were covered.
