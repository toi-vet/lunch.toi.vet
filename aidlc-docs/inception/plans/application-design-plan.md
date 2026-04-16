# Application Design Plan

## Design Artifacts to Generate
- [x] components.md — component definitions and responsibilities
- [x] component-methods.md — method signatures and input/output types
- [x] services.md — service definitions and orchestration
- [x] component-dependency.md — dependency relationships and data flow
- [x] application-design.md — consolidated design document

---

## Preliminary Component Identification

Based on requirements, the application has the following high-level components:

**Backend (Cloudflare Worker — TypeScript):**
- Worker entry point / router
- Security middleware (headers, rate limiting, error handling)
- Structured logger
- Menu API handler (public read)
- Admin upload handler (protected write)
- Admin auth guard (middleware)
- D1 Menu Repository (data access layer)
- MenuService (query orchestration: current/upcoming week logic)
- MenuParserService (parses OCR text → structured data, strips (v), extracts prices/days)

**Frontend (Static assets served from Worker):**
- Public menu page (HTML/CSS/JS — displays menu by weekday)
- Admin page (HTML/CSS/JS — file upload, Tesseract.js OCR, review UI, publish)

---

## Design Questions

Please fill in the [Answer]: tags below. These decisions directly shape the component design.

---

### Question 1 — Admin Authentication Mechanism
This was left open in requirements. Which admin auth approach should be used?

A) **Cloudflare Access (Zero Trust)** — CF sits in front of `/admin` routes and handles auth via email/SSO. No auth code written in the Worker at all. Best for production, zero maintenance.
B) **Shared API key** — Admin sends a secret token in the `Authorization: Bearer <token>` header. Token stored as a Worker secret (`wrangler secret`). Simple, suitable for a single-admin internal tool.
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Worker Routing Framework
Should the CF Worker use a routing framework or vanilla fetch handler?

A) **Hono** — lightweight TypeScript-first router built for CF Workers. Excellent middleware support, very popular in the CF ecosystem. Recommended.
B) **Vanilla Worker** — manual `if (url.pathname === ...)` routing. No dependency, total control, more boilerplate.
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Frontend Approach
What should the frontend use?

A) **Vanilla HTML/CSS/JS** — zero build step, no framework. Pages are plain HTML files. Simple and fast to ship.
B) **Preact + HTM** — React-compatible but tiny (~3KB). No build step needed (use via CDN/ESM). Good for the admin review UI which has interactive state.
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — OCR Data Contract
What does the admin frontend send to the Worker after OCR?

A) **Structured JSON** — the browser fully parses the OCR text into a typed JSON object (days, items, prices, is_vegetarian) before sending. The Worker only validates and stores.
B) **Raw OCR text** — the browser sends the raw text string. The Worker runs the parsing logic (strips (v), splits by day, extracts prices). Keeps parsing logic server-side and testable.
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Project File Structure
How should the TypeScript project be structured?

A) **Monorepo with separate frontend/worker packages** — `packages/worker/` and `packages/frontend/`. Clean separation, independent builds.
B) **Single package** — `src/worker/` and `src/frontend/` in one `package.json`. Simpler setup, one `wrangler.toml`.
C) Other (please describe after [Answer]: tag below)

[Answer]: B
