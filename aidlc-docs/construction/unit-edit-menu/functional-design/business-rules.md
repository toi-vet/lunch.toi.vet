# Business Rules — Unit: edit-menu

## Validation Rules

| ID | Rule | Enforcement |
|---|---|---|
| BR-E01 | `weekId` path param must match `/^\d{4}-W\d{2}$/` | route.ts — 400 on mismatch |
| BR-E02 | Body `weekMenu.weekId` must equal the path `weekId` | route.ts — 400 on mismatch |
| BR-E03 | WeekMenu body validation (same as upload-menu): days non-empty; each item: name non-empty, price 0–99.99, isVegetarian boolean | route.ts — 400 on failure |
| BR-E04 | Week must exist before GET / PUT / DELETE | query.ts / command.ts — 404 on miss |
| BR-E05 | `page` query param defaults to 1; negative or non-integer values are clamped to 1 | query.ts |
| BR-E06 | List page size is fixed at 10 | query.ts constant |
| BR-E07 | Only non-note rows are counted toward `itemCount` in the list (rows where `name != ''`) | query.ts |

## Delete Semantics

| ID | Rule |
|---|---|
| BR-E08 | Deleting a week deletes all its `menu_items` rows via `ON DELETE CASCADE` (already in schema) |
| BR-E09 | Delete is irreversible — no soft delete, no recycle bin |
| BR-E10 | Frontend shows a native `confirm()` dialog before DELETE is issued |

## Update Semantics

| ID | Rule |
|---|---|
| BR-E11 | Update performs a full replace: all existing `menu_items` for the week are deleted, then new rows inserted (same as upload-menu BR-U03) |
| BR-E12 | The `weeks.created_at` field is NOT updated on edit — it records original upload time |
| BR-E13 | `sort_order` is re-derived from the admin-edited row order (0-indexed per day) |

## Editor Rules (frontend)

| ID | Rule |
|---|---|
| BR-E14 | The week list is preserved in memory when entering edit view; returning to list does not re-fetch |
| BR-E15 | A success flash message is shown for 3 seconds after a successful save, then auto-dismissed |
| BR-E16 | If the page query param is absent or 0, page 1 is used |
| BR-E17 | `nameImpliesVegetarian` auto-checks vegetarian box on name input; never auto-unchecks |
