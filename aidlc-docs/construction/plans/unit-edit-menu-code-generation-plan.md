# Code Generation Plan — Unit: edit-menu

## Unit Context
- **Feature**: Admin menu history browsing, editing, and deletion
- **Architecture**: New vertical slice `features/edit-menu/` + shared `editor.js` extraction
- **Dependencies**: Reuses `shared/types.ts`, `shared/middleware/*`, `upload-menu/command.ts` patterns
- **No schema changes**: Existing `weeks` + `menu_items` tables + ON DELETE CASCADE cover all operations

## Steps

- [x] Step 1: Create `src/worker/features/edit-menu/query.ts` — list weeks (paginated) + get single week
- [x] Step 2: Create `src/worker/features/edit-menu/query.test.ts` — unit tests for both queries
- [x] Step 3: Create `src/worker/features/edit-menu/command.ts` — update week (full replace) + delete week
- [x] Step 4: Create `src/worker/features/edit-menu/command.test.ts` — unit tests for update + delete
- [x] Step 5: Create `src/worker/features/edit-menu/route.ts` — 4 Hono handlers (list, get, update, delete)
- [x] Step 6: Create `src/worker/features/edit-menu/route.test.ts` — unit tests for all handlers
- [x] Step 7: Modify `src/worker/index.ts` — mount 4 new routes
- [x] Step 8: Create `src/frontend/js/editor.js` — shared editor module (extracted from admin.js)
- [x] Step 9: Modify `src/frontend/js/admin.js` — import from editor.js, remove extracted functions
- [x] Step 10: Create `src/frontend/history.html` — history page shell
- [x] Step 11: Create `src/frontend/js/history.js` — history state machine (list, edit, save, delete)
- [x] Step 12: Create `src/frontend/css/history.css` — week list + pagination styles
- [x] Step 13: Modify `src/frontend/admin.html` — add "Geschiedenis" link to header
- [x] Step 14: Create `aidlc-docs/construction/unit-edit-menu/code/code-summary.md`

## File Summary

| Step | File | Action |
|---|---|---|
| 1 | `src/worker/features/edit-menu/query.ts` | Create |
| 2 | `src/worker/features/edit-menu/query.test.ts` | Create |
| 3 | `src/worker/features/edit-menu/command.ts` | Create |
| 4 | `src/worker/features/edit-menu/command.test.ts` | Create |
| 5 | `src/worker/features/edit-menu/route.ts` | Create |
| 6 | `src/worker/features/edit-menu/route.test.ts` | Create |
| 7 | `src/worker/index.ts` | Modify |
| 8 | `src/frontend/js/editor.js` | Create |
| 9 | `src/frontend/js/admin.js` | Modify |
| 10 | `src/frontend/history.html` | Create |
| 11 | `src/frontend/js/history.js` | Create |
| 12 | `src/frontend/css/history.css` | Create |
| 13 | `src/frontend/admin.html` | Modify |
| 14 | `aidlc-docs/construction/unit-edit-menu/code/code-summary.md` | Create |
