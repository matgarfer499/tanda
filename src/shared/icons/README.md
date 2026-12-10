# Icons

Import from `@/shared/icons`: `Icon` (animated UI icons), `Vessel` (the drawn kitchen vessels).

## `lucide/`: from lucide-animated

Components fetched from [lucide-animated](https://lucide-animated.com) (MIT, Lucide icons animated
with [Motion](https://motion.dev)). Lucide itself is ISC. Licence notice:

> MIT License. Copyright (c) lucide-animated contributors. Permission is hereby granted, free of
> charge, to any person obtaining a copy of this software and associated documentation files, to
> deal in the software without restriction, subject to the copyright notice and this permission
> notice being included in all copies or substantial portions of the software. The software is
> provided "as is", without warranty of any kind.

Local changes to the fetched files: the `@/lib/utils` import is `./cn.ts` (a three-line stand-in for
shadcn's `cn`), a `biome-ignore-all lint` line is added at the top, and Biome formatted them.

To add or update one:

```sh
curl -s https://lucide-animated.com/r/<icon>.json | node -e 'const j=JSON.parse(require("fs").readFileSync(0));process.stdout.write(j.files[0].content)' > src/shared/icons/lucide/<icon>.tsx
sed -i 's#"@/lib/utils"#"./cn.ts"#' src/shared/icons/lucide/<icon>.tsx
sed -i '1i // biome-ignore-all lint: vendored from lucide-animated, see ../README.md' src/shared/icons/lucide/<icon>.tsx
pnpm fix
```

Read the component first, then register it in `icon.tsx`. The registry lists every icon at
`https://lucide-animated.com/r/registry.json`.

## `Icon`

Each component exposes `startAnimation` / `stopAnimation`. Once a ref is attached the components
ignore hover, so nothing sticks on a phone. `Icon` calls `startAnimation` each time `play` changes
(not on mount, not under `prefers-reduced-motion`) and rests the icon 1.2 s later.

| Name                     | Source                                             |
| ------------------------ | -------------------------------------------------- |
| home                     | lucide-animated `home`                             |
| calendar                 | `calendar-days`                                    |
| cart                     | `cart`                                             |
| pantry                   | `archive`                                          |
| settings                 | `settings`                                         |
| clock                    | `clock`                                            |
| box                      | `box`                                              |
| swap                     | own drawing (`own.tsx`, Lucide's arrow-left-right) |
| play, pause, check, plus | `play`, `pause`, `check`, `plus`                   |
| minus                    | own drawing                                        |
| back, next, down         | `chevron-left`, `chevron-right`, `chevron-down`    |
| close                    | `x`                                                |
| eye                      | `eye`                                              |
| bulb                     | own drawing (Lucide's lightbulb)                   |
| chef-hat                 | own drawing                                        |
| camera                   | own drawing                                        |
| loved                    | `heart`                                            |
| liked                    | `smile`                                            |
| disliked                 | `frown`                                            |
| never-again              | `ban`                                              |
| eat-out                  | own drawing (Lucide's utensils)                    |
| bell                     | `bell`                                             |
| offline                  | own drawing (Lucide's wifi-off)                    |
| refresh                  | `refresh-cw`                                       |
| trash                    | own drawing                                        |
| timer                    | `timer`                                            |
| users                    | `users`                                            |

The own drawings in `own.tsx` use Lucide's geometry with the same style (24x24, stroke 2, round
caps and joins, `currentColor`) and the same handle; their Motion animations are ours. If
lucide-animated adds one of them, swap it in `icon.tsx`.

## `Vessel`

Drawn in-house (ported from `design/app.js` and `design/app.css`, plus the microwave and the
Thermomix). Loops are CSS animations on `transform` and `opacity` (`vessel.css`, keyframes prefixed
`vessel-`); they sit paused until `hot`. `Utensil` is declared in `vessel.tsx` because the contract
does not export one yet.
