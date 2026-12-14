# Incidents

Bugs that reached main: what broke, and which layer should have caught it.

## 2026-12-12: blur band at the top of the installed app

- **What broke:** opened from the home-screen icon, every screen had a hazy band under the status
  bar. PR #18 removed a toast region it blamed, but the band stayed.
- **Cause:** iOS 26+ blurs the top of a home-screen app drawn under a `black-translucent` status
  bar (`index.html`). Nothing in the app's CSS drew it.
- **Which layer should have caught it:** none of the automated ones can: Playwright's WebKit has no
  home-screen mode and no status bar. The on-phone check in `docs/progress.md` caught it. Now
  `e2e/screens.spec.ts` fails if the status bar style goes back to `black-translucent`.
