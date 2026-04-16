# NFR Requirements Plan — Unit 1: Foundation

## Steps
- [x] Analyze functional design artifacts
- [x] Assess all NFR categories (most settled from requirements + security extension)
- [x] Identify open toolchain decisions requiring user input
- [x] Generate nfr-requirements.md
- [x] Generate tech-stack-decisions.md

## Pre-assessed NFRs (no questions needed)
- **Performance**: < 2s page load, ~100 users — met by CF edge network, no custom tuning needed
- **Availability**: CF Workers 99.9%+ SLA — no custom HA infrastructure needed
- **Scalability**: CF Workers scales automatically — no configuration needed for target scale
- **Security**: Fully specified by security baseline extension (SECURITY-01 through SECURITY-15)
- **Error handling**: Designed in functional design (ErrorMiddleware, fail-closed, generic responses)
- **Logging**: Designed in functional design (structured JSON, UUID v4 correlation ID)

---

## Open Questions — Toolchain Decisions

Please fill in the [Answer]: tags below.

---

### Question 1 — Test Runner
Which test runner should be used for the TypeScript Worker code?

A) **Vitest** — the standard for CF Workers TypeScript projects; has a `cloudflare-vitest-environment` for testing Workers with real D1/KV bindings locally
B) **Jest** — more widely known, but requires more configuration for CF Workers
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Linter and Formatter
Which tool should handle linting and code formatting?

A) **Biome** — single tool for both lint + format, very fast, minimal config, growing CF community adoption
B) **ESLint + Prettier** — industry standard pair, more rules available, more configuration
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — CI Deployment Trigger
When should the CI/CD pipeline automatically deploy to Cloudflare?

A) **Push to `main` branch** — every merge triggers a deploy (continuous deployment)
B) **Tagged releases only** — deploy only on `git tag` (e.g. `v1.0.0`), giving manual control
C) Other (please describe after [Answer]: tag below)

[Answer]: B
