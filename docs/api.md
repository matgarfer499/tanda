# API

One Worker (`worker/index.ts`) serves the built app and, under `/api/`, this API. Every route
needs `Authorization: Bearer <API_TOKEN>` and answers 401 without it. Bodies are JSON in the
shapes of `src/contract/` (JSON Schema in `schema/`); a body that does not match gets a 400 with
`{ "error", "issues" }`.

| Route                                 | Who   | What                                                                |
| ------------------------------------- | ----- | ------------------------------------------------------------------- |
| `GET /api/weeks`                      | both  | `{ weeks: [{ week_id, generated_at }] }`, newest first              |
| `PUT /api/weeks/:week_id`             | coach | Publishes a week (`week.schema.json`). Replaces the document only   |
| `GET /api/weeks/:week_id`             | both  | The week, with the contract's defaults filled in                    |
| `DELETE /api/weeks/:week_id`          | coach | Withdraws the week and its ticks, marks, ratings and swaps, 204     |
| `GET /api/weeks/:week_id/write-backs` | both  | Ticks, cooked marks, ratings and swaps (`write-backs.schema.json`)  |
| `POST /api/writes`                    | phone | A batch of writes (`write-batch.schema.json`), 204                  |
| `GET /api/pantry`                     | both  | `{ items }` (`pantry.schema.json`); an amount of 0 means it ran out |
| `GET /api/photos`                     | both  | `{ photos: [{ recipe, at }] }`                                      |
| `PUT /api/photos/:recipe`             | phone | A JPEG of at most 500 KB, resized on the phone                      |
| `GET`, `DELETE /api/photos/:recipe`   | phone | The image; needs the header, so the app fetches it, no `<img src>`  |

## Writes and conflicts

Every write sets a state and carries `at`, the moment the cook did it. The store keeps one row
per key (the key is named on each schema in `write-back.ts`) and a write replaces it only when
its `at` is later. So a write sent twice changes nothing, and an offline phone flushing old
writes cannot undo newer ones. An `at` ahead of the server's clock is stored as the moment it
arrived, so a phone with a wrong clock cannot hold a key against later writes. Publishing a week again replaces the week document and leaves
its write-backs alone: ids are stable, so they still point at the same lines and meals.

Photos are the exception: the last upload wins by arrival, since an image has no meaningful merge.

## Local

```sh
echo 'API_TOKEN=dev-token' > .dev.vars
pnpm exec wrangler d1 migrations apply tanda --local
pnpm build && pnpm exec wrangler dev
```
