# Requirements — Menu History & Editing Feature

## Intent Analysis

- **User Request**: Add an admin feature to browse all uploaded menus by week, edit any week's items for corrections, and delete weeks.
- **Request Type**: New Feature (promotion of FR-05 stretch goal to full feature)
- **Request Clarity**: Clear — purpose, navigation, editing model, and volume all confirmed via Q&A
- **Scope**: Multiple components — new feature slice (backend), new frontend page, shared editor logic
- **Complexity**: Moderate — new API endpoints, pagination, delete flow, editor reuse

---

## Functional Requirements

### FR-H01: History Page — Separate Page
- A new page at `/admin/history` is accessible to authenticated admins
- The admin header on `/admin` includes a link to `/admin/history`
- The history page header includes a back-link to `/admin`

### FR-H02: Week List with Pagination
- The history page displays all stored weeks, newest first
- Each week entry shows: week ID, date range (e.g. "30 Maart – 03 April"), item count
- Pagination uses a **"Load more"** button (not numbered pages)
- Page size: 10 weeks per load
- When no more weeks exist, the "Load more" button is hidden

### FR-H03: Open Week for Editing
- Clicking a week entry loads that week's full menu into the same inline editor used on the upload page
- The editor shows all days with editable item name, price, vegetarian checkbox, delete-row, add-row, and notes textarea — identical to the upload preview editor
- The week date range is shown above the editor

### FR-H04: Save Edits
- A "Opslaan" (Save) button submits the edited week back to the API
- The API performs a full replace for that week (same behaviour as the upload save: DELETE existing items, INSERT new ones)
- On success: show a confirmation message and return to the week list
- On error: show an inline error message; the editor remains open

### FR-H05: Delete Week
- Each week entry in the list has a "Verwijderen" (Delete) button
- Clicking delete shows a confirmation prompt before proceeding
- On confirmation: the week and all its items are permanently deleted from D1
- On success: the week is removed from the list
- On error: show an inline error message

### FR-H06: Navigation State
- The browser back button returns to the week list from the edit view (URL or in-page state)
- In-page state machine is acceptable (no full page navigation required)

---

## Non-Functional Requirements

### NFR-H01: Tech Stack
- Same stack as existing: Cloudflare Worker (TypeScript/Hono), D1, vanilla JS frontend
- No new dependencies

### NFR-H02: Security
- `/admin/history` and all `/api/admin/history/*` endpoints are protected by Cloudflare Access (same as `/admin` and `/api/admin/*`)
- DELETE endpoint requires the same auth as PUT/POST
- Input validation on weekId path parameter (must match `^\d{4}-W\d{2}$`)

### NFR-H03: Pagination
- Pagination via `LIMIT` + `OFFSET` on D1 `weeks` table (ordered by `week_id DESC`)
- API accepts `?page=N` (default 1, page size 10)

### NFR-H04: Architecture
- New vertical slice: `src/worker/features/edit-menu/` (list, get, update, delete)
- Shared editor logic extracted from `admin.js` into a shared `editor.js` module (reused by both `admin.js` and `history.js`)
- No changes to existing slices (get-menu, upload-menu) or D1 schema

---

## New API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/admin/history` | CF Access | List weeks, paginated (`?page=N`), newest first |
| `GET` | `/api/admin/history/:weekId` | CF Access | Full menu for a specific week |
| `PUT` | `/api/admin/history/:weekId` | CF Access | Full replace of a week's menu |
| `DELETE` | `/api/admin/history/:weekId` | CF Access | Delete a week and all its items |

---

## New Frontend Assets

| File | Description |
|---|---|
| `src/frontend/history.html` | History page shell |
| `src/frontend/js/history.js` | Week list, load more, edit/save/delete state machine |
| `src/frontend/js/editor.js` | Shared inline editor (extracted from admin.js) |
| `src/frontend/css/history.css` | History-specific styles (week list, pagination) |

---

## Success Criteria

1. Admin can navigate to `/admin/history` and see a paginated list of all stored weeks
2. Admin can open any week, edit item names/prices/vegetarian flags, and save — the updated menu is immediately reflected
3. Admin can delete a week after confirming the prompt
4. "Load more" correctly loads the next page of weeks
5. All endpoints are protected by Cloudflare Access
6. No changes to the public menu display or the upload flow
