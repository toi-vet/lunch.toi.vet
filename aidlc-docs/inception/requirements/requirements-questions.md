# Requirements Clarification Questions

Please answer the following questions to help clarify the requirements.
Fill in the letter choice after each [Answer]: tag.
If none of the options match, choose the last "Other" option and describe your preference after the tag.

---

## Question 1
What is the primary purpose of this application?

A) Display daily/weekly lunch menus for a company or organization (read-only, informational)
B) Allow users to order lunch from displayed menus (interactive ordering system)
C) Manage and publish lunch menus (admin tool for menu management)
D) Full-featured platform: menu management + display + ordering
E) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 2
Who are the primary users of this application?

A) Employees of a single company (internal tool)
B) Multiple organizations/companies (multi-tenant SaaS)
C) General public (open to anyone)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 3
What is the expected deployment target?

A) Web application (browser-based)
B) Mobile application (iOS/Android)
C) Both web and mobile
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 4
What technology stack do you prefer or require?

A) JavaScript/TypeScript (React, Vue, Angular, Next.js, etc.)
B) Java/Kotlin (Spring Boot, Quarkus, etc.)
C) Python (Django, FastAPI, Flask, etc.)
D) No preference — let AI-DLC recommend based on requirements
E) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 5
Does the application need a backend/API, or is it purely a frontend?

A) Frontend only (static site, no server-side logic)
B) Frontend + lightweight backend/API
C) Full-stack with database persistence
D) Other (please describe after [Answer]: tag below)

[Answer]: B, i'd like it to be full CloudFlare Workers

---

## Question 6
Will the application need user authentication/login?

A) No authentication needed (public, anonymous access)
B) Simple authentication (login/logout, role-based access)
C) Enterprise authentication (SSO, LDAP, OAuth, SAML)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 7
How should menus be sourced/managed?

A) Manually entered via an admin interface
B) Imported from an external system or API
C) Generated/suggested by AI based on dietary rules
D) Combination (manual + external source)
E) Other (please describe after [Answer]: tag below)

[Answer]: E: i'd like to give the frontend the menu picture and then extract the menu with OCR. Look at the examples for how the menu looks.

---

## Question 8
What is the intended scale and performance requirement?

A) Small scale — single location, up to ~100 users
B) Medium scale — multiple locations, up to ~1,000 users
C) Large scale — enterprise-wide, 1,000+ users
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Extension Questions

## Question 9 — Security Extension
Should security extension rules be enforced for this project?

A) Yes — enforce all SECURITY rules as blocking constraints (recommended for production-grade applications)
B) No — skip all SECURITY rules (suitable for PoCs, prototypes, and experimental projects)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 10 — Property-Based Testing Extension
Should property-based testing (PBT) rules be enforced for this project?

A) Yes — enforce all PBT rules as blocking constraints (recommended for projects with business logic, data transformations, or stateful components)
B) Partial — enforce PBT rules only for pure functions and serialization round-trips
C) No — skip all PBT rules (suitable for simple CRUD applications or thin integration layers)
D) Other (please describe after [Answer]: tag below)

[Answer]: C
