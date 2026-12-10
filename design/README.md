# Design prototype

One working prototype of Tanda in the direction the owner chose, "Cristal", built from the
synthetic sample week so it cannot show what the contract does not carry (the pantry is the one
exception, marked in `lib.ts`). It is a mock-up: plain DOM, no framework, nothing from here ships.

Cristal follows a reference the owner sent, [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs)
(MIT, React components drawn in WebGL2): translucent floating bars and cards over tonight's dish
out of focus, and controls that swell on press. Here it is a CSS stand-in for the look. Whether
the app can use the library itself is untested: it needs WebGL2 and a beta dependency.

What it does:

- Four tabs under the thumb: Hoy, Semana, Compra, Despensa.
- Recipe: photo and title on top, a servings selector, then four folding sections (the dish,
  nutrition per serving, ingredients, steps). Every amount follows the servings.
- Cook mode: one step per page, the vessel drawn and alive (fire by heat level, steam, an oven
  that glows, a fan that turns), timers that keep running across steps, a send-off at the end.
- Swapping a meal with the same meal of another day: a plain swap, no batch checks.
- Shopping: tick, hide what is ticked, and "Finalizar compra" moves it to the pantry.
- Pantry: what is at home, what tonight's dish still needs, add and remove by hand.

```sh
pnpm design         # writes test-results/design/index.html and copies the photos next to it
pnpm design:shots   # drives every flow in WebKit at 393×852 and saves a screenshot per state
SCHEME=dark ENGINE=chromium pnpm design:shots   # dark; Chromium (CHROME_PATH) draws the blur
```

- `lib.ts`: the view model, from the contract's sample week.
- `app.js`, `app.css`: the prototype's runtime and styles.
- `photos/`: open-licence stand-ins for the dishes; `credits.json` holds author, licence and
  source of each, and the recipe screen prints the credit.
- `shoot.ts` fails on a console error or sideways scroll.

Once the owner signs the design off, it becomes the app's design tokens. See `docs/progress.md`.
