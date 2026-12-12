# API

One Worker (`worker/index.ts`) serves the built app and, under `/api/`, this API. Every route
needs `Authorization: Bearer <API_TOKEN>` and answers 401 without it. Bodies are JSON in the
shapes of `src/contract/` (JSON Schema in `schema/`); a body that does not match gets a 400 with
`{ "error", "issues" }`.

| Route                                 | Who   | What                                                                                                          |
| ------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------- |
| `GET /api/weeks`                      | both  | `{ weeks: [{ week_id, generated_at }] }`, newest first                                                        |
| `PUT /api/weeks/:week_id`             | coach | Publishes a week (`week.schema.json`). Replaces the document only                                             |
| `GET /api/weeks/:week_id`             | both  | The week, with the contract's defaults filled in                                                              |
| `DELETE /api/weeks/:week_id`          | coach | Withdraws the week and its ticks, marks, ratings and swaps, 204                                               |
| `GET /api/weeks/:week_id/write-backs` | both  | Ticks, cooked marks, ratings and swaps (`write-backs.schema.json`)                                            |
| `POST /api/writes`                    | phone | A batch of writes (`write-batch.schema.json`), 204                                                            |
| `GET /api/pantry`                     | both  | `{ items }` (`pantry.schema.json`); an amount of 0 means it ran out                                           |
| `GET /api/photos`                     | both  | `{ photos: [{ recipe, at }] }`                                                                                |
| `PUT /api/photos/:recipe`             | phone | A JPEG of at most 500 KB, resized on the phone                                                                |
| `GET`, `DELETE /api/photos/:recipe`   | phone | The image; needs the header, so the app fetches it, no `<img src>`                                            |
| `GET /api/images`                     | both  | `{ images: [{ recipe, at, preview? }] }`, by recipe                                                           |
| `PUT /api/images/:recipe`             | coach | A dish picture: a JPEG of at most 500 KB, plus its preview (below)                                            |
| `GET /api/images/:recipe?at=<at>`     | phone | The JPEG; `immutable` when `at` is the stored one, else `no-cache`                                            |
| `DELETE /api/images/:recipe`          | coach | Removes the picture, 204                                                                                      |
| `POST /api/images/:recipe/generate`   | coach | `{ title? }`: Workers AI draws the dish from its stored recipe and stores it with no preview (again: redraws) |
| `GET /api/push`                       | phone | `{ public_key, timers: [{ id, ends_at }] }`: the VAPID key to subscribe with, the timers scheduled            |
| `PUT /api/push/subscription`          | phone | `{ endpoint, keys: { p256dh, auth } }`, what the browser's `PushSubscription` gives, 204                      |
| `DELETE /api/push/subscription`       | phone | `{ endpoint }`, 204                                                                                           |
| `PUT /api/push/timers`                | phone | `{ id, ends_at, title, url }`: a running timer and when it ends, 204                                          |
| `DELETE /api/push/timers`             | phone | `{ id }`: the timer was paused, reset, or rang with the app in sight, 204                                     |
| `POST /api/receipts?chain=<chain>`    | phone | A JPEG of a receipt, at most 1 MB, from Mercadona or Lidl; 202 `{ id }`, read in the background               |
| `GET /api/receipts`                   | phone | `{ scans }` (`receipt-scans.schema.json`): tickets being read, read or failed, newest first                   |
| `DELETE /api/receipts/:id`            | phone | Forgets a ticket (verified or discarded), 204                                                                 |
| `GET /api/catalogues`                 | coach | `{ catalogues: [{ chain, generated_at, products }] }`: each chain's range, its date and size                  |
| `PUT /api/catalogues/:chain`          | coach | A chain's whole range (`catalogue.schema.json`): name and pack size, no prices; replaces the last             |
| `GET /api/receipt-aliases`            | both  | `{ aliases }` (`receipt-aliases.schema.json`): what receipt lines mean                                        |
| `POST /api/receipt-aliases`           | phone | Aliases to keep, in the same shape, 204                                                                       |
| `DELETE /api/receipt-aliases`         | phone | Forgets every alias, 204                                                                                      |

## Dish pictures

The coach uploads a picture per recipe; the phone shows it unless the cook has her own photo of
the dish (`/api/photos`), which wins. Stored in D1 (R2 needs a payment method).

`generate` finds the recipe in the newest stored week that has it (`worker/images.ts`). A text
model (the receipts one) writes one English sentence of the dish served from its title, main
ingredients and method; flux-1-schnell draws that (`worker/picture-prompt.ts`). If the text model
fails, the prompt is the title and the main ingredients. `{ title }` is only needed for a recipe
no stored week has. Posting again redraws it; `node scripts/regenerate-pictures.ts` does it for
one dish, or lists every picture stored with no preview (and redraws them with `--yes`).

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

`POST /api/receipts?chain=Mercadona|Lidl` takes the photo of a shop receipt (a JPEG by its first
bytes, whatever the header says) and answers `202 { id }` at once. The Durable Object
`ReceiptScans` (`worker/scans.ts`) keeps the photo and reads it on an alarm: a vision model on
Workers AI (`MODEL` in `worker/receipts.ts`, binding `AI`) gives the shop's lines, and each line
the ticket gives no amount for gets what one pack holds from the chain's catalogue
(`worker/catalogue-match.ts`, a port of the coach's matcher). Then the photo is deleted, the
reading waits in the object and every subscribed phone gets a Web Push ("Ticket leído"). The
photo is kept only until it is read; nothing of it is logged. The model's answer is untrusted:
only what `readAnswer` (`worker/receipt-answer.ts`) could fit into the contract is kept.

`GET /api/receipts` lists the scans: `reading`, `done` with the `receipt`, or `failed` with a
`reason` (`unreadable`: no product lines; `exhausted`: the day's free Workers AI allocation is
spent, it resets at 00:00 UTC; `failed`: anything else). The phone shows a finished one as
"Verifica los productos" in the pantry, writes the pantry itself through `POST /api/writes`, and
then `DELETE`s the scan. An alarm that is cut short is tried once more without asking the model
again (its reading is kept before the matching); the second failure hands over the reading
without packs, or `failed`. Ten scans are kept at most.

| Status | `error`           | When                                                  |
| ------ | ----------------- | ----------------------------------------------------- |
| 400    | `chain must be …` | `chain` is missing or not Mercadona or Lidl           |
| 413    | `too large`       | The body is over 1 MB                                 |
| 415    | `not a JPEG`      | The body does not start as a JPEG                     |
| 429    | `too many scans`  | Ten tickets wait already: verify or discard one first |

With the var `RECEIPT_READER=sample`, or when the request is for `localhost`, no model is called:
every photo answers the same synthetic receipt (`SAMPLE_ANSWER`). The second rule is there because
under `wrangler dev` the `AI` binding is the real one, on the account Wrangler is logged into: a
local run or a test must never spend the allocation, whatever its flags. The decision is taken at
the request and kept with the scan, since the alarm has no request. The same rule stores a tiny
grey stand-in for `POST /api/images/:recipe/generate`.

## Chain catalogues

The publisher uploads each chain's range with `PUT /api/catalogues/:chain`: per product a key, a
name and what one pack holds (`pack_size`, `pack_unit` g or ml). No price field exists, and the
schema refuses any field it does not list. The coach builds it from its own private cache, which
follows its sourcing rules (`docs/plan-supermarkets.md` there), and uploads it on demand
(`coach mealplan catalogue`) or when it publishes a week and the stored one is a week old. It is
one row per chain in the `state` table (kind `catalogue`), so a scan never sees half an upload
and keeps working when a source is down. No catalogue data is in this repo or its fixtures:
Lidl's terms forbid reproducing its content.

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
