# Code Summary — Unit: edit-menu

## Created Files

| File | Description |
|---|---|
| `src/worker/features/edit-menu/query.ts` | `listWeeks` (paginated, batch query) + `getWeek` (reconstruct WeekMenu from rows) |
| `src/worker/features/edit-menu/query.test.ts` | 11 tests covering list pagination, hasMore, clamping, getWeek assembly, deduplication, null on 404 |
| `src/worker/features/edit-menu/command.ts` | `updateWeekMenu` (UPDATE weeks + DELETE + INSERT batch) + `deleteWeek` (single DELETE) |
| `src/worker/features/edit-menu/command.test.ts` | 6 tests: batch call count, UPDATE not INSERT, full replace, veg flag, note rows, delete run |
| `src/worker/features/edit-menu/route.ts` | 4 Hono handlers: list, get, update, delete — with validation, 404 guards, weekId mismatch check |
| `src/worker/features/edit-menu/route.test.ts` | 14 tests: all handlers, 400/404/200 paths, mismatch check, missing body |
| `src/frontend/js/editor.js` | Shared editor module: `nameImpliesVegetarian`, `escapeHtml`, `renderItemRow`, `renderDaySection`, `collectEditedMenu` |
| `src/frontend/history.html` | History page shell: list-state, loading-week-state, editing-state, saving-state |
| `src/frontend/js/history.js` | Full state machine: paginated list, load more, open/edit/save week, delete with confirm, success flash |
| `src/frontend/css/history.css` | Week list cards, load-more, flash/error messages, delete button, mobile layout |
| `aidlc-docs/construction/unit-edit-menu/code/code-summary.md` | This file |

## Modified Files

| File | Change |
|---|---|
| `src/worker/index.ts` | Added 4 new route mounts for `/api/admin/history` |
| `src/frontend/js/admin.js` | Imports 5 functions from `editor.js`; local definitions removed; `collectEditedMenu` replaced with thin wrapper `collectEditedMenuFromState` |
| `src/frontend/admin.html` | Added "Geschiedenis" nav link to history page |
| `src/frontend/css/admin.css` | Added `.header-nav` flex container for multi-link header |

## Test Count

| File | Tests |
|---|---|
| `query.test.ts` | 11 |
| `command.test.ts` | 6 |
| `route.test.ts` | 14 |
| **Total (this unit)** | **31** |
