# Business Rules — Unit 2: GetMenu

## BR-01: Weekend Roll-Forward
- On **Saturday** (UTC dayOfWeek = 6) or **Sunday** (UTC dayOfWeek = 0), the "current" week is the **upcoming Monday's ISO week**, not the week that just ended.
- This ensures users visiting on weekends always see the coming week's menu.
- The reference date used for week calculation is shifted forward to the next Monday.

## BR-02: ISO Week ID Format
- Week IDs follow the pattern `YYYY-WNN` where NN is zero-padded to 2 digits.
- ISO week numbering: week 1 is the week containing the first Thursday of the year; Monday is the first day of the week.
- Example: Monday 2026-03-30 → `2026-W14`; Saturday 2026-04-04 → roll forward → `2026-W15`

## BR-03: Null Semantics for Missing Weeks
- If no rows exist in `menu_items` for `currentWeekId`, `currentWeek` in the response is `null` (not an empty WeekMenu).
- If no rows exist for `upcomingWeekId`, `upcomingWeek` is `null`.
- The frontend hides the upcoming-week section entirely when `upcomingWeek === null` (Q2: A).

## BR-04: Day Ordering
- Days MUST be returned in canonical order: maandag → dinsdag → woensdag → donderdag → vrijdag.
- Days with zero items AND zero notes are omitted from the `days` array.
- Item ordering within a day follows `sort_order ASC` (preserves OCR line order from upload).

## BR-05: Cache-Control Header
- `GET /api/menu` MUST include: `Cache-Control: public, max-age=3600, s-maxage=3600`
- `s-maxage=3600` instructs the Cloudflare edge to cache for 1 hour.
- The `Vary` header MUST NOT include `Cookie` (public response, no personalisation).

## BR-06: Day Notes vs. Menu Items
- The `notes` column on `menu_items` stores per-day notes (e.g. "No Waste Friday", "Appel catering").
- Notes are collected per day and returned in `DayMenu.notes[]`.
- A row with a non-null `notes` value contributes to the day's notes list regardless of its own `name`/`price`.
- Notes are deduplicated per day (same string appears at most once).

## BR-07: Price Display
- Prices are stored as `REAL` (e.g. `1.7`).
- The API returns prices as JavaScript `number` (e.g. `1.7`).
- The frontend formats prices as **€1.70** using `price.toFixed(2)` with a `€` prefix (no space).
- Zero price (`0.00`) is rendered as `€0.00` (not hidden).

## BR-08: Vegetarian Indicator
- Items with `isVegetarian: true` display a **🌿 emoji** immediately before the item name.
- The emoji MUST be wrapped in a `<span>` with `aria-label="vegetarisch"` and `role="img"` for WCAG compliance.
- Example: `<span role="img" aria-label="vegetarisch">🌿</span> Groenteschotel`

## BR-09: Week Date Range Display
- The week date range (e.g. "30 Maart – 03 April") is derived from `weekStartDate` and `weekEndDate`.
- Month names are in Dutch: Januari, Februari, Maart, April, Mei, Juni, Juli, Augustus, September, Oktober, November, December.
- Format: `{startDay} {startMonth} – {endDay} {endMonth}` (include year only if start and end are in different years).
- Separator is an en-dash (–), not a hyphen (-).

## BR-10: Error Handling (Frontend)
- Network/fetch failure → display error message: "Kon het menu niet laden. Probeer het later opnieuw." (Dutch)
- `currentWeek === null` → display: "Geen menu beschikbaar voor deze week."
- These states are exclusive: show either error, empty-state, or menu content — never a mix.

## BR-11: No Authentication Required
- `GET /api/menu` is explicitly public — no `Authorization` header checked.
- The route must NOT be protected by Cloudflare Access (CF Access only covers `/admin` and `/api/admin/*`).

## BR-12: Input Validation
- `GET /api/menu` accepts no query parameters; any parameters are silently ignored.
- No request body expected or read.
