# Business Logic Model — Unit 1: Foundation

## Overview
The Foundation unit has no application-specific business logic. Its logic is entirely about the request lifecycle, security policy enforcement, and observability. Every HTTP request flows through three sequential phases.

---

## Request Lifecycle Model

```
Incoming Request
      |
      v
[1] Correlation ID Generation
      | - Generate UUID v4 per request
      | - Attach to request context
      | - Used in all log lines for this request
      |
      v
[2] Middleware Chain (Hono, outermost-first)
      |
      +-- ErrorMiddleware (outermost)
      |     Catches any error thrown by inner layers
      |     Logs error with correlationId
      |     Returns generic error response
      |
      +-- SecurityMiddleware
      |     Rate limit check (admin routes only)
      |       IF limit exceeded → return 429 immediately
      |     [Request passes through to handler]
      |     After handler: append security headers to response
      |
      +-- Route Handler (inner)
            GET /api/menu       → GetMenu slice
            POST /api/admin/*   → UploadMenu slice
            Static assets       → Workers Assets
      |
      v
[3] Response
      | Security headers appended by SecurityMiddleware
      | Correlation ID optionally included as X-Request-Id header
      |
      v
Outgoing Response
```

---

## Rate Limiting Logic

**Applies to**: `POST /api/admin/menu` only
**Implementation**: Cloudflare Workers Rate Limiter binding (`RATE_LIMITER`)
**Algorithm**: Sliding window (managed by CF platform)

```
On each POST /api/admin/menu request:
  1. Call RATE_LIMITER.limit({ key: clientIP })
  2. IF success = false:
       Log warn("Rate limit exceeded", { ip: clientIP, correlationId })
       Return 429 { error: "Too many requests" }
  3. ELSE:
       Continue to handler
```

The rate limiter binding is configured in `wrangler.toml` with:
- `limit`: 20
- `period`: 3600 (1 hour)
- `type`: "sliding"

---

## Error Handling Logic

```
On any unhandled error thrown by a route handler:
  1. Catch the Error object
  2. Generate / retrieve correlationId from context
  3. Log error level:
       { timestamp, correlationId, level: "error", message: error.message, stack: error.stack }
  4. Determine response status:
       HTTPException (Hono) → use its status code
       Any other Error     → 500
  5. Return JSON response:
       { error: "An unexpected error occurred", requestId: correlationId }
       (NO stack trace, NO internal details in response body)
```

---

## Logging Logic

```
Per request:
  correlationId = crypto.randomUUID()  // UUID v4

Log entry shape (JSON, one line):
{
  "timestamp": "<ISO 8601>",
  "correlationId": "<uuid-v4>",
  "level": "info" | "warn" | "error" | "debug",
  "message": "<string>",
  ...meta  // optional extra fields, NO secrets/tokens/PII
}

Log sink: console.log() → captured by Cloudflare Workers Logs
```

**Mandatory log points**:
- Request received: `info` — method, pathname, correlationId
- Rate limit exceeded: `warn` — correlationId, ip (hashed if PII concern)
- Unhandled error: `error` — correlationId, message, stack
- Request completed: `info` — correlationId, status, duration
