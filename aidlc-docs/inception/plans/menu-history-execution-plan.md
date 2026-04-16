# Execution Plan — Menu History & Editing

## Proposed Workflow

| Stage | Execute? | Rationale |
|---|---|---|
| Workspace Detection | DONE | Brownfield, existing project |
| Reverse Engineering | SKIP | Artifacts already exist from original build |
| Requirements Analysis | DONE | menu-history-requirements.md complete |
| User Stories | SKIP | Simple admin feature, internal tool |
| Workflow Planning | THIS STAGE | Single unit, minimal planning needed |
| Application Design | SKIP | Vertical slice pattern established; new slice fits without redesign |
| Units Generation | SKIP | Single unit of work |
| **Functional Design** | **YES** | New queries, pagination logic, delete flow, editor extraction |
| NFR Requirements | SKIP | Tech stack unchanged; all NFRs inherited |
| NFR Design | SKIP | Patterns established (CF Access, input validation, error handling) |
| Infrastructure Design | MINIMAL (inline in Functional Design) | Only new Hono routes; CF Access already covers `/api/admin/*`; wrangler.toml unchanged |
| **Code Generation** | **YES** | New slice + frontend page + shared editor |
| **Build and Test** | **YES** | Update existing build-and-test docs with new coverage |

## Single Unit: edit-menu

| Component | Type | New / Modified |
|---|---|---|
| `features/edit-menu/route.ts` | Worker route handler | New |
| `features/edit-menu/query.ts` | D1 read (list weeks, get week) | New |
| `features/edit-menu/command.ts` | D1 write/delete | New |
| `index.ts` | Mount new routes | Modified |
| `frontend/history.html` | History page shell | New |
| `frontend/js/history.js` | History page state machine | New |
| `frontend/js/editor.js` | Shared editor (extracted from admin.js) | New (extracted) |
| `frontend/js/admin.js` | Import editor.js instead of inline | Modified |
| `frontend/css/history.css` | Week list + pagination styles | New |

## Estimated Test Coverage
- `edit-menu/query.test.ts` — list pagination, get week
- `edit-menu/command.test.ts` — update (full replace), delete
- `edit-menu/route.test.ts` — all 4 endpoints, auth, validation, error paths
