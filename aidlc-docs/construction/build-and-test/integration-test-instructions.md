# Integration Test Instructions — lunch.toi.vet

## Purpose

Test the interactions between units running together as a single Cloudflare Worker, with a real local D1 database. These tests verify the full request-response lifecycle: middleware chain → route → D1 → JSON response.

---

## Prerequisites

- `pnpm install` completed
- Local D1 database created and schema applied (see `build-instructions.md` Step 4)
- `wrangler.toml` `database_id` set to the local dev database id

---

## Environment Setup

```bash
# Start local dev Worker (keep running in a separate terminal)
pnpm dev
```

The Worker serves on `http://localhost:8787`. All integration tests target this URL.

---

## Test Scenarios

### Scenario 1: Full Round-Trip — Upload menu → Public display

**What is tested**: Unit 3 (UploadMenu) writes to D1; Unit 2 (GetMenu) reads from the same D1; end-to-end data flow is correct.

**Steps**:

1. POST a menu preview to verify parsing:
```bash
curl -s -X POST http://localhost:8787/api/admin/menu/preview \
  -H "Content-Type: application/json" \
  -d '{"ocrText": "Maandag 7 april t/m vrijdag 11 april\nMaandag\nKip curry € 8,50\nGroente soep € 4,00 (v)\nDinsdag\nZalmfilet € 9,50"}' \
  | jq .
```
Expected: `200` response with parsed `WeekMenu` including 3 items.

2. POST the parsed menu to save it:
```bash
curl -s -X POST http://localhost:8787/api/admin/menu \
  -H "Content-Type: application/json" \
  -d '{
    "weekId": "2026-W15",
    "dateRange": "7 april t/m 11 april 2026",
    "days": [
      {
        "day": "maandag",
        "items": [
          {"name": "Kip curry", "price": 8.50, "isVegetarian": false},
          {"name": "Groente soep", "price": 4.00, "isVegetarian": true}
        ],
        "notes": []
      }
    ]
  }' \
  | jq .
```
Expected: `200` with `{"savedCount": 2}` (or equivalent).

3. GET the public menu to verify it now appears:
```bash
curl -s http://localhost:8787/api/menu | jq .
```
Expected: `200` with JSON containing the week just uploaded. Verify:
- `thisWeek` or `nextWeek` contains `weekId: "2026-W15"` (depending on current date)
- Day `maandag` has 2 items
- `Groente soep` has `isVegetarian: true`

---

### Scenario 2: Security Middleware Applies to All Routes

**What is tested**: Unit 1 security middleware (headers, rate limiting) wraps Unit 2 and Unit 3 routes correctly.

**Steps**:

1. Check security headers on a public response:
```bash
curl -sI http://localhost:8787/api/menu | grep -E "Content-Security-Policy|Strict-Transport-Security|X-Content-Type-Options|X-Frame-Options|Referrer-Policy"
```
Expected: All 5 headers present.

2. Check CSP is public-appropriate (no `cdn.jsdelivr.net` on public route):
```bash
curl -sI http://localhost:8787/api/menu | grep Content-Security-Policy
```
Expected: CSP contains `default-src 'self'`, does NOT contain `cdn.jsdelivr.net`.

3. Check admin CSP allows Tesseract CDN:
```bash
curl -sI http://localhost:8787/admin.html | grep Content-Security-Policy
```
Expected: CSP contains `cdn.jsdelivr.net` (Tesseract.js CDN).

4. Verify rate limiting on admin endpoint (requires > threshold rapid requests):
```bash
for i in $(seq 1 15); do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8787/api/admin/menu \
    -H "Content-Type: application/json" -d '{}'
done
```
Expected: First N responses are `400` (bad input), eventual response becomes `429` (rate limited).

---

### Scenario 3: Full Week Replace

**What is tested**: Uploading a second menu for the same week replaces the first (BR-U08: atomic batch with DELETE + INSERT).

**Steps**:

1. Save initial menu for week (use Scenario 1 Step 2 payload).

2. GET and record item count:
```bash
curl -s http://localhost:8787/api/menu | jq '.thisWeek.days | map(.items | length) | add'
```

3. Save a different menu for the same `weekId` with fewer items:
```bash
curl -s -X POST http://localhost:8787/api/admin/menu \
  -H "Content-Type: application/json" \
  -d '{
    "weekId": "2026-W15",
    "dateRange": "7 april t/m 11 april 2026",
    "days": [
      {
        "day": "maandag",
        "items": [{"name": "Soep van de dag", "price": 3.50, "isVegetarian": true}],
        "notes": []
      }
    ]
  }' \
  | jq .
```

4. GET the menu again and verify old items are gone:
```bash
curl -s http://localhost:8787/api/menu | jq '.thisWeek'
```
Expected: Only 1 item (`Soep van de dag`). Previous items (`Kip curry`, `Groente soep`) must NOT appear.

---

### Scenario 4: Error Handling — No Stack Trace Exposure

**What is tested**: Unit 1 error middleware wraps all routes; invalid requests return generic errors without internal detail (SECURITY-09, SECURITY-15).

**Steps**:

1. Send a malformed JSON body to the save endpoint:
```bash
curl -s -X POST http://localhost:8787/api/admin/menu \
  -H "Content-Type: application/json" \
  -d 'this is not json' \
  | jq .
```
Expected: `400` or `500` response body contains NO stack trace, NO file paths, NO framework version strings.

2. Request a non-existent route:
```bash
curl -s http://localhost:8787/api/nonexistent | jq .
```
Expected: `404` generic response. No internal path or framework detail in body.

---

### Scenario 5: Menu History — List, Edit, Delete

**What is tested**: Unit 4 (EditMenu) full lifecycle — list weeks, edit items, delete a week.

**Setup**: Ensure at least one week is already saved (run Scenario 1 first).

**Steps**:

1. List all saved weeks:
```bash
curl -s "http://localhost:8787/api/admin/history?page=1" | jq .
```
Expected: `200` with `weeks` array containing at least 1 entry, `total` ≥ 1, `hasMore` boolean.

2. Fetch a specific week for editing (replace `2026-W15` with an actual weekId from step 1):
```bash
curl -s http://localhost:8787/api/admin/history/2026-W15 | jq .
```
Expected: `200` with `weekMenu` containing all days/items as saved.

3. Update the week (change an item name):
```bash
curl -s -X PUT http://localhost:8787/api/admin/history/2026-W15 \
  -H "Content-Type: application/json" \
  -d '{
    "weekMenu": {
      "weekId": "2026-W15",
      "weekStartDate": "2026-04-07",
      "weekEndDate": "2026-04-11",
      "days": [
        {
          "day": "maandag",
          "items": [{"name": "Bijgewerkte soep", "price": 3.75, "isVegetarian": true}],
          "notes": []
        }
      ]
    }
  }' | jq .
```
Expected: `200` with `{ weekId, weekStartDate, weekEndDate, itemCount: 1 }`.

4. Verify change is visible on public menu:
```bash
curl -s http://localhost:8787/api/menu | jq '.currentWeek'
```
Expected: Item name shows `Bijgewerkte soep`, price `3.75`.

5. Verify 400 on weekId mismatch (BR-E02):
```bash
curl -s -X PUT http://localhost:8787/api/admin/history/2026-W15 \
  -H "Content-Type: application/json" \
  -d '{"weekMenu": {"weekId": "2026-W99", "weekStartDate": "2026-04-07", "weekEndDate": "2026-04-11", "days": []}}' \
  | jq .
```
Expected: `400` with `error` containing "does not match".

6. Delete the week:
```bash
curl -s -X DELETE http://localhost:8787/api/admin/history/2026-W15 | jq .
```
Expected: `200` with `{ weekId: "2026-W15", deleted: true }`.

7. Verify it no longer appears in the list:
```bash
curl -s "http://localhost:8787/api/admin/history?page=1" | jq '.weeks | map(.weekId)'
```
Expected: `2026-W15` absent from the array.

8. Verify 404 on subsequent GET:
```bash
curl -s http://localhost:8787/api/admin/history/2026-W15 | jq .
```
Expected: `404`.

---

### Scenario 6: History Pagination

**What is tested**: `hasMore` flag and page 2 load correctly when > 10 weeks exist.

**Setup**: Requires > 10 weeks in D1 (seed via repeated Scenario 1 saves with different weekIds).

**Steps**:

1. Request page 1:
```bash
curl -s "http://localhost:8787/api/admin/history?page=1" | jq '{total, hasMore, count: (.weeks | length)}'
```
Expected: `count: 10`, `hasMore: true`, `total > 10`.

2. Request page 2:
```bash
curl -s "http://localhost:8787/api/admin/history?page=2" | jq '{total, hasMore, count: (.weeks | length)}'
```
Expected: `count` = remaining weeks, `hasMore` = false (if exactly 2 pages).

3. Verify weeks are ordered newest first:
```bash
curl -s "http://localhost:8787/api/admin/history?page=1" | jq '[.weeks[].weekId]'
```
Expected: weekIds in descending order (e.g. `["2026-W20", "2026-W19", ...]`).

---

## Cleanup After Integration Tests

The local D1 database persists between test runs. To reset to a clean state:

```bash
# Re-apply schema (drops and recreates tables)
pnpm wrangler d1 execute lunch-toi-vet-db --local --file src/worker/shared/db/schema.sql
```

---

## Automated Integration Test Option

For repeatable CI-style integration testing, the `route.test.ts` files in each unit use `createApp().request()` to exercise the Worker in-process with a mock D1 binding. These run as part of `pnpm test` and cover the same scenarios without needing `pnpm dev`.

To run route-level integration tests only:

```bash
pnpm test src/worker/features/get-menu/route.test.ts src/worker/features/upload-menu/route.test.ts
```
