# Domain Entities — Unit: edit-menu

## Reused Types (from shared/types.ts — no changes)

`WeekMenu`, `DayMenu`, `MenuItem`, `DayOfWeek`, `DAY_ORDER`

---

## New API Types

### GET /api/admin/history

**Query params**: `?page=N` (default 1)

**Response (200)**:
```typescript
interface HistoryListResponse {
  weeks: WeekSummary[];
  total: number;        // total weeks in DB
  page: number;         // current page (1-based)
  hasMore: boolean;     // whether another page exists
}

interface WeekSummary {
  weekId: string;       // e.g. "2026-W14"
  weekStart: string;    // e.g. "2026-03-30"
  weekEnd: string;      // e.g. "2026-04-03"
  itemCount: number;    // non-note menu items
}
```

---

### GET /api/admin/history/:weekId

**Response (200)**:
```typescript
// Returns WeekMenu (same shape as public GET /api/menu currentWeek)
interface GetWeekResponse {
  weekMenu: WeekMenu;
}
```

**Response (404)**:
```typescript
interface NotFoundResponse { error: string; }
```

---

### PUT /api/admin/history/:weekId

**Request body**:
```typescript
interface UpdateWeekRequest {
  weekMenu: WeekMenu;
}
```

**Response (200)**:
```typescript
interface UpdateWeekResponse {
  weekId: string;
  weekStartDate: string;
  weekEndDate: string;
  itemCount: number;
}
```

---

### DELETE /api/admin/history/:weekId

**Response (200)**:
```typescript
interface DeleteWeekResponse {
  weekId: string;
  deleted: true;
}
```

---

## Frontend State Model — history.js

```javascript
const HistoryState = {
  LIST: 'list',
  LOADING_WEEK: 'loading-week',  // fetching a week for editing
  EDITING: 'editing',
  SAVING: 'saving',
  DELETING: 'deleting',          // DELETE in-flight
};

// In-memory app state
let appState = {
  status: HistoryState.LIST,
  weeks: [],           // WeekSummary[] loaded so far
  page: 1,
  hasMore: false,
  total: 0,
  editingWeek: null,   // WeekMenu currently in editor
};
```

---

## D1 Read Shape — query.ts

```typescript
// Row returned by list query
interface WeekListRow {
  week_id: string;
  week_start: string;
  week_end: string;
  item_count: number;
}

// Row returned by get-week items query (same as upload-menu query.ts)
interface MenuItemRow {
  day: string;
  name: string;
  price: number;
  is_vegetarian: number;  // 0 | 1
  notes: string | null;
  sort_order: number;
}
```
