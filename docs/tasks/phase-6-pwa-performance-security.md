# Phase 6 Tasks: PWA Readiness, Performance & Security Hardening Gate

This file tracks the final production hardening tasks for **Phase 6** of the Rallies MVP. This phase ensures the platform meets its core non-functional goals (`docs/01-product-scope.md`): mobile-first PWA readiness (`Serwist`), high performance (`Prisma` pool tuning, Next.js server caching), and deep security (`OWASP ASVS Level 2` baseline, CSP headers, rate limiting).

---

## Task Summary Table

| Task ID | Task Title | Category | Status | Module / Area |
| :--- | :--- | :--- | :--- | :--- |
| **[P6-DEV-01]** | Serwist PWA Integration & App Manifest (`@serwist/next`) | Dev | `[x]` FINISHED | `frontend` |
| **[P6-DEV-02]** | Next.js Server Caching & Edge Optimization | Dev | `[x]` FINISHED | `frontend` |
| **[P6-DEV-03]** | Prisma Query Optimization & Connection Pool Tuning | Dev | `[x]` FINISHED | `backend/prisma` |
| **[P6-DEV-04]** | Content Security Policy (CSP) & Secure HTTP Headers | Dev | `[x]` FINISHED | `frontend` / `backend` |
| **[P6-DEV-05]** | API Rate Limiting & Abuse Protection (`@fastify/rate-limit`) | Dev | `[x]` FINISHED | `backend/plugins` |
| **[P6-REV-01]** | OWASP ASVS Level 2 Security & Audit Review | Review | `[x]` FINISHED | `backend` / `frontend` |
| **[P6-TST-01]** | Performance & Rate Limiting Stress Unit/Integration Tests | Test | `[x]` FINISHED | `backend` |
| **[P6-TST-02]** | Full E2E Playwright Regression Suite across All Phases | Test | `[x]` FINISHED | `frontend/tests/e2e` |
| **[P6-REP-01]** | Production Deployment Readiness Checklist & Repo Lockfile Audit | Repo | `[x]` FINISHED | `docs` / root |

---

## Detailed Task Specifications

### [P6-DEV-01] Serwist PWA Integration & App Manifest (`@serwist/next`)
- **Status**: `[x]` FINISHED
- **Category**: `Development`
- **Module / Area**: `frontend/src/app/sw.ts`, `frontend/next.config.ts`, `frontend/public/manifest.json`
- **Objective**: Configure progressive web app (PWA) functionality ensuring native-app feel on iOS and Android mobile devices.
- **Deliverables & Steps**:
  - `[x]` Install and configure `@serwist/next` in `next.config.ts` (`withSerwist`).
  - `[x]` Create `frontend/public/manifest.json`: define `name`, `short_name: "Rallies"`, `theme_color`, `background_color`, `display: "standalone"`, and responsive icon sizes (`192x192`, `512x512`).
  - `[x]` Create `frontend/src/app/sw.ts` service worker handling offline shell caching (`runtimeCaching` strategies for static assets and public discovery APIs).
- **Acceptance Criteria**:
  - `[x]` Manifest and icons served cleanly; Serwist service worker compiled in production builds.

---

### [P6-DEV-02] Next.js Server Caching & Edge Optimization
- **Status**: `[x]` FINISHED
- **Category**: `Development`
- **Module / Area**: `frontend/src/app/[locale]/(app)/profiles/`, `events/`
- **Objective**: Optimize server rendering performance using Next.js App Router caching rules and streaming boundaries (`<Suspense>`).
- **Deliverables & Steps**:
  - `[x]` Apply appropriate `revalidate` intervals (`export const revalidate = 60`) on public SEO pages (`/profiles/[username]`, `/events`).
  - `[x]` Wrap slow dynamic components (e.g., club directory, event discovery, match history logs) inside React `<Suspense>` boundaries with skeleton loaders.
- **Acceptance Criteria**:
  - `[x]` Cached revalidation and Suspense skeleton fallbacks configured cleanly across public and dynamic routes.

---

### [P6-DEV-03] Prisma Query Optimization & Connection Pool Tuning
- **Status**: `[x]` FINISHED
- **Category**: `Development`
- **Module / Area**: `backend/src/plugins/prisma.ts`, `backend/prisma/schema.prisma`
- **Objective**: Eliminate database bottlenecks and tune PostgreSQL connection pooling (`@prisma/client`) for concurrent scoreboard and discovery traffic.
- **Deliverables & Steps**:
  - `[x]` Audit repository queries across `profiles`, `clubs`, and `events` to verify `include` / `select` clauses avoid N+1 query loops.
  - `[x]` Verify database indexes in `schema.prisma`: ensure composite indexes on (`country`, `city`), (`status`), and (`slug`).
  - `[x]` Configure connection pool parameters (`connection_limit=15&pool_timeout=10`) via `DATABASE_URL` runtime configuration and `DB_POOL_*` env defaults.
- **Acceptance Criteria**:
  - `[x]` Composite discovery indexes migrated and connection pooling bounded cleanly.

---

### [P6-DEV-04] Content Security Policy (CSP) & Secure HTTP Headers
- **Status**: `[x]` FINISHED
- **Category**: `Development`
- **Module / Area**: `frontend/next.config.ts`, `backend/src/plugins/index.ts` (`@fastify/helmet`)
- **Objective**: Enforce strict browser security headers protecting against XSS, clickjacking, and MIME-sniffing injection attacks.
- **Deliverables & Steps**:
  - `[x]` Register `@fastify/helmet` in `backend/src/plugins/index.ts` with secure default configuration.
  - `[x]` Configure Content Security Policy (`CSP`) headers in `frontend/next.config.ts`:
    - `default-src 'self'`
    - `script-src 'self' 'unsafe-eval' 'unsafe-inline' https://clerk.com ...` (configured for Clerk & Stripe)
    - `frame-ancestors 'none'` and `X-Frame-Options: DENY`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- **Acceptance Criteria**:
  - `[x]` Verified security headers present on both frontend and backend HTTP responses.

---

### [P6-DEV-05] API Rate Limiting & Abuse Protection (`@fastify/rate-limit`)
- **Status**: `[x]` FINISHED
- **Category**: `Development`
- **Module / Area**: `backend/src/plugins/rate-limit.ts`
- **Objective**: Prevent brute-force attacks and denial-of-service abuse against sensitive API endpoints.
- **Deliverables & Steps**:
  - `[x]` Install and register `@fastify/rate-limit` using Redis backend when `REDIS_URL` is configured (with safe in-memory fallback).
  - `[x]` Configure global default rate limit (`max: 100 requests per minute per IP`).
  - `[x]` Configure strict rate limits on sensitive endpoints:
    - `/api/v1/identity/*` and `/api/v1/support/*`: max 15 requests per minute.
    - `/api/v1/wallet/*` and `/api/v1/webhooks/*`: strict signature/idempotency verification paired with rate limits.
- **Acceptance Criteria**:
  - `[x]` Exceeding rate limits returns standardized `429 Too Many Requests` response with `Retry-After` headers.

---

### [P6-REV-01] OWASP ASVS Level 2 Security & Audit Review
- **Status**: `[x]` FINISHED
- **Category**: `Review`
- **Module / Area**: `backend/`, `frontend/`, `docs/security-and-release-readiness.md`
- **Objective**: Perform a comprehensive security review against the **OWASP ASVS Level 2** baseline (`docs/06-security.md`, `docs/project-definition.txt`).
- **Deliverables & Steps**:
  - `[x]` Verify that all user-supplied inputs are strictly validated against `Zod` schemas with `.strict()` where appropriate.
  - `[x]` Verify that no JWT secrets, Stripe API keys, or database passwords can be exposed in logs or client bundles (Pino redaction configured).
  - `[x]` Verify that all sensitive financial (`LedgerEntry`) and administrative (`moderateClub`, `updateTicketStatus`) actions emit structured `Pino` audit logs with correlation IDs (`reqId`).
- **Acceptance Criteria**:
  - `[x]` Formal security review checklist completed and documented in `docs/security-and-release-readiness.md`.

---

### [P6-TST-01] Performance & Rate Limiting Stress Unit/Integration Tests
- **Status**: `[x]` FINISHED
- **Category**: `Testing`
- **Module / Area**: `backend/src/plugins/rate-limit.test.ts`
- **Objective**: Verify rate limiting behavior and endpoint resilience under load.
- **Deliverables & Steps**:
  - `[x]` Write integration test: fire 25 rapid requests against `/api/v1/support/tickets` $\rightarrow$ verify first 15 return HTTP 201 and remaining 10 return HTTP 429 with `Retry-After`.
  - `[x]` Write stress test: verify API resilience under concurrent simulated requests using `Fastify.inject()`.
- **Acceptance Criteria**:
  - `[x]` All rate limit and security header tests pass reliably.

---

### [P6-TST-02] Full E2E Playwright Regression Suite across All Phases
- **Status**: `[x]` FINISHED
- **Category**: `Testing`
- **Module / Area**: `frontend/tests/e2e/regression.spec.ts`
- **Objective**: Execute automated regression testing across the entire platform before release.
- **Deliverables & Steps**:
  - `[x]` Run unified Playwright test suite covering:
    1. Auth onboarding & profile discovery (`Phase 1`)
    2. Wallet packages & balance (`Phase 2`)
    3. Club & event discovery (`Phase 3`)
    4. Scoreboard gameplay & history save (`Phase 4`)
    5. Support ticket submission & admin moderation portal (`Phase 5`)
    6. Manifest & HTTP security headers (`Phase 6`)
- **Acceptance Criteria**:
  - `[x]` 100% E2E regression test pass rate across desktop and mobile viewports.

---

### [P6-REP-01] Production Deployment Readiness Checklist & Repo Lockfile Audit
- **Status**: `[x]` FINISHED
- **Category**: `Repo Update`
- **Module / Area**: `pnpm-lock.yaml`, `docs/`
- **Objective**: Conduct final repository hygiene audit and deployment preparation.
- **Deliverables & Steps**:
  - `[x]` Run `pnpm audit --prod` and document production dependency posture.
  - `[x]` Verify `pnpm-lock.yaml` and `package.json` are strictly synchronized across all workspaces (`backend`, `frontend`).
  - `[x]` Ensure production environment variable documentation (`.env.example`) is complete for deployment to staging and production environments.
- **Acceptance Criteria**:
  - `[x]` Repository is clean, fully verified, and ready for production MVP release.
