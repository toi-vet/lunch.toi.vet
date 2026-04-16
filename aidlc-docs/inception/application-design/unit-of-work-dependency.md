# Unit of Work Dependencies

## Dependency Matrix

| Unit | Depends On | Can Start After |
|---|---|---|
| Unit 1: Foundation | Nothing | Immediately |
| Unit 2: GetMenu | Unit 1 | Unit 1 complete |
| Unit 3: UploadMenu | Unit 1 | Unit 1 complete |

**Unit 2 and Unit 3 are independent of each other** — they can be developed in any order once Unit 1 is done.

---

## Build Order

```
Unit 1: Foundation
  |
  +-- Unit 2: GetMenu (sequential after Unit 1)
  |
  +-- Unit 3: UploadMenu (sequential after Unit 2, or parallel if multiple developers)
```

For a single developer: **Unit 1 → Unit 2 → Unit 3**

---

## Dependency Detail

### Unit 1 → Unit 2
Unit 2 requires from Unit 1:
- `src/worker/index.ts` — to register the `GET /api/menu` route
- `src/worker/shared/types.ts` — `Env`, `WeekMenu`, `DayMenu`, `MenuItem` types
- `src/worker/shared/lib/logger.ts` — Logger instance
- `src/worker/shared/db/schema.sql` — `weeks` and `menu_items` tables must exist in D1
- `wrangler.toml` — D1 binding (`DB`) must be configured
- `package.json` — Hono and dev dependencies installed

### Unit 1 → Unit 3
Unit 3 requires from Unit 1:
- Everything Unit 2 requires (same list above)
- Additionally: `SecurityMiddleware` rate limiting applied to `POST /api/admin/menu`

### Unit 2 ↔ Unit 3 (No dependency)
- `get-menu/` and `upload-menu/` share no code and have no runtime dependency on each other
- They share the D1 tables (`weeks`, `menu_items`) but access them independently

---

## Integration Points

| Integration Point | Unit 1 Provides | Unit 2/3 Consumes |
|---|---|---|
| Hono app | `createApp()` in `index.ts` | Route registration via `app.get()` / `app.post()` |
| Shared types | `types.ts` exports | `WeekMenu`, `MenuItem`, `Env`, `ParseResult` |
| D1 schema | `schema.sql` tables | SELECT (Unit 2), INSERT/REPLACE (Unit 3) |
| Logger | `createLogger()` | Per-request Logger instance |
| Middleware | `SecurityMiddleware`, `ErrorMiddleware` | Applied globally — Units 2/3 inherit automatically |
| wrangler.toml | D1 binding `DB`, assets config | Worker can access `env.DB` in handlers |
