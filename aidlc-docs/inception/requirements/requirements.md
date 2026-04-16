# Requirements Document

## Intent Analysis

- **User Request**: Build a web application called `lunch.toi.vet` that displays weekly lunch menus for internal company employees. Menus are uploaded as photos by an admin, processed client-side using OCR in the browser, and the extracted structured data is stored and displayed to users.
- **Request Type**: New Project (Greenfield)
- **Request Clarity**: Clear — well-defined purpose, specific technology constraints
- **Scope**: System-wide — full web application (frontend + backend + database)
- **Complexity**: Moderate — OCR extraction, admin/public split, Cloudflare-native stack

---

## Functional Requirements

### FR-01: Public Menu Display
- The web application is accessible to all internal employees without login
- Displays the **current week's** lunch menu and the **upcoming week's** menu (if available)
- Menus are organized by weekday: Maandag, Dinsdag, Woensdag, Donderdag, Vrijdag
- Each day shows: item name(s), price(s) in euros, and vegetarian indicator where applicable
- Vegetarian items are visually distinguished (e.g. a leaf icon or "V" badge)
- Displays the date range for the displayed week (e.g. "30 Maart t/m 03 April")
- Special notes per day are preserved (e.g. "No Waste Friday", "Appel catering")
- Content language: Dutch

### FR-02: Client-Side OCR Menu Import (Admin)
- Admin navigates to a protected admin area
- Admin selects or drags-and-drops a weekly menu photo (PNG/JPG)
- The image is processed **locally in the browser** using a JavaScript OCR library (Tesseract.js or equivalent)
- The frontend extracts structured data: date range, days, items, prices, and vegetarian flags
- Items containing `(v)` in their name are parsed as vegetarian; the `(v)` suffix is stripped from the display name and stored as a boolean `is_vegetarian` flag
- Admin reviews the extracted data (including vegetarian markings) before confirming
- On confirmation, the structured data is sent to the backend Worker API for storage

### FR-03: Admin Authentication
- Admin area and all mutating API endpoints are protected by authentication
- Public (read-only) endpoints require no authentication
- **Admin auth mechanism**: to be decided during Application Design
  - **Recommended option A**: Cloudflare Access (Zero Trust) — no custom auth code, CF-native, SSO via email/identity provider
  - **Recommended option B**: Shared API key in `Authorization` header — simpler, suitable for a single-admin internal tool
- Public view endpoints are explicitly marked and require no auth

### FR-04: Menu Data Persistence
- Extracted menu data is stored in **Cloudflare D1** (SQLite)
- Data model stores: week identifier (year + week number), day of week, item name, price, `is_vegetarian` boolean, category/notes
- Full menu history is retained in the database for future analysis
- The API returns current week + upcoming week menus for the public display

### FR-05: Admin Menu History View (optional — low priority)
- Admin can view previously stored menus (for verification or re-processing)
- This is a stretch goal, not required for initial release

---

## Non-Functional Requirements

### NFR-01: Platform / Technology Stack
- **Runtime**: Cloudflare Workers (TypeScript)
- **Frontend**: Static assets served via Cloudflare Workers Assets or Cloudflare Pages
- **Database**: Cloudflare D1 (SQLite)
- **Language**: TypeScript/JavaScript throughout
- No external cloud infrastructure (AWS, Azure, GCP) — Cloudflare-only

### NFR-02: Performance
- Target scale: ~100 internal users
- Menu page load: < 2 seconds on standard connection (aided by CF edge caching)
- OCR processing is client-side — no server-side inference latency

### NFR-03: Security (Security Baseline Extension ENABLED)
The following security rules apply as blocking constraints:

| Rule | Applicability | Requirement |
|---|---|---|
| SECURITY-01 | N/A | No custom data stores outside CF D1; D1 handles encryption |
| SECURITY-02 | N/A | No custom load balancers/API gateways — CF handles this |
| SECURITY-03 | Applicable | Structured logging in the Worker with correlation IDs; no PII/secrets in logs |
| SECURITY-04 | Applicable | HTTP security headers on all responses (CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy) |
| SECURITY-05 | Applicable | Input validation on all Worker API endpoints (type, length, format) |
| SECURITY-06 | Applicable | CF Worker D1 binding uses least-privilege; no wildcard permissions |
| SECURITY-07 | N/A | Network config managed by Cloudflare infrastructure |
| SECURITY-08 | Applicable | Admin endpoints require auth; public endpoints explicitly marked; CORS restricted to app origin |
| SECURITY-09 | Applicable | Production errors return generic messages; no stack traces exposed |
| SECURITY-10 | Applicable | Lock file (package-lock.json or bun.lockb) committed; vulnerability scanning in CI |
| SECURITY-11 | Applicable | Rate limiting on admin/upload endpoints |
| SECURITY-12 | Applicable (admin auth) | Admin credentials/tokens follow secure management; no hardcoded secrets |
| SECURITY-13 | Applicable | Uploaded images validated before OCR processing; SRI on any external CDN scripts |
| SECURITY-14 | Applicable | Log retention configured; alerting on repeated auth failures |
| SECURITY-15 | Applicable | Global error handler in Worker; fail-closed on errors; resources cleaned up |

### NFR-04: Maintainability
- TypeScript strict mode for type safety
- Admin and public API routes cleanly separated
- OCR parsing logic isolated in a dedicated module (testable independently)
- Menu data access layer abstracted from route handlers

### NFR-05: Accessibility
- Public menu page meets WCAG 2.1 AA minimum (semantic HTML, sufficient contrast)

---

## Technical Architecture Overview

```
Browser (Viewer)
  |-- GET /                    --> Public menu page (HTML/CSS/JS)
  |-- GET /api/menu            --> JSON: current + upcoming week menus

Browser (Admin)
  |-- GET /admin               --> Admin page (protected by auth)
  |-- [Local] Tesseract.js OCR on uploaded image
  |-- POST /api/admin/menu     --> JSON: structured menu data --> CF Worker --> D1

Cloudflare Worker (TypeScript)
  |-- Serves static assets (frontend)
  |-- GET /api/menu            --> Query D1, return current + next week
  |-- POST /api/admin/menu     --> Validate auth, validate input, write to D1
  |-- Global error handler
  |-- Security headers middleware

Cloudflare D1 (SQLite)
  |-- Table: menus (week_id, day, item_name, price, notes, created_at)
  |-- Full history retained
```

---

## Open Decisions (to resolve in Application Design)

| Decision | Options | Recommendation |
|---|---|---|
| Admin auth mechanism | CF Access (Zero Trust) vs. shared API key | CF Access for production-grade; API key for simplicity |
| OCR library | Tesseract.js vs. browser-native APIs | Tesseract.js (most mature, handles Dutch text) |
| Frontend framework | Vanilla HTML/JS vs. lightweight framework (Preact, etc.) | Vanilla or Preact (keep bundle small for CF Workers) |

---

## Success Criteria

1. Employees can visit the site and see the current and upcoming week's lunch menu without logging in
2. An admin can upload a menu photo, review the OCR-extracted data, and publish it in under 2 minutes
3. Menu history is stored and queryable in D1
4. All SECURITY rules marked "Applicable" above are compliant in the final implementation
5. The application runs entirely on Cloudflare infrastructure with no external dependencies
