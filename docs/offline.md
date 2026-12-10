# Offline

The current week and the next one work with no connection: reading them, cooking from them,
ticking the list, marking dishes, rating, swapping meals and changing the pantry.

## What is on the phone

| What                                                                                            | Where                               | Kept by                                                                                                     |
| ----------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| The app's own files (every route's code, icons, manifest)                                       | Cache API, `tanda-app-<build>`      | the service worker, `src/app/sw.js`; all files at install, the old cache dropped when a new build activates |
| The answers of the API: week list, the two weeks, their write-backs, the pantry, the photo list | `localStorage`, `tanda.read:<path>` | `read()` in `src/shared/data/api.ts`; weeks that are over are forgotten                                     |
| The cook's own photos                                                                           | Cache API, `tanda-photos`           | `src/shared/data/photos.ts`                                                                                 |
| Writes not yet sent                                                                             | `localStorage`, `tanda.queue`       | `src/shared/data/writes.ts`                                                                                 |
| Running timers                                                                                  | `localStorage`                      | cook mode; an end time, never a countdown                                                                   |

A read asks the network first and falls back to the kept answer only when the connection
fails. A refusal from the server (401, 404) is shown as it is, never replaced by an old answer.

On startup the app asks the browser to keep all of this (`navigator.storage.persist()`), so iOS
is less likely to evict it. Timer notifications (`docs/api.md`) are the one thing that needs
the server: a timer started with no connection is not scheduled there, so it rings in the open
app as always and sends no notification to a locked phone. The number on the app's icon (lines
of this week's list still to buy) is set from the kept week while the app is open, and only
with notifications switched on in Ajustes, since iOS shows no badge without that permission.

## Writes

Every write goes to the queue first and the screen shows it at once. The queue is sent as one
batch when the write is made, when the app comes back to the front and when the connection
returns. Writes made while a batch travels go in the next batch, sent as soon as the first one lands.

| The server says                                                   | The queue                                                      |
| ----------------------------------------------------------------- | -------------------------------------------------------------- |
| 204                                                               | The batch leaves the queue and is folded into the kept answers |
| No connection, or 401 (token missing or wrong), or a server error | Everything stays for the next try                              |
| 400, the batch is not in the contract                             | The batch is dropped: sending it again cannot go better        |

## Conflict rules

1. **A write sets a state**, it never toggles: "this line is ticked", "the pantry has 720 g of
   rice", "this slot shows that meal". Sending it twice changes nothing.
2. **Per key, the latest `at` wins**, on the server (`worker/index.ts`, one SQL rule) and on the
   phone (`merge` in `writes.ts`, the same rule), so the screen shows what the server will keep.
   The keys: a shopping line; a meal and recipe ("cooked"); a recipe (rating); a meal slot
   (swap); a food and unit (pantry). A second write for a key still in the queue replaces the
   first there.
3. **An older write never undoes a newer one**: a phone that was offline for a day and then
   sends its queue loses, key by key, against anything written later from elsewhere.
4. **A clock ahead does not win**: the server stores an `at` later than its own clock as the
   moment the write arrived.
5. **Publishing a week again leaves its write-backs alone.** Ids are stable, so ticks, marks,
   ratings and swaps still point at the same lines and meals. A write-back whose id the new
   week no longer has is kept and simply shows nowhere.
6. **A swap is two placements sent in one batch**, so the two days change together or not at
   all. After a swap the published totals of both days are hidden until the coach recalculates.
7. **The pantry holds absolute amounts.** "Finalizar compra" does not touch it: it only closes
   the purchase (the ticked lines are written `bought: true` and leave the list). What is at home
   is set from the Despensa screen and from receipts; two phones setting the same food at once
   would keep the later amount only. One cook, one phone: accepted.
8. **Photos are not queued.** An upload needs a connection and says so when there is none; the
   last upload for a recipe replaces the one before.
