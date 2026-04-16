# Domain Entities — Unit 3: UploadMenu

## Shared Types (from Unit 1 — reused without changes)

`WeekMenu`, `DayMenu`, `MenuItem`, `DayOfWeek`, `DAY_ORDER`, `ParseResult`, `ParseError` — all defined in `src/worker/shared/types.ts`.

---

## API Request / Response Types

### POST /api/admin/menu/preview

**Request body**:
```typescript
interface PreviewRequest {
  ocrText: string;   // raw Tesseract.js output — max 50 000 chars (BR-U13)
}
```

**Response body (200)**:
```typescript
interface PreviewResponse {
  weekMenu: WeekMenu;          // parsed result (weekId may be null if date not found)
  parseErrors: ParseError[];   // non-blocking issues (e.g. unrecognised lines)
}
```

**Response body (422 — parse failed completely)**:
```typescript
interface ParseFailedResponse {
  error: string;       // e.g. "No day sections found in OCR text"
  parseErrors: ParseError[];
}
```

---

### POST /api/admin/menu

**Request body**:
```typescript
interface SaveMenuRequest {
  weekMenu: WeekMenu;   // admin-edited version of the preview result
}
```

**Response body (200)**:
```typescript
interface SaveMenuResponse {
  weekId: string;         // e.g. "2026-W14"
  weekStartDate: string;  // e.g. "2026-03-30"
  weekEndDate: string;    // e.g. "2026-04-03"
  itemCount: number;      // number of menu_items rows inserted
}
```

---

## Internal Parser Types

```typescript
// Intermediate representation during line-by-line parsing
interface DaySection {
  day: DayOfWeek;
  lines: string[];   // raw lines within the day section (before item/note classification)
}

// Parser context (stateful during parse pass)
interface ParseContext {
  currentDay: DayOfWeek | null;
  dayLines: Map<DayOfWeek, string[]>;
  dateLine: string | null;
  errors: ParseError[];
}
```

---

## D1 Write Shape (command.ts)

```typescript
// Row inserted into menu_items for a regular menu item
interface MenuItemInsertRow {
  week_id: string;
  day: string;         // DayOfWeek
  name: string;        // (v) already stripped
  price: number;       // REAL
  is_vegetarian: number; // 0 | 1
  notes: string | null;  // null for regular items
  sort_order: number;
  created_at: string;  // ISO timestamp
}

// Row inserted for a day note (BR-U09)
// name='', price=0, notes=noteText
```

---

## Frontend State Model (admin.js)

```javascript
// Application state — one of six exclusive states
const AppState = {
  IDLE: 'idle',
  PROCESSING: 'processing',  // Tesseract.js running
  PREVIEW: 'preview',        // parsed data shown for editing
  SAVING: 'saving',          // POST /api/admin/menu in flight
  SUCCESS: 'success',
  ERROR: 'error',
};

// Preview/edit data held in memory
// {
//   weekId: string | null,
//   weekStartDate: string,
//   weekEndDate: string,
//   days: Array<{
//     day: DayOfWeek,
//     items: Array<{ name: string, price: number, isVegetarian: boolean }>,
//     notes: string[]
//   }>,
//   parseErrors: Array<{ line: number, rawText: string, reason: string }>
// }
```

---

## Dutch Month Mapping (constant — parser.ts and admin.js)

```typescript
const DUTCH_MONTH_NAMES: Record<string, number> = {
  'Januari': 1, 'Februari': 2, 'Maart': 3, 'April': 4,
  'Mei': 5, 'Juni': 6, 'Juli': 7, 'Augustus': 8,
  'September': 9, 'Oktober': 10, 'November': 11, 'December': 12,
};
// Case-insensitive lookup used during date line parsing
```
