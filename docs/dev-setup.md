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
`sys/lib`, and runs `minibrowser-wpe/bin/MiniBrowser`, then point the suite at it:

```sh
PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 TANDA_WEBKIT=/path/to/webkit-run.sh pnpm e2e
```

Playwright's WebKit is not iOS Safari. Wake lock, the installed-app storage, the Shortcuts link
and "Add to Home Screen" are checked by hand on the phone.

To run the suite against a deployed app: `E2E_BASE_URL=https://… pnpm e2e`.
