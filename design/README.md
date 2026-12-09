# Design directions

Round 2: one working prototype of Tanda with four visual directions, built from the synthetic
sample week so it cannot show what the contract does not carry. It is a mock-up: plain DOM, no
framework, nothing from here ships.

| Direction | Idea                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------- |
| Plato     | The dish photo leads, full width; basil green; soft rounded cards.                             |
| Fogón     | Round plate photos and egg-yolk yellow; in cook mode the timers come first and large.          |
| Lista     | Compact rows with square thumbnails and cobalt blue; the most on one screen.                   |
| Cristal   | Translucent floating bars and cards over tonight's dish out of focus; controls swell on press. |

Cristal follows a reference the owner sent, [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs)
(MIT, React components drawn in WebGL2). Here it is a CSS stand-in for the look. Whether the app
can use the library itself is untested: it needs WebGL2 and a beta dependency.

All four share the behaviour: a bottom tab bar, a recipe that slides in, cook mode with one step
per page (swipe or the button under the thumb), a flame that fills with the heat level, timers
that keep running across steps, ingredients and shopping lines that tick, and swapping a meal with
the same meal of another day.

```sh
pnpm design         # writes test-results/design/index.html and copies the photos next to it
pnpm design:shots   # drives every direction in WebKit at 393×852 and saves a screenshot per state
SCHEME=dark pnpm design:shots
```

- `lib.ts`: the view model, from the contract's sample week.
- `app.js`, `app.css`: the prototype's runtime and styles; a direction is a block of tokens under
  `:root[data-dir="N"]`.
- `photos/`: open-licence stand-ins for the dishes; `credits.json` holds author, licence and
  source of each, and the recipe screen prints the credit.
- `shoot.ts` fails on a console error or sideways scroll.

The owner picks one direction; the others are then deleted and the chosen one becomes the app's
design tokens. See `docs/progress.md`.
