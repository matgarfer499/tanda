# Development setup

Node 22 or later and pnpm (the version in `package.json`).

```sh
pnpm install
pnpm dev
```

## End-to-end tests

The suite runs in Playwright's WebKit at an iPhone viewport (393×852). Install the browser and
its system libraries once:

```sh
pnpm exec playwright install --with-deps webkit
```

`--with-deps` needs root. Without it, unpack the packages Playwright lists into a folder you own,
write a small script that sets `LD_LIBRARY_PATH` to that folder plus WebKit's own `lib` and
`sys/lib`, sets `GIO_MODULE_DIR` to the unpacked `gio/modules` (TLS, for an https URL), and runs
`minibrowser-wpe/bin/MiniBrowser`, then point the suite at it:

```sh
PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 TANDA_WEBKIT=/path/to/webkit-run.sh pnpm e2e
```

Playwright's WebKit is not iOS Safari. Wake lock, the installed-app storage, the Shortcuts link
and "Add to Home Screen" are checked by hand on the phone.

The suite runs against the real Worker over a local D1, which `pnpm e2e` builds and starts
(`playwright.config.ts`); nothing is mocked. Each test publishes the synthetic sample week,
moved ten years ahead so it can never be a real week, and clears what earlier tests wrote.
`E2E_PORT` moves the server off 4173.

`pnpm perf` is the fluidity check (`e2e/perf.spec.ts`): Chromium at the same viewport with the
CPU slowed four times, a trace recorded while it switches every tab, opens and closes a recipe,
swipes cook mode and scrolls Shopping. It fails on any main-thread task over 50 ms in those
moments and prints the frames dropped in each. It needs `pnpm exec playwright install
chromium-headless-shell`, runs alone (other work on the machine shows up as long tasks) and is
not part of CI, whose runner's timings mean nothing.

To run it against a deployed app: `E2E_BASE_URL=https://… E2E_TOKEN=… pnpm e2e`. It writes to
that database: the test week (2035-12-24) and its state, and **it empties the pantry**, which
is not tied to a week. Run it before real data goes in, or accept that.

## The API locally

```sh
echo 'API_TOKEN=dev-token' > .dev.vars
node scripts/vapid.ts .dev.vars             # adds a throwaway VAPID pair, for timer notifications
pnpm exec wrangler d1 migrations apply tanda --local
pnpm build && pnpm exec wrangler dev
```

Then open the app, paste `dev-token` in Ajustes, and publish a week with
`curl -X PUT -H 'authorization: Bearer dev-token' --data @week.json localhost:8787/api/weeks/<week_id>`.

## Deploy

One Worker named `tanda` serves the built app and the API (`wrangler.jsonc`), on the free plan.

Merging to `main` deploys: once CI passes, `.github/workflows/deploy.yml` applies the D1 migrations
and runs `wrangler deploy` from that commit. It needs two repository secrets, `CLOUDFLARE_API_TOKEN`
(an API token with Workers Scripts: Edit and D1: Edit) and `CLOUDFLARE_ACCOUNT_ID`. The commands
below are the same steps by hand, for the first setup or a rollback.

```sh
pnpm exec wrangler d1 migrations apply tanda --remote
pnpm build && pnpm exec wrangler deploy
pnpm exec wrangler secret put API_TOKEN     # a long random string; the phone and the coach use it
```

### The VAPID key pair, once

Timer notifications are signed with a key pair (`docs/api.md`). The public half is a var in
`wrangler.jsonc`, the private half a secret. The script writes the pair to the file it is given
and prints only the public half; `.dev.vars*` is gitignored. Without the pair the app works and
the switch in Ajustes cannot be turned on.

```sh
node scripts/vapid.ts .dev.vars.pair        # prints VAPID_PUBLIC_KEY=…: put the value in "vars" in wrangler.jsonc and commit
grep '^VAPID_PRIVATE_KEY=' .dev.vars.pair > .dev.vars.secret
pnpm exec wrangler secret bulk .dev.vars.secret
rm .dev.vars.pair .dev.vars.secret
pnpm exec wrangler d1 migrations apply tanda --remote   # 0002: the subscriptions
pnpm build && pnpm exec wrangler deploy                 # creates the PushTimers Durable Object
```

A new pair ends every subscription made with the old one: each phone switches the notices off
and on again. Web Push on the iPhone only exists in the app installed on the home screen, and
Playwright's WebKit has none: the permission question, one notification (not two) on a locked
phone a few seconds after the end, its sound, the tap on it and the icon badge are checked by
hand on the phone. `e2e/push.spec.ts` against a deployed app needs the pair in place, and adds
and removes one made-up subscription there.
