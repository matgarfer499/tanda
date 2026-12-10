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

To run it against a deployed app: `E2E_BASE_URL=https://… E2E_TOKEN=… pnpm e2e`. It writes to
that database: the test week (2035-12-24) and its state, and **it empties the pantry**, which
is not tied to a week. Run it before real data goes in, or accept that.

## The API locally

```sh
echo 'API_TOKEN=dev-token' > .dev.vars
pnpm exec wrangler d1 migrations apply tanda --local
pnpm build && pnpm exec wrangler dev
```

Then open the app, paste `dev-token` in Ajustes, and publish a week with
`curl -X PUT -H 'authorization: Bearer dev-token' --data @week.json localhost:8787/api/weeks/<week_id>`.

## Deploy

One Worker named `tanda` serves the built app and the API (`wrangler.jsonc`), on the free plan.

```sh
pnpm exec wrangler d1 migrations apply tanda --remote
pnpm build && pnpm exec wrangler deploy
pnpm exec wrangler secret put API_TOKEN     # a long random string; the phone and the coach use it
```
