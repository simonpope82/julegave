# Pope Christmas

A simple Christmas present tracker for the Pope family.

Rows are people who get a gift. Columns are who the gift is from.
Tap a box to mark it: red (Mangler), orange (Vet hva), or green (Kjøpt).
Use the pencil to write what you plan to buy, and **kr** to add a price.
✖ Ingen gave turns a box off (no gift).
Σ shows totals. Del shares the link. The first PIN you choose is the family PIN. Change it later with ⚙️.

The list is saved on this phone, and also synced so Nina's phone and the assistant can see the same list.

## On iPhone

1. Open [Pope Christmas](https://simonpope82.github.io/julegave/) in Safari.
2. Tap Share.
3. Tap **Add to Home Screen**.
4. Open the app from the icon.
5. Choose a PIN if this is the first time, or enter the family PIN. It stays signed in on that phone.

The first open can take up to a minute if the server is sleeping. Wait for "Syncing..." to finish.

## For the assistant

Live app: `https://simonpope82.github.io/julegave/`

The list syncs through My Day. Base URL and token are the same as My Day (`MYDAY_URL`, `MYDAY_API_TOKEN`). Do not send or print the PIN. The server stores only a hash. The first PIN set in the app becomes the PIN. Changing it needs the old PIN.

```bash
# Read the sheet
curl -fsS --retry 5 --retry-all-errors --retry-delay 5 --max-time 90 \
  "$MYDAY_URL/api/julegave" \
  -H "Authorization: Bearer $MYDAY_API_TOKEN"

# Write the sheet (replaces rows, cols and cells; does not change the PIN)
curl -fsS --retry 5 --retry-all-errors --retry-delay 5 --max-time 90 \
  -X PUT "$MYDAY_URL/api/julegave" \
  -H "Authorization: Bearer $MYDAY_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"rows":[],"cols":[],"cells":{}}'
```

`GET /api/julegave/status` is public and returns `{ "pinSet": true }` or `false`.

`POST /api/julegave/pin` with `{ "pin": "1234" }` sets the PIN the first time, or checks it later, and returns `{ "ok": true, "token", "set" }`. The app uses that session token. You should use the Bearer API token instead.

`PUT /api/julegave/pin` with `{ "oldPin", "newPin" }` changes the PIN. Needs the old PIN and a session token or the API token.

CORS is allowed only for `https://simonpope82.github.io`. Data is stored in `julegave.json` in the private repo `simonpope82/my-day-data`. The phone keeps `localStorage` key `pope-christmas-v1` as an offline cache. On first sync, existing local data is uploaded if the server sheet is empty, so a list already typed on the phone is not lost.

File shape:

```json
{
  "v": 1,
  "updatedAt": "2026-11-28T10:00:00.000Z",
  "rows": [{ "id": "r1", "name": "Sophie" }],
  "cols": [{ "id": "c1", "name": "Me & Nina" }],
  "cells": {
    "r1:c1": {
      "state": "orange",
      "text": "Lego",
      "price": 199,
      "tip": "199 kr at Extra",
      "tipLink": "https://www.prisjakt.no/"
    }
  }
}
```

`rows` are people who receive a gift. `cols` are who the gift is from. Each cell key is `rowId:colId`. `state` is `red` (not chosen yet), `orange` (know what to buy), `green` (bought), or `off` (no gift). `text` is the gift, `price` is a number in kr or `null`, and `tip` / `tipLink` are an optional cheapest-price note the assistant can fill in. Totals ignore `off` cells. `GET` never returns the PIN hash.
