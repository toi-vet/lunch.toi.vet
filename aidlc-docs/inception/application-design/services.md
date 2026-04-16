# Services

## Service Layer in Vertical Slice Architecture

In vertical slice architecture, there is no shared service layer. Business logic lives **inside each feature slice**, co-located with the handler and DB access it needs. This eliminates unnecessary abstraction layers and keeps all code for a feature in one place.

---

## Feature: GetMenu (`src/worker/features/get-menu/`)

All logic for the public menu read feature is contained within this slice:

**Business logic in `route.ts`**:
- Calculate the current and upcoming ISO week IDs from today's date
- Call `query.ts` to fetch both weeks from D1
- Shape the JSON response

**Data access in `query.ts`**:
- SELECT menu items grouped by week and day from D1
- Return typed `WeekMenu` objects

### Flow
```
GET /api/menu
  --> route.ts: calculate weekIds, call query.ts, return response
        --> query.ts: SELECT from D1 → Map<weekId, WeekMenu>
```

---

## Feature: UploadMenu (`src/worker/features/upload-menu/`)

All logic for the admin OCR upload feature is contained within this slice:

**Orchestration in `route.ts`**:
- Validate request body fields and size limits (SECURITY-05)
- Call `parser.ts` with the raw OCR text
- If parse succeeded, call `command.ts` to persist
- If parse failed, return errors to the admin for correction

**Business logic in `parser.ts`**:
- Tokenise OCR text by Dutch day headers
- Extract item name and price per line
- Detect `(v)` → `isVegetarian = true`, strip from name
- Detect special notes (lines without a price)
- Return `ParseResult` (success with `WeekMenu`, or errors)

**Data access in `command.ts`**:
- INSERT OR REPLACE week record in D1
- INSERT menu items with sort order preserved
- Use parameterized queries (SECURITY-05)

### Flow
```
POST /api/admin/menu
  --> route.ts: validate input
        --> parser.ts: parse(ocrText) → ParseResult
        --> command.ts: upsertWeekMenu(weekMenu) → D1 write
```

---

## Shared Cross-Cutting Concerns (`src/worker/shared/`)

These are the only things that live outside feature slices — because they apply to every request, not one feature:

| Concern | File | Applies To |
|---|---|---|
| HTTP security headers | `middleware/security.ts` | Every response |
| Rate limiting | `middleware/security.ts` | Admin routes |
| Global error handling | `middleware/error.ts` | Every route |
| Structured logging | `lib/logger.ts` | All components |
| Shared type definitions | `types.ts` | Both slices |
| D1 schema | `db/schema.sql` | Database setup |

---

## Infrastructure Services (Cloudflare Platform)

| Service | Usage |
|---|---|
| Cloudflare D1 | Menu data persistence |
| Cloudflare Access | Admin route authentication (`/admin`, `/api/admin/*`) |
| Cloudflare Workers Assets | Static frontend file serving |
| Cloudflare Workers Logs | Receives structured log output |
