# Component Methods

> Note: Detailed business rules and logic are defined in Functional Design (Construction phase, per-unit).
> This document captures method signatures, purpose, and input/output types.

---

## Shared Types (`src/worker/shared/types.ts`)

```typescript
interface Env {
  DB: D1Database
  ENVIRONMENT: string   // "production" | "development"
}

interface WeekMenu {
  weekId: string          // "2026-W14"
  weekStartDate: string   // "2026-03-30"
  weekEndDate: string     // "2026-04-03"
  days: DayMenu[]
}

interface DayMenu {
  day: DayOfWeek
  items: MenuItem[]
  notes: string[]         // "No Waste Friday", "Appel catering", etc.
}

type DayOfWeek = 'maandag' | 'dinsdag' | 'woensdag' | 'donderdag' | 'vrijdag'

interface MenuItem {
  name: string            // display name, (v) already stripped
  price: number           // euros e.g. 1.70
  isVegetarian: boolean
}

interface ParseResult {
  success: boolean
  weekMenu?: WeekMenu
  errors?: ParseError[]
}

interface ParseError {
  line: number
  rawText: string
  reason: string
}
```

---

## Slice: GetMenu

### `src/worker/features/get-menu/route.ts`

```typescript
// Hono route handler — GET /api/menu
export async function getMenuRoute(c: Context<{ Bindings: Env }>): Promise<Response>
// Returns: Response with body { currentWeek: WeekMenu | null, upcomingWeek: WeekMenu | null }

// Calculate ISO week ID string from a date
export function getWeekId(date: Date): string
// e.g. new Date('2026-03-30') → "2026-W14"
```

### `src/worker/features/get-menu/query.ts`

```typescript
// Fetch menus for given week IDs from D1
export async function getWeekMenus(
  db: D1Database,
  weekIds: string[]
): Promise<Map<string, WeekMenu>>
```

---

## Slice: UploadMenu

### `src/worker/features/upload-menu/route.ts`

```typescript
// Hono route handler — POST /api/admin/menu
export async function uploadMenuRoute(c: Context<{ Bindings: Env }>): Promise<Response>
// Request body: { ocrText: string, weekStartDate: string, weekEndDate: string }
// Returns: Response with body { success: true } | { success: false, errors: ParseError[] }
```

### `src/worker/features/upload-menu/parser.ts`

```typescript
// Parse raw OCR text into a structured WeekMenu
export function parseOcrText(
  ocrText: string,
  weekStartDate: string,
  weekEndDate: string
): ParseResult
```

### `src/worker/features/upload-menu/command.ts`

```typescript
// Upsert a full week menu into D1 (replaces existing week if present)
export async function upsertWeekMenu(
  db: D1Database,
  weekMenu: WeekMenu
): Promise<void>
```

---

## Shared: WorkerApp (`src/worker/index.ts`)

```typescript
export function createApp(env: Env): Hono

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response>
}
```

---

## Shared: Middleware

### `src/worker/shared/middleware/security.ts`

```typescript
export function securityHeaders(): MiddlewareHandler
export function rateLimit(maxRequests: number, windowMs: number): MiddlewareHandler
```

### `src/worker/shared/middleware/error.ts`

```typescript
export function errorHandler(): MiddlewareHandler
```

---

## Shared: Logger (`src/worker/shared/lib/logger.ts`)

```typescript
export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void
  info(message: string, meta?: Record<string, unknown>): void
  warn(message: string, meta?: Record<string, unknown>): void
  error(message: string, error?: unknown, meta?: Record<string, unknown>): void
}

export function createLogger(correlationId: string): Logger
```
