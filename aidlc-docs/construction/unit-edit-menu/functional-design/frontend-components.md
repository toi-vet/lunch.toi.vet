# Frontend Components — Unit: edit-menu

## Component Hierarchy

```
history.html
└── main#app
    ├── #list-state          (default visible)
    │   ├── #weeks-list      (ul — week summary rows)
    │   │   └── .week-row    (li — one per week, includes delete btn)
    │   ├── #load-more-btn   (hidden when hasMore=false)
    │   ├── #list-empty      (hidden unless total=0)
    │   └── #list-error      (hidden unless list fetch fails)
    ├── #loading-week-state  (spinner while fetching week for edit)
    ├── #editing-state       (editor — reuses day-section components)
    │   ├── #edit-week-info  (week date range heading)
    │   ├── #edit-errors-banner (parse/save errors)
    │   ├── #days-editor     (day-section cards from editor.js)
    │   └── .edit-actions    (Back + Save buttons)
    └── #saving-state        (spinner while PUT in flight)
```

---

## Component: #list-state

**Purpose**: Display paginated list of all stored weeks.

**Initial render**: Fetch `GET /api/admin/history?page=1` on `DOMContentLoaded`.

**Week row (`.week-row`)**:
- Week label: `Week {weekId} · {weekStart formatted} – {weekEnd formatted}`
- Item count: `{itemCount} items`
- Edit button: `Bewerken` → triggers `loadWeekForEditing(weekId)`
- Delete button: `Verwijderen` → triggers `confirmDeleteWeek(weekId, rowElement)`

**Load more button (`#load-more-btn`)**:
- Visible only when `hasMore === true`
- On click: fetch `?page=appState.page+1`, append rows, update `hasMore`
- Shows loading text while in flight; re-enabled on completion

**Success flash** (`#list-success-flash`):
- Shown after a successful save; auto-dismissed after 3 seconds

---

## Component: #editing-state

**Purpose**: Full inline editor for a single historical week.

**Populated by**: `renderPreview(weekMenu)` — same function used by `admin.js`, moved to `editor.js`.

**Sub-components** (all from `editor.js`):
- `renderDaySection(dayMenu)` → `.day-section` card with editable table
- `renderItemRow(item)` → `<tr>` with name input, price input, veg checkbox, delete btn
- `collectEditedMenu(weekMeta)` → collects and validates DOM state → returns `WeekMenu | null`

**Edit actions bar**:
- `← Terug` button: calls `showState('list')` (list data preserved, no re-fetch)
- `Opslaan` button: calls `saveEditedWeek()`

**Save flow**:
```
saveEditedWeek():
  1. weekMenu = collectEditedMenu(appState.editingWeek)
  2. if null → show validation errors (already marked by collectEditedMenu)
  3. showState('saving')
  4. PUT /api/admin/history/:weekId { weekMenu }
  5. on success → showState('list'), update matching week row in appState.weeks, show success flash
  6. on error   → showState('editing'), show #edit-errors-banner with error message
```

---

## Component: editor.js (shared module)

Exports extracted from `admin.js`:

```javascript
export function nameImpliesVegetarian(name)  // → boolean
export function renderDaySection(dayMenu)    // → HTMLElement (.day-section)
export function renderItemRow(item)          // → HTMLElement (tr)
export function collectEditedMenu(weekMeta)  // → WeekMenu | null
export function escapeHtml(s)               // → string
```

`admin.js` updated:
- Remove the 5 functions above
- Add `import { ... } from './editor.js'`

---

## State Transitions

| From | Event | To | Side Effect |
|---|---|---|---|
| `list` | DOMContentLoaded | `list` (loading) | fetch page 1 |
| `list` | week row clicked | `loading-week` | fetch GET /history/:weekId |
| `loading-week` | fetch success | `editing` | render day-section editor |
| `loading-week` | fetch error | `list` | show #list-error |
| `editing` | Back clicked | `list` | no fetch; list data in memory |
| `editing` | Save clicked (valid) | `saving` | PUT in flight |
| `editing` | Save clicked (invalid) | `editing` | inline validation errors |
| `saving` | PUT success | `list` | update week row, show flash |
| `saving` | PUT error | `editing` | show error banner |
| `list` | Delete confirmed | `list` (in-place) | DELETE, remove row from DOM |

---

## API Integration Points

| Component | Endpoint | Method |
|---|---|---|
| list-state init + load more | `/api/admin/history?page=N` | GET |
| week row edit button | `/api/admin/history/:weekId` | GET |
| save button | `/api/admin/history/:weekId` | PUT |
| delete button (post-confirm) | `/api/admin/history/:weekId` | DELETE |
