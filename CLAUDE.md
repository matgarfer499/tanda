# Tanda

Personal mobile PWA for a week of meals: week and today views, shopping list, recipes and a cook
mode. `docs/progress.md` holds the build state.

## Checks

Run in this order; all must pass before a change is done.

```sh
pnpm check       # Biome: lint + format (pnpm fix applies safe fixes)
pnpm typecheck   # tsc --noEmit, strict
pnpm test        # Vitest
pnpm build       # Vite production build
```
