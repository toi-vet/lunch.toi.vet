# Domain Entities — Unit 2: GetMenu

## Shared Types (from Unit 1 — `src/worker/shared/types.ts`)

Unit 2 uses `WeekMenu`, `DayMenu`, `MenuItem`, `DayOfWeek`, `DAY_ORDER` as defined in Unit 1.
No changes to shared types are needed.

---

## API Response Type

```typescript
// GET /api/menu response body
interface MenuApiResponse {
  currentWeek: WeekMenu | null;
  upcomingWeek: WeekMenu | null;
}
```

---

## D1 Row Type (read — internal to query.ts)

```typescript
// Shape of a row returned by the D1 SELECT query
interface MenuItemRow {
  week_id: string;       // e.g. "2026-W14"
  day: string;           // "maandag" | "dinsdag" | ...
  name: string;          // item display name
  price: number;         // stored as REAL
  is_vegetarian: number; // 0 or 1 (SQLite boolean)
  notes: string | null;  // day-level note, or null
  sort_order: number;
  week_start: string;    // "YYYY-MM-DD"
  week_end: string;      // "YYYY-MM-DD"
}
```

---

## Frontend State Model (internal to `menu.js`)

```javascript
// Application state — one of three exclusive states
const state = {
  status: 'loading' | 'error' | 'ok',
  currentWeek: WeekMenu | null,   // null when status !== 'ok'
  upcomingWeek: WeekMenu | null,  // null when status !== 'ok' or no data
};

// WeekMenu (mirrors TypeScript interface — plain JS objects from JSON.parse)
// {
//   weekId: string,
//   weekStartDate: string,
//   weekEndDate: string,
//   days: Array<{
//     day: string,
//     items: Array<{ name: string, price: number, isVegetarian: boolean }>,
//     notes: string[]
//   }>
// }
```

---

## Dutch Month Names (constant — used in frontend)

```javascript
const DUTCH_MONTHS = [
  'Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni',
  'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December'
];
// Usage: DUTCH_MONTHS[new Date(weekStartDate).getUTCMonth()]
```

---

## Week Window Calculation Inputs/Outputs

```typescript
// route.ts
function getWeekId(date: Date): string
// Input:  any UTC Date
// Output: ISO week string e.g. "2026-W14"

function getWeekWindow(now: Date): { currentWeekId: string; upcomingWeekId: string }
// Input:  current UTC Date
// Output: the two week IDs to query, with weekend roll-forward applied
```

---

## D1 Query Input/Output

```typescript
// query.ts
async function getWeekMenus(
  db: D1Database,
  weekIds: string[]       // ["2026-W14", "2026-W15"]
): Promise<Map<string, WeekMenu>>
// Output: Map keyed by weekId; absent entry = no data for that week
```
