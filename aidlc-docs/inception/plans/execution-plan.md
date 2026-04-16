# Execution Plan

## Detailed Analysis Summary

### Change Impact Assessment
- **User-facing changes**: Yes — new web application with public menu display and admin upload UI
- **Structural changes**: Yes — full new system: CF Worker API + frontend + D1 database
- **Data model changes**: Yes — new D1 schema for menus, items, vegetarian flags
- **API changes**: Yes — new REST API endpoints (GET /api/menu, POST /api/admin/menu)
- **NFR impact**: Yes — security baseline extension enabled (15 rules); rate limiting; structured logging

### Risk Assessment
- **Risk Level**: Low-Medium
- **Rationale**: Cloudflare Workers is well-understood; main unknown is Tesseract.js OCR accuracy on Dutch menu photos
- **Mitigation**: Admin review step before publish allows human correction of OCR errors
- **Rollback Complexity**: Easy — stateless CF Workers, D1 migrations are reversible
- **Testing Complexity**: Moderate — OCR parsing logic needs careful unit testing; security headers testable via integration tests

---

## Workflow Visualization

### Execution Plan Diagram

```
INCEPTION PHASE
  [x] Workspace Detection     COMPLETED
  [ ] Reverse Engineering     SKIPPED (Greenfield)
  [x] Requirements Analysis   COMPLETED
  [ ] User Stories            SKIPPED (simple scope, clear user types)
  [x] Workflow Planning       IN PROGRESS
  [ ] Application Design      EXECUTE
  [ ] Units Generation        EXECUTE

CONSTRUCTION PHASE (per unit x3)
  [ ] Functional Design       EXECUTE (per unit)
  [ ] NFR Requirements        EXECUTE (per unit)
  [ ] NFR Design              EXECUTE (per unit)
  [ ] Infrastructure Design   EXECUTE (per unit)
  [ ] Code Generation         EXECUTE (per unit)
  [ ] Build and Test          EXECUTE (after all units)

OPERATIONS PHASE
  [ ] Operations              PLACEHOLDER
```

### Mermaid Diagram

```mermaid
flowchart TD
    Start(["User Request"])

    subgraph INCEPTION["INCEPTION PHASE"]
        WD["Workspace Detection<br/><b>COMPLETED</b>"]
        RE["Reverse Engineering<br/><b>SKIPPED</b>"]
        RA["Requirements Analysis<br/><b>COMPLETED</b>"]
        US["User Stories<br/><b>SKIPPED</b>"]
        WP["Workflow Planning<br/><b>IN PROGRESS</b>"]
        AD["Application Design<br/><b>EXECUTE</b>"]
        UG["Units Generation<br/><b>EXECUTE</b>"]
    end

    subgraph CONSTRUCTION["CONSTRUCTION PHASE"]
        FD["Functional Design<br/><b>EXECUTE per unit</b>"]
        NFRA["NFR Requirements<br/><b>EXECUTE per unit</b>"]
        NFRD["NFR Design<br/><b>EXECUTE per unit</b>"]
        ID["Infrastructure Design<br/><b>EXECUTE per unit</b>"]
        CG["Code Generation<br/><b>EXECUTE per unit</b>"]
        BT["Build and Test<br/><b>EXECUTE</b>"]
    end

    subgraph OPERATIONS["OPERATIONS PHASE"]
        OPS["Operations<br/><b>PLACEHOLDER</b>"]
    end

    Start --> WD
    WD --> RA
    RA --> WP
    WP --> AD
    AD --> UG
    UG --> FD
    FD --> NFRA
    NFRA --> NFRD
    NFRD --> ID
    ID --> CG
    CG -->|"Next Unit"| FD
    CG --> BT
    BT -.-> OPS
    BT --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RE fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style US fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style AD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style UG fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style FD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style ID fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style CG fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style OPS fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style INCEPTION fill:#BBDEFB,stroke:#1565C0,stroke-width:3px,color:#000
    style CONSTRUCTION fill:#C8E6C9,stroke:#2E7D32,stroke-width:3px,color:#000
    style OPERATIONS fill:#FFF59D,stroke:#F57F17,stroke-width:3px,color:#000
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000

    linkStyle default stroke:#333,stroke-width:2px
```

---

## Phases to Execute

### INCEPTION PHASE
- [x] Workspace Detection — COMPLETED
- [x] Reverse Engineering — SKIPPED (Greenfield, no existing code)
- [x] Requirements Analysis — COMPLETED
- [ ] User Stories — SKIPPED
  - **Rationale**: Simple internal tool, two clear user types (viewer/admin) already captured in requirements. Stories would add ceremony without value here.
- [x] Workflow Planning — IN PROGRESS
- [ ] Application Design — EXECUTE
  - **Rationale**: New components needed (CF Worker, frontend SPA, D1 schema). Admin auth mechanism and frontend framework decisions still open. Component responsibilities and API contracts need definition before coding.
- [ ] Units Generation — EXECUTE
  - **Rationale**: System naturally decomposes into 3 independent units (Foundation, Public Display, Admin+OCR). Defining units enables focused per-unit design and generation.

### CONSTRUCTION PHASE (per-unit loop x3)

**Unit 1 — Foundation: Project setup, D1 schema, CF Worker scaffold, security middleware**
- [ ] Functional Design — EXECUTE: D1 schema (menus table, vegetarian flag), Worker entry point, routing
- [ ] NFR Requirements — EXECUTE: Security baseline rules mapped to implementation requirements
- [ ] NFR Design — EXECUTE: Security headers middleware, structured logger, error handler design
- [ ] Infrastructure Design — EXECUTE: CF Worker bindings, D1 setup, wrangler.toml config, CI/CD pipeline
- [ ] Code Generation — EXECUTE

**Unit 2 — Public Menu Display: GET /api/menu + frontend**
- [ ] Functional Design — EXECUTE: API response shape, frontend HTML/CSS/JS, day/item rendering, vegetarian badge
- [ ] NFR Requirements — EXECUTE: Caching strategy, CORS policy, response validation
- [ ] NFR Design — EXECUTE: Cache-Control headers, CF edge caching, CSP policy for frontend
- [ ] Infrastructure Design — EXECUTE: Static asset serving via Workers Assets
- [ ] Code Generation — EXECUTE

**Unit 3 — Admin + OCR: Admin auth, upload UI, Tesseract.js, POST /api/admin/menu**
- [ ] Functional Design — EXECUTE: OCR flow, parsing logic (strip (v), extract prices), admin review UI, API endpoint
- [ ] NFR Requirements — EXECUTE: Rate limiting on upload endpoint, auth mechanism finalization, input validation rules
- [ ] NFR Design — EXECUTE: Auth guard middleware, file size limits, Tesseract.js integration pattern
- [ ] Infrastructure Design — EXECUTE: Admin auth (CF Access or API key), Worker route protection
- [ ] Code Generation — EXECUTE

**After all units:**
- [ ] Build and Test — EXECUTE: Build instructions, unit tests, integration tests, security header verification

### OPERATIONS PHASE
- [ ] Operations — PLACEHOLDER

---

## Success Criteria
- **Primary Goal**: Employees can view this week's and next week's lunch menu at lunch.toi.vet without logging in
- **Key Deliverables**:
  - Public menu page (read-only, no auth)
  - Admin upload page (auth-protected, OCR-powered)
  - CF Worker API (TypeScript, security-hardened)
  - CF D1 database with full menu history
  - CI/CD pipeline with dependency scanning
- **Quality Gates**:
  - All applicable SECURITY rules (SECURITY-03 through SECURITY-15) compliant in final code
  - OCR parsing correctly identifies vegetarian items (strips `(v)`, sets flag)
  - Admin review step works before publishing
  - All endpoints return correct HTTP security headers
