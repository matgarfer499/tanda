# Design directions

Three visual directions for Tanda, each as four static screens (Today, Cook mode, Shopping, Week)
generated from the synthetic sample week, so a prototype cannot show what the contract does not
carry.

| File   | Direction         | Idea                                                                                                       |
| ------ | ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `a.ts` | Nativa y callada  | iOS system lists and type; one colour, laurel green, for what is cooked today.                             |
| `b.ts` | Libreta de tandas | The week as a strip of tuppers tinted by batch; cool paper, ballpoint blue, serif on dish names only.      |
| `c.ts` | Encimera de noche | True black and poster-size type read from across the kitchen; egg-yolk yellow only for timers and cooking. |

```sh
pnpm design         # writes test-results/design/*.html (index.html holds every screen)
pnpm design:shots   # WebKit screenshots at 393×852 next to them
```

`lib.ts` is the shared view model; `build.ts` scopes each direction's CSS to its own frames so the
three share one page. The owner picks one direction; the other two are then deleted and the
chosen one becomes the app's design tokens. See `docs/progress.md`.
