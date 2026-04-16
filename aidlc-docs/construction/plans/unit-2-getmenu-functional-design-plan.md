# Functional Design Plan — Unit 2: GetMenu (Public Menu Display)

## Unit Context
- **Unit**: Unit 2 — GetMenu
- **Requirements**: FR-01 (all), FR-04 (read), NFR-02, NFR-05
- **Files to create**: 5 (route.ts, query.ts, index.html, menu.js, menu.css)
- **Depends on**: Unit 1 (Foundation) — shared types, DB schema, middleware

---

## Plan Steps

- [x] Step 1 — Answer clarifying questions below
- [x] Step 2 — Generate `business-logic-model.md` (week calculation, API flow, data assembly)
- [x] Step 3 — Generate `business-rules.md` (week window rules, null handling, caching, validation)
- [x] Step 4 — Generate `domain-entities.md` (API response shapes, frontend data model)
- [x] Step 5 — Generate `frontend-components.md` (page structure, component hierarchy, interaction flows, accessibility)

---

## Clarifying Questions

---

### Q1: Weekend/After-Hours Behaviour

When a user visits the site on a **Saturday or Sunday** (or on Friday afternoon after lunch), which weeks should the API return?

A) **Show current week + upcoming week** — even on weekends, "current" still refers to the week that just ended (Mon–Fri). Upcoming shows next week if available.
B) **Roll forward on weekends** — on Saturday/Sunday, treat the *coming* Monday's week as "current" and the week after as "upcoming".
C) **Always show two weeks starting from today's ISO week** — purely calendar-based, no special weekend logic.

[Answer]: B

---

### Q2: Upcoming Week Display

When the upcoming week's menu has **not yet been uploaded**, should the page:

A) **Show only the current week** — upcoming week section is hidden entirely when no data exists.
B) **Show a placeholder** — upcoming week section is always visible with a "Menu nog niet beschikbaar" (menu not yet available) message.
C) **Show both always** — same as B, but phrase it differently (your preferred wording via Other).

[Answer]: A

---

### Q3: API Cache-Control

How long should the `GET /api/menu` response be cached at the Cloudflare edge?

A) **1 hour** — fresh enough for a daily menu, reduces D1 reads significantly.
B) **Until midnight** (dynamic `max-age` set to seconds remaining until 00:00 UTC) — guarantees stale data is never shown the next day.
C) **No caching** — always hit D1 (simplest, fine for ~100 users).
D) **15 minutes** — balance between freshness and D1 load.

[Answer]: A

---

### Q4: Price Display Format

Menu prices are stored as floats (e.g. `1.70`). How should they be rendered on the public page?

A) **€ 1,70** — Dutch locale format with comma decimal separator and euro symbol prefix with space.
B) **€1.70** — euro symbol prefix, dot decimal separator (international/CSS-friendly).
C) **1,70** — no euro symbol, Dutch comma format.

[Answer]: B

---

### Q5: Vegetarian Indicator Style

How should vegetarian items be visually indicated on the menu page?

A) **Text badge** — a small `(v)` or `V` text badge next to the item name (no external assets needed).
B) **Leaf emoji** — 🌿 displayed inline next to the item name (no image assets needed).
C) **SVG icon** — an inline SVG leaf/plant icon (self-contained, WCAG compliant).

[Answer]: B

---
