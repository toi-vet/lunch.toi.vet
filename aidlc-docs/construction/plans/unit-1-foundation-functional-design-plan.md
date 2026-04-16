# Functional Design Plan — Unit 1: Foundation

## Steps
- [x] Analyze unit context (unit-of-work.md, unit-of-work-story-map.md)
- [x] Identify questions requiring user input
- [x] Generate business-logic-model.md
- [x] Generate business-rules.md
- [x] Generate domain-entities.md

---

## Design Questions

Please fill in the [Answer]: tags below.

---

### Question 1 — Tesseract.js CDN Source
The admin page loads Tesseract.js from a CDN. The Content-Security-Policy must explicitly allow this domain.
Which CDN should be used?

A) `cdnjs.cloudflare.com` — Cloudflare's own CDN (consistent with the CF ecosystem)
B) `cdn.jsdelivr.net` — jsDelivr, widely trusted and fast
C) `unpkg.com` — npm package CDN, most commonly used in Tesseract.js docs
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Admin Upload Rate Limit
How many menu uploads should be allowed per IP address within a 1-hour window before the endpoint returns `429 Too Many Requests`?

A) 10 uploads per hour (generous — allows repeated testing/corrections)
B) 5 uploads per hour (moderate — unlikely to be hit in normal use)
C) 20 uploads per hour (very generous — effectively just a DoS guard)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 3 — Correlation ID Format
What format should be used for request correlation IDs in log output?

A) UUID v4 (e.g. `550e8400-e29b-41d4-a716-446655440000`) — standard, collision-proof
B) Short alphanumeric (e.g. `a3f9k2`) — more readable in logs, tiny collision risk
C) Other (please describe after [Answer]: tag below)

[Answer]: A
