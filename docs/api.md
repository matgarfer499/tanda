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
| `GET /api/images`                     | both  | `{ images: [{ recipe, at, preview? }] }`, by recipe                 |
| `PUT /api/images/:recipe`             | coach | A dish picture: a JPEG of at most 500 KB, plus its preview (below)  |
| `GET /api/images/:recipe?at=<at>`     | phone | The JPEG; `immutable` when `at` is the stored one, else `no-cache`  |
| `DELETE /api/images/:recipe`          | coach | Removes the picture, 204                                            |

## Dish pictures

The coach uploads a picture per recipe; the phone shows it unless the cook has her own photo of
the dish (`/api/photos`), which wins. Stored in D1 (R2 needs a payment method).

- `PUT /api/images/:recipe` takes the JPEG as the raw body (checked by its magic bytes, not by
  `content-type`; at most 500 000 bytes, else 413; not a JPEG, 415). The preview travels in the
  header `x-preview`: the base64 of a JPEG of at most 2048 bytes once decoded (400 when it is not
  base64, 413 when too large, 415 when not a JPEG). It is optional, and a PUT without it removes
  the previous preview. One request, so a picture never has a preview that belongs to another.
  Answers `{ recipe, at }`; `at` is when it was stored and changes with every upload.
- The preview is what the list carries as `preview`, a `data:image/jpeg;base64,...` URL: the phone
  paints it blurred at once, from the list it keeps for offline, and cross-fades to the picture.
  The publisher makes it at 24 px on the long side, quality 50, optimised (about 500 bytes).
- `GET /api/images/:recipe?at=<at>` answers `cache-control: private, max-age=31536000, immutable`
  only when `at` equals the stored one; without it, or with another, `no-cache`. The phone always
  asks with the `at` from the list, so a new upload is a new URL.
- A recipe id that is not an id, or has no picture, is 404.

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
