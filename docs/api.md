# API

One Worker (`worker/index.ts`) serves the built app and, under `/api/`, this API. Every route
needs `Authorization: Bearer <API_TOKEN>` and answers 401 without it. Bodies are JSON in the
shapes of `src/contract/` (JSON Schema in `schema/`); a body that does not match gets a 400 with
`{ "error", "issues" }`.

| Route                                 | Who   | What                                                                            |
| ------------------------------------- | ----- | ------------------------------------------------------------------------------- |
| `GET /api/weeks`                      | both  | `{ weeks: [{ week_id, generated_at }] }`, newest first                          |
| `PUT /api/weeks/:week_id`             | coach | Publishes a week (`week.schema.json`). Replaces the document only               |
| `GET /api/weeks/:week_id`             | both  | The week, with the contract's defaults filled in                                |
| `DELETE /api/weeks/:week_id`          | coach | Withdraws the week and its ticks, marks, ratings and swaps, 204                 |
| `GET /api/weeks/:week_id/write-backs` | both  | Ticks, cooked marks, ratings and swaps (`write-backs.schema.json`)              |
| `POST /api/writes`                    | phone | A batch of writes (`write-batch.schema.json`), 204                              |
| `GET /api/pantry`                     | both  | `{ items }` (`pantry.schema.json`); an amount of 0 means it ran out             |
| `GET /api/photos`                     | both  | `{ photos: [{ recipe, at }] }`                                                  |
| `PUT /api/photos/:recipe`             | phone | A JPEG of at most 500 KB, resized on the phone                                  |
| `GET`, `DELETE /api/photos/:recipe`   | phone | The image; needs the header, so the app fetches it, no `<img src>`              |
| `POST /api/receipts`                  | phone | A JPEG of a receipt, at most 1 MB; answers what it says (`receipt.schema.json`) |
| `GET /api/receipt-aliases`            | both  | `{ aliases }` (`receipt-aliases.schema.json`): what receipt lines mean          |
| `POST /api/receipt-aliases`           | phone | Aliases to keep, in the same shape, 204                                         |
| `DELETE /api/receipt-aliases`         | phone | Forgets every alias, 204                                                        |

## Writes and conflicts

Every write sets a state and carries `at`, the moment the cook did it. The store keeps one row
per key (the key is named on each schema in `write-back.ts`) and a write replaces it only when
its `at` is later. So a write sent twice changes nothing, and an offline phone flushing old
writes cannot undo newer ones. An `at` ahead of the server's clock is stored as the moment it
arrived, so a phone with a wrong clock cannot hold a key against later writes. Publishing a week again replaces the week document and leaves
its write-backs alone: ids are stable, so they still point at the same lines and meals.

Photos are the exception: the last upload wins by arrival, since an image has no meaningful merge.

## Receipts

`POST /api/receipts` takes the photo of a shop receipt (a JPEG by its first bytes, whatever the
header says) and answers the shop, the date and one entry per product line: the text as printed,
a plain name, how many were bought, what one holds and whether it is food. A vision model on
Workers AI reads it (`MODEL` in `worker/receipts.ts`, binding `AI`). The photo is not stored and
nothing of it is logged. The model's answer is untrusted: only what `readAnswer`
(`worker/receipt-answer.ts`) could fit into the contract is answered, with the lines and every
text capped. The reading is a suggestion: the phone shows it for the cook to correct and writes
the pantry itself, through `POST /api/writes`.

| Status | `error`                | When                                                                                   |
| ------ | ---------------------- | -------------------------------------------------------------------------------------- |
| 413    | `too large`            | The body is over 1 MB                                                                  |
| 415    | `not a JPEG`           | The body does not start as a JPEG                                                      |
| 422    | `unreadable receipt`   | The model answered nothing that fits: no product lines                                 |
| 429    | `allocation exhausted` | The account's free Workers AI allocation for the day is spent (it resets at 00:00 UTC) |
| 502    | `reader failed`        | Workers AI failed in any other way                                                     |

With the var `RECEIPT_READER=sample`, or when the request is for `localhost`, no model is called:
every photo answers the same synthetic receipt (`SAMPLE_ANSWER`). The second rule is there because
under `wrangler dev` the `AI` binding is the real one, on the account Wrangler is logged into: a
local run or a test must never spend the allocation, whatever its flags.

An alias is what the cook taught the app about one receipt line: for a shop (`chain`, compared
without case) and a line's text (`raw`: lowercase, no accents, single spaces), the product it is
and what one holds, or `product: null` for a line he leaves out. Aliases live in the `state`
table (kind `alias`, scope `receipts`) and follow the rule of every write: per chain and line,
the latest `at` stays. They have their own route instead of a place in `POST /api/writes` so the
write batch and the phone's queue stay as they are; the phone keeps the ones it could not send
and sends them the next time the pantry opens.

## Local

```sh
echo 'API_TOKEN=dev-token' > .dev.vars
pnpm exec wrangler d1 migrations apply tanda --local
pnpm build && pnpm exec wrangler dev
```
