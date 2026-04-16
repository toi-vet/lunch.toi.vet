# Security Test Instructions — lunch.toi.vet

## Overview

Security tests verify compliance with the enabled **Security Baseline** extension rules (SECURITY-01 through SECURITY-15). These tests are in addition to security-focused unit tests already embedded in the unit test suite.

---

## Rule Coverage Summary

| Rule | Test Method | Location |
|---|---|---|
| SECURITY-01: Encryption at rest/transit | CF D1 managed encryption — verify config | Manual / CF Dashboard |
| SECURITY-02: Access logging | CF Workers Logpush — verify wrangler.toml | Manual / CF Dashboard |
| SECURITY-03: Structured logging | Unit tests (`logger.test.ts`) | `pnpm test` |
| SECURITY-04: HTTP security headers | Unit tests (`security.test.ts`) + header scan | `pnpm test` + curl |
| SECURITY-05: Input validation | Unit tests (`route.test.ts`) + manual boundary tests | `pnpm test` + manual |
| SECURITY-06: Least privilege | `wrangler.toml` D1 binding review | Manual |
| SECURITY-07: Network config | CF managed — Workers runs in CF edge network | N/A (managed) |
| SECURITY-08: Access control | Unit tests (`route.test.ts`) + CF Access config | `pnpm test` + CF Dashboard |
| SECURITY-09: Error hardening | Unit tests (`error.test.ts`) + manual probing | `pnpm test` + manual |
| SECURITY-10: Supply chain | `pnpm audit` + lock file check | `pnpm audit` |
| SECURITY-11: Rate limiting | Unit tests (`security.test.ts`) | `pnpm test` |
| SECURITY-12: Credential management | No user auth — CF Access handles admin auth | N/A (CF Access) |
| SECURITY-13: SRI for CDN scripts | Manual inspection of `admin.html` | Manual |
| SECURITY-14: Alerting/monitoring | CF Workers Analytics + Logpush setup | CF Dashboard |
| SECURITY-15: Exception handling | Unit tests (`error.test.ts`) | `pnpm test` |

---

## Step 1 — Dependency Vulnerability Scan (SECURITY-10)

```bash
pnpm audit
```

Expected: `0 vulnerabilities found`. If vulnerabilities are reported:
1. Review severity — `critical` or `high` must be resolved before deploy
2. Run `pnpm audit --fix` for auto-fixable issues
3. For unfixable issues, document the exception with justification

Also verify the lock file is committed:
```bash
git status pnpm-lock.yaml
```
Expected: `pnpm-lock.yaml` is tracked and up to date.

---

## Step 2 — Security Header Verification (SECURITY-04)

Start the local dev server (`pnpm dev`), then:

```bash
# Check all 5 required headers on public endpoint
curl -sI http://localhost:8787/api/menu | grep -E \
  "Content-Security-Policy|Strict-Transport-Security|X-Content-Type-Options|X-Frame-Options|Referrer-Policy"
```

Expected output (all 5 present):
```
content-security-policy: default-src 'self'; ...
strict-transport-security: max-age=31536000; includeSubDomains
x-content-type-options: nosniff
x-frame-options: DENY
referrer-policy: strict-origin-when-cross-origin
```

Verify HSTS `max-age` is at least `31536000`.

---

## Step 3 — Input Validation Boundary Tests (SECURITY-05)

**OCR text size limit** (BR-U13 — 50 000 char limit):
```bash
# Generate a 50001-char string and POST it
python3 -c "print('A' * 50001)" | \
  jq -Rs '{ocrText: .}' | \
  curl -s -X POST http://localhost:8787/api/admin/menu/preview \
    -H "Content-Type: application/json" -d @- | jq .
```
Expected: `400` with a validation error message.

**SQL injection probe on menu save** — parameterized queries mean this should be safely handled:
```bash
curl -s -X POST http://localhost:8787/api/admin/menu \
  -H "Content-Type: application/json" \
  -d '{
    "weekId": "2026-W15",
    "dateRange": "test",
    "days": [{
      "day": "maandag",
      "items": [{"name": "Robert'\''); DROP TABLE weeks;--", "price": 5.00, "isVegetarian": false}],
      "notes": []
    }]
  }' | jq .
```
Expected: `200` save succeeds (name stored literally) OR `400` validation error — in both cases D1 is NOT affected beyond the intended write. Verify via `GET /api/menu` that the response is valid JSON.

---

## Step 4 — Error Response Hardening (SECURITY-09)

Probe for stack trace / internal path disclosure:

```bash
# Malformed Content-Type
curl -s -X POST http://localhost:8787/api/admin/menu \
  -H "Content-Type: text/plain" \
  -d 'not json' | jq .

# Deeply nested JSON (potential parser DoS)
python3 -c "
import json
d = {}
n = d
for i in range(100):
    n['x'] = {}
    n = n['x']
print(json.dumps(d))
" | curl -s -X POST http://localhost:8787/api/admin/menu \
  -H "Content-Type: application/json" -d @- | jq .
```

Expected for both: response body contains NO:
- File paths (e.g., `/src/worker/...`)
- Stack trace lines
- Framework internals (`hono`, `workerd`, etc.)
- Database error details

---

## Step 5 — SRI Hash Verification (SECURITY-13)

Inspect `src/frontend/admin.html` for the Tesseract.js `<script>` tag:

```bash
grep -n "integrity" src/frontend/admin.html
```

Expected: An `integrity="sha384-..."` attribute is present on the Tesseract.js `<script>` tag.

**If the TODO placeholder is still present** (generate actual SRI hash before deploying):
```bash
# Generate SRI hash for the specific Tesseract.js CDN URL in admin.html
# Replace <VERSION> with the actual version used in admin.html
curl -sL https://cdn.jsdelivr.net/npm/tesseract.js@<VERSION>/dist/tesseract.min.js \
  | openssl dgst -sha384 -binary | openssl base64 -A | \
  sed 's/^/sha384-/'
```

Update `admin.html` with the generated hash before production deployment.

---

## Step 6 — CF Access Protection Verification (SECURITY-08)

**Local dev**: CF Access is not active locally — admin endpoints are accessible without auth. This is expected behavior for local development.

**Production verification** (post-deploy):
1. Navigate to `https://lunch.toi.vet/admin.html` without a CF Access session cookie
2. Expected: Redirected to CF Access login page (not the admin page)
3. After authentication: Admin page loads correctly

Verify in **Cloudflare Zero Trust dashboard** → Access → Applications:
- Application covers `lunch.toi.vet/admin.html` and `lunch.toi.vet/api/admin/*`
- Policy requires membership in the correct email group or identity provider group

---

## Step 7 — Rate Limit Verification (SECURITY-11)

```bash
# Send 12 rapid POST requests to admin endpoint (threshold is 10/minute per wrangler.toml)
for i in $(seq 1 12); do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8787/api/admin/menu \
    -H "Content-Type: application/json" -d '{"weekId":"test"}')
  echo "Request $i: $STATUS"
done
```

Expected: Requests 1–10 return `400` (invalid body), requests 11–12 return `429` (rate limited).

---

## Step 8 — Encryption and Logging (SECURITY-01, SECURITY-02, SECURITY-03)

These are configuration-level checks verified in the Cloudflare dashboard post-deployment:

**SECURITY-01 — D1 encryption at rest**:
- CF D1 uses AES-256 encryption at rest by default — verify in CF Dashboard → D1 → database details
- All traffic uses HTTPS (CF Workers only serve over TLS) — no additional config needed

**SECURITY-02 — Access logging**:
- Enable CF Workers Logpush in CF Dashboard → Analytics & Logs → Logpush
- Route to R2, Datadog, or another log destination
- Minimum retention: 90 days (SECURITY-14)

**SECURITY-03 — Structured logging**:
- Verified by `logger.test.ts` unit tests (correlationId, JSON shape, no PII)
- In production, Worker logs are available via CF Dashboard → Workers → Logs (real-time) and via Logpush

---

## Security Test Pass Criteria

All of the following must be true before production deployment:

- [ ] `pnpm audit` reports 0 critical/high vulnerabilities
- [ ] All 5 HTTP security headers present on every response
- [ ] Oversized OCR input (> 50 000 chars) returns `400`
- [ ] SQL injection probe does not corrupt D1 or expose internal errors
- [ ] Error responses contain no stack traces or internal paths
- [ ] `integrity` attribute present on Tesseract.js `<script>` tag (not a TODO placeholder)
- [ ] CF Access policy configured and verified in CF Zero Trust dashboard
- [ ] Rate limiting returns `429` after threshold on admin endpoints
- [ ] D1 encryption at rest confirmed in CF Dashboard
- [ ] Logpush configured with 90-day minimum retention
