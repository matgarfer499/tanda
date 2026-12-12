# Plan: cooking methods per dish and detailed steps

## Context

Two complaints: a dish has one method, often a poor one (curry in the Thermomix), and steps are
too short and assume knowledge. What reading both repos found:

- **Tanda already carries several methods.** `Recipe.methods[]` (`src/contract/week.ts:175`): each
  has its own appliance, ingredients, steps, timers and nutrition, and the first is the default.
  The recipe screen has a method selector in the URL (`recipe.tsx:191`, `pickMethod`), and timer
  keys include the method (`cook/timers.ts` `timerKey`).
- **The coach publishes one method.** `tandaweek._recipe` builds `methods: [method]`, and the
  `/menu` skill tells it to _prefer_ Thermomix sources when the client owns one. That rule is where
  the Thermomix curry comes from.
- **The coach caps detail.** `formula.STEPS_RANGE = (4, 12)` is only a warning. It already blocks a
  heated step with no `cue` or timer.
- **Drawings:** `Vessel` (`shared/icons/vessel.tsx`) draws every **utensil**, the Thermomix and
  microwave included. An _appliance_ has no drawing of its own: `stovetop` and `none` have none.
- Stale docs to fix on the way: the CLAUDE.md line "the prototype lacks the microwave and the
  Thermomix", and "coach PR not merged" in `progress.md` (it is in the coach's main).

Your decisions: methods **may differ in ingredients**; the chosen method is remembered **on the
phone and by the coach**.

## 1 · Contract (Tanda `src/contract/`, mirrored in the coach's `coach/tandacheck.py`)

- **Shape:** unchanged. Amounts stay `{ value, unit }`, and in every method the shares of an
  ingredient still add up to 1. The default is `methods[0]`, and the coach computes the day
  `totals` from it.
- **New `referenceProblems` rules** (with tests, and mirrored in `tandacheck._method_problems`):
  - Step ids and timer ids are unique **across all methods of a recipe**. Today they only need to
    be unique within one method. The fixture's `pollo` breaks this today: both of its methods
    spread the same `riceSteps` (`hervir-arroz`, `cocer-arroz`). The fixture gets method-prefixed
    copies of those steps.
  - A recipe has one method per appliance.
- **Ids:** the coach makes each method's id its appliance (`thermomix`, `air-fryer`). The contract
  does not require that, so the fixture's `sarten` and `olla` stay valid. Step ids become
  `<appliance>-<slug of the title>`, cut to 64 characters. Their order no longer matters, so adding
  or reordering a method never moves an id, and the `paso-N` ids go away.
- **`Step.prepares: id[]`** (optional): the ingredients a mise en place step cuts or weighs, shown
  with their full amount. It does not count toward the shares. A prep step therefore never steals
  a share from the step that cooks the ingredient, and "every cut has its step" can be checked
  without matching words.
- **`CookedMark.method: id.optional()`** records which method was cooked. It is optional, so old
  phones and writes already in the queue stay valid. The Worker validates writes with this same
  `WriteBatch`, so no Worker change is needed.
- **Versioning:** `SCHEMA_VERSION` stays 1, because every change is additive or a stricter rule.
  Rule for `week.ts`'s header: bump only when a field is removed, renamed or changes meaning. Then
  the app must accept both versions and be deployed before the coach publishes v2. Run `pnpm schema`,
  and copy `schema/*.json` into the coach's `coach/tanda_schema/`.
- **Size:** the sample week is 22 KB (6 recipes, 16 steps, about 420 B per step). A real week of
  about 10 recipes × 3 methods × 12 steps comes to about 250 KB. That is under the 2 MB a D1 row can
  hold (a figure from memory, to check in phase 1), and two cached weeks fit in localStorage.
- **Fixture:** `pollo` gains an oven method with less oil, plus a prep step with `prepares`.

## 2 · App (Tanda)

- **Picker:** a radio group of rows replaces the `Segmented`, which fits two or three short labels
  but not five. Each row shows the method's drawing, its label and "35 min, 15 de trabajo". The row
  is the control (`role="radio"`, a Konsta list row, 44 pt). The picker appears only when there is
  more than one method, above the ingredients. The drawing is the utensil of the method's first
  heated step, or `bowl` for a dish that is assembled, not cooked.
- **Remembered per dish:** recipe ids are slugs of the dish name, so they stay the same from week to
  week. Choosing a method writes `localStorage["tanda:method:<recipeId>"]`, wrapped in try/catch.
  `pickMethod` looks first at the URL, then at the remembered method if this week's recipe still
  has it, then at `methods[0]`.
  - `cook.tsx:31` picks its method on its own today. It will call `pickMethod`.
  - "Cocinar" will always put the method it resolved in the URL, so cook mode and a timer's
    notification link open the same steps.
- **Cook mode:** a `prepares` row shows the full amount, through `stepRows`.
- **Cooked:** the mark sends `method` (`recipe/after-eating.tsx`, `cook/send-off.tsx`).
- Load `apple-design`, `mobile-native` and `animate` first. When the method changes, the content
  cross-fades; heights are never animated.

## 3 · Coach (`ai-personal-coach`)

- **Draft format** (`coach/formula.py`): a dish's top-level `items`, `seasoning`, `steps` and
  `appliance` stay its default method, so old drafts remain valid. A new optional `methods:` list
  holds the alternatives: `{appliance, steps, minutes, minutes_total?, equipment?, items?,
  seasoning?, references?}`. An alternative without `items` or `seasoning` inherits the dish's.
- **Publishing** (`coach/tandaweek.py`): each draft method becomes one contract method, with its
  own ingredients and nutrition, and its step ids prefixed as above.
  - `mealplan.shopping` buys the **largest amount of each food across a dish's methods**, so the
    shopping covers whichever method is chosen.
  - `coach mealplan pull` already stores the cooked marks as they come (`tanda.py`, `weeks.cooked`).
    `coach recipes show` will print the method last cooked, and `/menu` puts that method first.
- **Which methods:**
  - Blocking: one method per appliance, at most 4 per dish.
  - Warnings: an appliance the profile's free-text `equipment` does not mention (`tastes.py`), and
    a method with no `references` entry of its own. Every method must be a real way to cook the
    dish, never a mechanical conversion.
  - `/menu` skill: drop "prefer Thermomix sources", and replace it with one line on which appliance
    suits which dish. The Thermomix is for creams, sauces, stews that are not browned, doughs and
    Varoma steaming, and never for a dish built on browning (seared curry, stir fries, crisp skin).
    The air fryer is for breaded or roasted pieces, the microwave for steaming. The default method
    is the one the dish is best at.
- **Detailed steps, the checklist** (in `_dish_issues`, checked per method, one test per rule):
  1. At least 8 steps for a cooked dish, 4 for an assembled one; the 12-step cap goes. One action
     per step: the 280-character limit stays, so more detail means more steps, not longer ones.
  2. Every step has a `title`, which gives its stable id.
  3. Mise en place: every ingredient with a `prep` cut is in some step's `prepares`, before the
     first heated step.
  4. Vessel: a `pan` or `pot` step's `utensil_name` gives its size (`28 cm`, `3 l`).
  5. Heat: a stovetop step has `heat`; an oven or air fryer step has `temp_c`; a microwave step has
     `power`; a Thermomix `program` matches `time/temp/vel N`.
  6. Preheat: the first oven or air fryer step of a method is the preheat (`temp_c`, a `cue`, no
     `uses`).
  7. Doneness: every heated step has a `cue` and a timer (already enforced, now per method).
  8. Finish: a cooked method ends with a plating step. A rest is a step of its own with a timer,
     wherever the skill calls for one (meat, roasts, doughs).

  All of this blocks saving. Consequences: the coach's test fixtures are rewritten, and a dish
  reused from your library is rewritten to the new rules the first time `/menu` picks it.

## Phases and checks

| Phase         | Repo  | Done when                                                                                                                                                                                                                                   |
| ------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Contract  | Tanda | `pnpm check`, `typecheck`, `test` (rule tests, schema drift), `build` pass                                                                                                                                                                  |
| 2 · App       | Tanda | The above, plus `pnpm e2e`: pick the oven method, leave, reopen the dish and it is still the oven; cook mode, a timer and the cooked mark (with `method`) follow it. Look at the picker's screenshots in light and dark. `pnpm perf` passes |
| 3 · Coach     | coach | `uv run pytest`, `ruff check`, `ruff format --check`. A synthetic dish with three methods publishes to a local Worker and opens in the app with all three                                                                                   |
| 4 · Your week | both  | You regenerate it with `/menu` and publish it; then the sample week is withdrawn                                                                                                                                                            |

Each phase ends with `/code-review medium --fix`. No `/security-review` is needed: nothing touches
auth, secrets or money.

## Out of scope

- Changing the shopping list once a method is chosen: it already covers every method.
- Today and Week showing the chosen method's time or nutrition: they show the default's.
- New appliances (pressure cooker, slow cooker): adding one to the enum later is additive.
- A photo or video per step; syncing the remembered method between phones.

## Progress

### 2026-12-12 · Phases 1 and 2 (Tanda), branch `feat/cooking-methods`

Done:

- Contract: step and timer ids unique across a recipe's methods, one method per appliance,
  `Step.prepares` (optional, not defaulted: weeks stored before it have none), `CookedMark.method`
  (optional). `SCHEMA_VERSION` stays 1; the rule for bumping it is in `week.ts`'s header.
- Fixture: the chicken in pan, air fryer and oven; the oven method opens with a mise en place
  step and has less oil (its own nutrition). Rice steps carry their method's id.
- App: the picker is a radio list (drawing, label, time, check), arrow keys and one tab stop;
  the choice is kept per dish (`src/shared/method.ts`) and goes into the URL into cook mode;
  cook mode resolves the same way; a section's content fades in when the method changes;
  prep rows show the whole amount; "cooked" marks carry the method, and the send-off rewrites
  a mark left with another method.
- Drawings: every utensil was already drawn (Thermomix and microwave included). A method is
  drawn by its appliance (`methodUtensil`); the hob shows the pan if any step uses one.

Checks: `pnpm check` (45 warnings, all already on main), `typecheck`, `test` 261 passed,
`build`, `pnpm e2e` 155 passed (two pantry tests passed on their retry: code this branch does
not touch). `pnpm perf`: 7 of 9 runs passed with no long task; the 2 failures could not be
caught again to name the interaction. Screens looked at in light and dark: the picker, the prep
step, the oven step (`e2e/screens.spec.ts` now saves `recipe-methods`, `cook-prep`, `cook-oven`).

Not checked here: the 2 MB D1 row figure (the published week is far below it either way), the
picker on the iPhone, the coach side (phase 3).
