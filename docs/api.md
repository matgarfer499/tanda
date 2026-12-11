# API

One Worker (`worker/index.ts`) serves the built app and, under `/api/`, this API. Every route
needs `Authorization: Bearer <API_TOKEN>` and answers 401 without it. Bodies are JSON in the
shapes of `src/contract/` (JSON Schema in `schema/`); a body that does not match gets a 400 with
`{ "error", "issues" }`.

| Route                                 | Who   | What                                                                                               |
| ------------------------------------- | ----- | -------------------------------------------------------------------------------------------------- |
| `GET /api/weeks`                      | both  | `{ weeks: [{ week_id, generated_at }] }`, newest first                                             |
| `PUT /api/weeks/:week_id`             | coach | Publishes a week (`week.schema.json`). Replaces the document only                                  |
| `GET /api/weeks/:week_id`             | both  | The week, with the contract's defaults filled in                                                   |
| `DELETE /api/weeks/:week_id`          | coach | Withdraws the week and its ticks, marks, ratings and swaps, 204                                    |
| `GET /api/weeks/:week_id/write-backs` | both  | Ticks, cooked marks, ratings and swaps (`write-backs.schema.json`)                                 |
| `POST /api/writes`                    | phone | A batch of writes (`write-batch.schema.json`), 204                                                 |
| `GET /api/pantry`                     | both  | `{ items }` (`pantry.schema.json`); an amount of 0 means it ran out                                |
| `GET /api/photos`                     | both  | `{ photos: [{ recipe, at }] }`                                                                     |
| `PUT /api/photos/:recipe`             | phone | A JPEG of at most 500 KB, resized on the phone                                                     |
| `GET`, `DELETE /api/photos/:recipe`   | phone | The image; needs the header, so the app fetches it, no `<img src>`                                 |
| `GET /api/images`                     | both  | `{ images: [{ recipe, at, preview? }] }`, by recipe                                                |
| `PUT /api/images/:recipe`             | coach | A dish picture: a JPEG of at most 500 KB, plus its preview (below)                                 |
| `GET /api/images/:recipe?at=<at>`     | phone | The JPEG; `immutable` when `at` is the stored one, else `no-cache`                                 |
| `DELETE /api/images/:recipe`          | coach | Removes the picture, 204                                                                           |
| `GET /api/push`                       | phone | `{ public_key, timers: [{ id, ends_at }] }`: the VAPID key to subscribe with, the timers scheduled |
| `PUT /api/push/subscription`          | phone | `{ endpoint, keys: { p256dh, auth } }`, what the browser's `PushSubscription` gives, 204           |
| `DELETE /api/push/subscription`       | phone | `{ endpoint }`, 204                                                                                |
| `PUT /api/push/timers`                | phone | `{ id, ends_at, title, url }`: a running timer and when it ends, 204                               |
| `DELETE /api/push/timers`             | phone | `{ id }`: the timer was paused, reset, or rang with the app in sight, 204                          |
| `POST /api/receipts`                  | phone | A JPEG of a receipt, at most 1 MB; answers what it says (`receipt.schema.json`)                    |
| `GET /api/receipt-aliases`            | both  | `{ aliases }` (`receipt-aliases.schema.json`): what receipt lines mean                             |
| `POST /api/receipt-aliases`           | phone | Aliases to keep, in the same shape, 204                                                            |
| `DELETE /api/receipt-aliases`         | phone | Forgets every alias, 204                                                                           |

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

## Timer notifications

A cook-mode timer rings in the open app; for a phone that is locked the server sends a Web Push
(`worker/push.ts`). The phone schedules each running timer and withdraws it when it stops
running. Both set a state: scheduling an `id` again replaces its end, withdrawing twice is
harmless. A Durable Object (`PushTimers`, SQLite-backed, so on the free plan) keeps the timers
and one alarm for the first end; three seconds after a timer's end it is forgotten and one
push goes to every subscription: title `title`, body "Temporizador terminado", `tag` the `id`,
and a link to `url` on the app's own origin. The three seconds let an app that is open and in
sight ring by itself and withdraw the timer, so the cook is not told twice, and every push that
does arrive shows a notification (Safari asks for that of every subscription,
`userVisibleOnly`, and is expected to end one that receives pushes and shows nothing).

- `endpoint` is user input the Worker posts to: https only, at most 1000 characters, and its host
  one of `*.push.apple.com`, `fcm.googleapis.com`, `updates.push.services.mozilla.com`. The var
  `PUSH_TEST_HOST` (empty when deployed) adds one plain-http host for the tests' fake service.
  Redirects are not followed. At most 5 subscriptions and 30 timers are kept.
- `url` must be a path under `/cocina/`; `title` at most 120 characters; `id` at most 200.
- The body is encrypted for each subscription (RFC 8291, `aes128gcm`) and signed with the VAPID
  key (RFC 8292, `worker/webpush.ts`); its `sub` is the app's own origin. Without the
  `VAPID_PUBLIC_KEY` var `public_key` is empty and a phone cannot subscribe; without the
  `VAPID_PRIVATE_KEY` secret nothing is sent.
- A push service answering 404 or 410 has that subscription deleted. Nothing of a subscription
  or a key is logged, only the status of a push that was not accepted.
- The message is declarative Web Push JSON (`web_push: 8030`), which iOS 18.4 and later are
  meant to show without running the app; elsewhere the service worker shows the same fields.
  That a phone shows exactly one notification per timer is checked by hand (`docs/dev-setup.md`).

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
