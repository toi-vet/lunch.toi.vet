# Unit of Work — Requirements Map

> Note: User Stories stage was skipped. This document maps functional requirements (FR) and
> non-functional requirements (NFR) from requirements.md to their implementing unit.

---

## Requirements → Unit Mapping

| Requirement | Description | Unit |
|---|---|---|
| FR-01 | Public menu display (current + upcoming week, by day, with prices) | Unit 2: GetMenu |
| FR-01 | Vegetarian indicator (badge/icon for `isVegetarian` items) | Unit 2: GetMenu |
| FR-01 | Week date range displayed | Unit 2: GetMenu |
| FR-01 | Special notes per day preserved | Unit 2: GetMenu |
| FR-02 | Admin navigates to protected upload page | Unit 3: UploadMenu |
| FR-02 | File upload / drag-and-drop for menu image | Unit 3: UploadMenu |
| FR-02 | Tesseract.js OCR runs client-side in browser | Unit 3: UploadMenu |
| FR-02 | Raw OCR text shown to admin for review | Unit 3: UploadMenu |
| FR-02 | Admin confirms → structured data sent to Worker | Unit 3: UploadMenu |
| FR-02 | `(v)` stripped from name, `isVegetarian` flag set | Unit 3: UploadMenu |
| FR-03 | Admin area protected (Cloudflare Access) | Unit 1: Foundation (wrangler.toml / CF config) |
| FR-03 | Public endpoints explicitly unauthenticated | Unit 1: Foundation (WorkerApp routing) |
| FR-04 | Menu data stored in Cloudflare D1 | Unit 1: Foundation (schema) + Unit 3 (write) |
| FR-04 | Full history retained | Unit 1: Foundation (schema — no DELETE) |
| FR-04 | API returns current + upcoming week | Unit 2: GetMenu |
| FR-05 | Admin menu history view (low priority / stretch) | Unit 3: UploadMenu (stretch goal) |
| NFR-01 | Cloudflare Workers + D1 + Assets only | Unit 1: Foundation |
| NFR-01 | TypeScript throughout | Unit 1: Foundation |
| NFR-02 | < 2s page load, ~100 users | Unit 1 (CF edge) + Unit 2 (caching headers) |
| NFR-03 | HTTP security headers (SECURITY-04) | Unit 1: SecurityMiddleware |
| NFR-03 | Structured logging with correlation ID (SECURITY-03) | Unit 1: Logger |
| NFR-03 | Global error handler, generic errors (SECURITY-09/15) | Unit 1: ErrorMiddleware |
| NFR-03 | Input validation on upload endpoint (SECURITY-05) | Unit 3: UploadMenu Route |
| NFR-03 | Rate limiting on admin endpoint (SECURITY-11) | Unit 1: SecurityMiddleware |
| NFR-03 | Parameterized D1 queries (SECURITY-05) | Unit 2: query.ts + Unit 3: command.ts |
| NFR-03 | CORS restricted to app origin (SECURITY-08) | Unit 1: SecurityMiddleware |
| NFR-03 | Lock file + vulnerability scan in CI (SECURITY-10) | Unit 1: CI/CD pipeline |
| NFR-03 | SRI on Tesseract.js CDN import (SECURITY-13) | Unit 3: admin.html |
| NFR-04 | TypeScript strict mode | Unit 1: tsconfig.json |
| NFR-04 | OCR parsing logic isolated and testable | Unit 3: parser.ts (pure function) |
| NFR-05 | WCAG 2.1 AA minimum on public page | Unit 2: index.html + menu.css |

---

## Unit Summary

| Unit | Requirements Covered | Files |
|---|---|---|
| Unit 1: Foundation | FR-03, FR-04 (schema), NFR-01, NFR-03 (cross-cutting), NFR-04 | 9 files |
| Unit 2: GetMenu | FR-01 (all), FR-04 (read), NFR-02, NFR-05 | 5 files |
| Unit 3: UploadMenu | FR-02 (all), FR-04 (write), FR-05 (stretch), NFR-03 (upload-specific) | 6 files |
