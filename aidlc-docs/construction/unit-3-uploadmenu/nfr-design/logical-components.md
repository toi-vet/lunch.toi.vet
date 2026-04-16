# Logical Components — Unit 3: UploadMenu

## Component Map

| Logical Component | Location | Responsibility |
|---|---|---|
| Preview Route Handler | `src/worker/features/upload-menu/route.ts` | Validates `ocrText`, calls `parser.ts`, returns `PreviewResponse` — no D1 |
| Save Route Handler | `src/worker/features/upload-menu/route.ts` | Validates `WeekMenu`, calls `command.ts`, returns `SaveMenuResponse` |
| OCR Text Parser | `src/worker/features/upload-menu/parser.ts` | Pure fn: raw OCR text → `ParseResult` |
| D1 Write Command | `src/worker/features/upload-menu/command.ts` | D1 `batch()`: upsert `weeks`, replace `menu_items` |
| Admin Page Shell | `src/frontend/admin.html` | Static HTML with 6 state divs + Tesseract CDN script |
| Admin JS Module | `src/frontend/js/admin.js` | State machine, OCR orchestration, preview rendering, save |
| Admin CSS | `src/frontend/css/admin.css` | Styling for all 6 states, edit table, drop zone |

## Data Flow

```
Browser                              CF Edge              Worker              D1
  │                                     │                    │                │
  │── image selected ──────────────────►│                    │                │
  │   Tesseract.js OCR (local)          │                    │                │
  │   → raw OCR text                    │                    │                │
  │                                     │                    │                │
  │── POST /api/admin/menu/preview ─────►── CF Access OK ───►│                │
  │                                     │   validate input   │                │
  │                                     │   parser.ts()      │                │
  │◄── PreviewResponse (WeekMenu) ──────◄───────────────────◄│                │
  │                                     │                    │                │
  │  admin edits items inline           │                    │                │
  │                                     │                    │                │
  │── POST /api/admin/menu ─────────────►── CF Access OK ───►│                │
  │                                     │   validate input   │                │
  │                                     │   command.ts()     │── db.batch() ─►│
  │                                     │                    │◄── OK ─────────│
  │◄── SaveMenuResponse ────────────────◄───────────────────◄│                │
  │                                     │                    │                │
  │  success state shown                │                    │                │
```

## CF Access Integration Point

CF Access operates at the edge — the Worker sees requests that have already been authenticated. No code change is needed in `route.ts` to enforce authentication; it is guaranteed by the infrastructure layer.

The only code-level requirement: the `securityMiddleware` (Unit 1) must NOT strip or block the `Cf-Access-Jwt-Assertion` header — it currently does not, so no change needed.
