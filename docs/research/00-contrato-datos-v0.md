# Contrato de datos PC → móvil (borrador v0)

> **Superseded.** This was the draft the research worked from. The contract in force is
> `src/contract/` and the emitted `schema/*.json`.

Owner: the main session. Research agents may propose changes in their own report (section
"Cambios al contrato"), but do not invent a parallel schema.

## Flow

1. On the PC, Claude Code runs `/menu` in `ai-personal-coach`. Every number (grams, kcal,
   macros, shopping amounts) still comes from the `coach` CLI.
2. `coach mealplan save` writes `data/menus/<first date>.yaml` (today it also exports a PDF).
3. Decided 2026-12-09: `coach` publishes the saved week to the Tanda API (Cloudflare Workers +
   D1, bearer token). No file bundle and no file transport.
4. The app reads the week from the API and writes back shopping ticks, "cooked", ratings and own
   photos; `coach` pulls ratings and "cooked" back into `coach tastes rate`.
5. The JSON below is the shape of one published week; the research reports propose additions
   (method variants, servings, step `uses`, references, stable shopping ids).

## week.json (v0)

```jsonc
{
  "schema": 1,
  "week_id": "2026-12-14",            // first date
  "generated_at": "2026-12-09T20:00:00Z",
  "targets": { "kcal": 0, "protein_g": 0 },   // from coach macros
  "days": [
    { "date": "2026-12-14",
      "totals": { "kcal": 0, "protein_g": 0 },  // from coach mealplan check
      "meals": [
        { "meal": "Comida", "tupper": true, "eat_out": false, "people": 1,
          "dishes": [ { "recipe": "pollo-al-limon", "servings_planned": 4, "cook_today": true } ] }
      ] }
  ],
  "recipes": {
    "pollo-al-limon": {
      "title": "Pollo al limón con arroz y verduras salteadas",
      "base": ["pollo", "arroz"],
      "minutes_active": 25, "minutes_total": 40,
      "yields": 4,
      "source": { "url": "https://...", "name": "...", "kind": "site|book|youtube" },
      "image": { "file": "img/pollo-al-limon.jpg", "credit": "...", "kind": "source|generated|own" },
      "ingredients": [ { "id": "i1", "food": "pechuga de pollo, cruda", "grams": 150,
                         "display": "150 g de pechuga de pollo", "group": "Pollo" } ],
      "steps": [ { "n": 1, "text": "...", "uses": ["i1"], "timer_s": 360 } ],
      "storage": "...",
      "nutrition_per_serving": { "kcal": 0, "protein_g": 0 }   // from the CLI only
    }
  },
  "shopping": [ { "chain": "Mercadona", "line": "...", "grams": 0, "packs": 0 } ]  // coach shopping
}
```

The recipe internals (`steps`, cues, mise en place, images) are what the recipe research must
improve. The envelope (week, days, meals, recipes by id, shopping) stays.
