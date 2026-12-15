# Rallies – Interactive Onboarding Tour Plan

**Status:** Proposed Blueprint (Ready for Future Implementation)  
**Target Architecture:** Modular Monolith (`backend/src/modules/identity`) + Next.js 16 App Router / React 19 (`frontend/src/components/onboarding`)  
**Localization:** `en` and `pt-BR` (`next-intl`)

This document captures the agreed UX flow, technical architecture, edge cases, and verification plan for Rallies' interactive onboarding tour, aligned with `AGENTS.md` and the platform engineering docs.

---

## 1. Agreed Design Decisions

| Area | Decision |
| --- | --- |
| **Trigger & Entry Point** | Right after Profile Setup, the primary CTA sends the user to `/app`, where a friendly **Pingo** welcome modal asks *"Take a quick tour"* or *"Skip for now"*. Also triggers if a new user navigates directly to `/app` with an incomplete tour. |
| **Tour Format** | Multi-page guided spotlight tour across core destinations (~8–9 steps depending on viewport, ~90 seconds total). |
| **Step Navigation** | Guided auto-navigation: clicking **Next** / **Back** calls `router.push(...)` and waits for the target anchor on the destination page. |
| **Mobile vs. Desktop** | Viewport-aware spotlight. Desktop auto-expands and highlights the left sidebar (`md:` and up). Mobile highlights the bottom tab bar and the top-right burger menu trigger (explaining secondary routes inside without programmatically opening the dropdown) and docks tour cards as top/bottom sheets to prevent clipping on `375px` screens. |
| **Persistence** | PostgreSQL `User.onboardingTourCompletedAt` (`DateTime? @db.Timestamp(3)`) in the `identity` module, paired with a `localStorage` cache (`rallies:onboarding-tour-done:<userId>`) for instant, flicker-free hydration across sessions and devices (including mobile PWA). |
| **Existing Users** | Grandfathered in via a SQL backfill inside the Prisma migration (`UPDATE "User" SET "onboardingTourCompletedAt" = NOW() WHERE "onboardingTourCompletedAt" IS NULL;`) so existing accounts are not auto-prompted. |
| **Manual Replay** | `/support` page only — via a dedicated **"App Tour"** card/button inside [support-portal-client.tsx](file:///c:/Micael/projects/rallies/frontend/src/components/support/support-portal-client.tsx), keeping the top bar and sidebar uncluttered. |
| **Engine & Visual Style** | Custom zero-dependency React spotlight engine (avoiding React 19 peer-dependency issues with legacy tour libraries), styled with Tailwind CSS and existing shadcn UI primitives (`Card`, `Button`, `Badge`), featuring **Pingo** (`/mascot-4.png`, `/mascot-5.svg`) on the Welcome and Completion cards. |
| **Handoff & Completion** | Profile Setup's success card makes **"Continue to Rallies"** (`/app`) the primary CTA (with a secondary **"View my profile"** link). Tour Completion shows Pingo's celebration card reminding users they can replay anytime from Support, persists completion, and returns them to `/app`. |

---

## 2. End-to-End User Flow

```mermaid
flowchart TD
    A["Sign Up / First Access"] --> B["Profile Setup Wizard (/profiles/setup)"]
    B --> C["Profile Success Card"]
    C -->|"Primary CTA: Continue to Rallies"| D["App Home (/app)"]
    C -->|"Secondary: View my profile"| E["Public Profile (/profiles/:username)"]
    D --> F{"onboardingTourCompletedAt is null?"}
    F -->|"No (Existing / Completed)"| G["Normal Dashboard Experience"]
    F -->|"Yes (New User)"| H["Pingo Welcome Modal"]
    H -->|"Skip for now"| I["PATCH /identity/me/onboarding-tour + localStorage"]
    I --> G
    H -->|"Take a quick tour"| J["Step 1..N Multi-Page Spotlight Tour"]
    J -->|"Skip anytime"| I
    J -->|"Complete final step"| K["Pingo Completion Card (mentions Support replay)"]
    K -->|"Finish / Back to Home"| L["Mark completed & navigate to /app"]
    M["Support Page (/support)"] -->|"App Tour Replay Button"| N["Navigate to /app & Start Step 1"]
    N --> J
```

---

## 3. Step-by-Step Tour Itinerary

Viewport filtering ensures desktop users only see desktop navigation steps and mobile users only see mobile navigation steps, keeping the active tour concise (~8–9 steps).

| Order | Step ID | Route | Viewport | Anchor (`data-tour`) | Behavior & Focus |
| --- | --- | --- | --- | --- | --- |
| 1a | `nav-desktop` | `/app` | Desktop (`>= 768px`) | `desktop-sidebar` | Forces sidebar expanded (`requireSidebarExpanded: true`) and introduces primary & secondary navigation links. |
| 1b | `nav-mobile-primary` | `/app` | Mobile (`< 768px`) | `mobile-bottom-nav` | Docks card in the top/middle of the viewport so it never covers the bottom tab bar; explains Home, Clubs, Events, Scoreboard, and My Profile. |
| 1c | `nav-mobile-more` | `/app` | Mobile (`< 768px`) | `mobile-menu-trigger` | Docks card cleanly below/bottom; explains that Leagues, Tournaments, Players, Match History, Wallet, Support, Language, and Theme live inside the menu. |
| 2 | `topbar-actions` | `/app` | All | `topbar-actions` | Highlights the Notification Bell, Wallet Coin Badge, and Clerk profile avatar/menu in the sticky top bar. |
| 3 | `dashboard-hub` | `/app` | All | `app-dashboard-feed` | Introduces the location filter, My Clubs summary, club announcements feed, and nearby events/clubs. |
| 4 | `clubs` | `/clubs` | All | `clubs-workspace` | Explains browsing clubs, joining teams, and creating your own club. |
| 5 | `events` | `/events` | All | `events-workspace` | Explains discovering local table tennis events and publishing new ones. |
| 6 | `scoreboard` | `/scoreboard` | All | `scoreboard-workspace` | Explains starting a live match scoreboard (private or broadcast mode) and saving results to match history. |
| 7 | `leagues` | `/leagues` | All | `leagues-workspace` | Explains joining or organizing ongoing leagues and viewing standings. |
| 8 | `tournaments` | `/tournaments` | All | `tournaments-workspace` | Explains exploring or running standalone group-stage and knockout brackets. |
| 9 | `my-profile` | `/profiles/me` | All | `my-profile-workspace` | Explains managing play style, ratings, visibility, and accessing created clubs/events/leagues. |

---

## 4. Backend Architecture (`identity` Module)

Follows the Rallies modular monolith conventions (`AGENTS.md`): Zod schemas first, flat module layout, thin controller, repository isolation, and forward-only Prisma migrations.

### 4.1 Prisma Schema (`backend/prisma/schema.prisma`)

Add a nullable completion timestamp to `model User`:

```prisma
onboardingTourCompletedAt DateTime? @db.Timestamp(3)
```

### 4.2 Forward-Only Migration

Create a Prisma migration (e.g. `add_user_onboarding_tour_completed_at`) that adds the column and grandfathers existing users:

```sql
ALTER TABLE "User" ADD COLUMN "onboardingTourCompletedAt" TIMESTAMP(3);

-- Grandfather all existing accounts so only newly created users are auto-prompted
UPDATE "User"
SET "onboardingTourCompletedAt" = NOW()
WHERE "onboardingTourCompletedAt" IS NULL;
```

### 4.3 `identity` Module Changes (`backend/src/modules/identity/`)

1. **`identity.types.ts`**
   - Add `onboardingTourCompletedAt: Date | null` to the current-identity summary type returned by `GET /identity/me` and `POST /identity/me/sync`.
   - Add `markOnboardingTourCompleted(userId: string): Promise<CurrentIdentitySummary>` (or equivalent contract) to the repository interface.
2. **`identity.schemas.ts`**
   - Add `onboardingTourCompletedAt: z.iso.datetime().nullable()` (or matching ISO date schema convention) to `currentIdentityResponseSchema`.
   - Define `completeOnboardingTourRouteSchema` for `PATCH /identity/me/onboarding-tour` (authenticated via `bearerAuth`, returns `200` with `currentIdentityResponseSchema`, `401`/`404`/`500` with `errorResponseSchema`).
3. **`identity.repository.ts`**
   - Select `onboardingTourCompletedAt` when fetching the current user.
   - Implement an idempotent update: if `onboardingTourCompletedAt` is already set, preserve the original timestamp; otherwise set `new Date()`.
4. **`identity.service.ts`**
   - Implement `completeOnboardingTour(userId)` delegating to the repository.
5. **`identity.controller.ts`**
   - Add a thin handler resolving the authenticated `userId` and returning the updated identity summary.
6. **`identity.routes.ts`**
   - Register `PATCH /me/onboarding-tour` with `preHandler: app.requireAuth` and `schema: completeOnboardingTourRouteSchema`.

---

## 5. Frontend Architecture (Zero-Dependency React 19 Engine)

Create a dedicated `frontend/src/components/onboarding/` directory. No external tour libraries are needed, keeping bundle size minimal and avoiding React 19 compatibility issues.

### 5.1 Core Modules (`frontend/src/components/onboarding/`)

- **`tour-steps.ts`**
  - Exports typed `TourStep` definitions (`id`, `route`, `target`, `viewport: "all" | "desktop" | "mobile"`, `titleKey`, `descriptionKey`, `placement`, `requireSidebarExpanded?: boolean`, `mobileDock?: "top" | "bottom"`).
  - Exports a pure helper `getStepsForViewport(isDesktop: boolean)` using a `768px` (`md`) breakpoint check.
- **`onboarding-tour-provider.tsx`**
  - React context wrapping the app inside [app-shell.tsx](file:///c:/Micael/projects/rallies/frontend/src/components/shared/app-shell.tsx).
  - State: `phase` (`"idle" | "welcome" | "active" | "completed"`), `stepIndex`, `isTransitioning`, `requireSidebarExpanded`.
  - **Zero extra mount requests**: consumes `userId` and `onboardingTourCompletedAt` already fetched by `AppShell`'s `ClerkAuthObserver` / `MockAuthObserver` (`/identity/me`), and mirrors completion in `localStorage` (`rallies:onboarding-tour-done:<userId>`) to avoid any modal flash on hydration.
  - **Trigger logic**: when signed in, on `/app`, `onboardingTourCompletedAt === null`, and `localStorage` does not mark it done, set `phase = "welcome"`.
  - **Multi-page transition engine**:
    - `nextStep()` / `prevStep()` / `startTour()` inspect the target step's `route`.
    - If `pathname !== step.route`, sets `isTransitioning = true` and calls `router.push(step.route)`.
    - Watches `usePathname()` and uses a `MutationObserver` + `requestAnimationFrame` polling with a ~2.5s timeout to locate `[data-tour="<target>"]`.
    - If a target element fails to mount within the timeout (e.g., transient empty state), gracefully falls back to a centered modal card rather than breaking the tour.
  - **Persistence**: `skipTour()` and `completeTour()` optimistically set `localStorage` and call `PATCH /identity/me/onboarding-tour` with the auth token.
- **`tour-spotlight-overlay.tsx`**
  - Renders via `createPortal(..., document.body)` at `z-50`.
  - Measures the active target's `getBoundingClientRect()`, recalculates on `window.resize`, `scroll`, and `ResizeObserver`, and scrolls off-screen targets smoothly into view (`scrollIntoView({ behavior: "smooth", block: "center" })`).
  - Draws a `bg-black/60` backdrop with a crisp rounded cutout (SVG mask or 4-quadrant/box-shadow cutout) plus a subtle `ring-2 ring-primary` outline around the target.
  - Supports keyboard controls (`ArrowRight` = Next, `ArrowLeft` = Back, `Escape` = Skip) and manages focus inside the active dialog.
- **`tour-popover-card.tsx`**
  - Built with existing `Card`, `Button`, and `Badge` components (`frontend/src/components/ui/`).
  - **Desktop**: smartly positions relative to the spotlight rect and flips placement automatically if near viewport edges.
  - **Mobile (`< 768px`)**: docks cleanly as a full-width sheet at the bottom (`pb-[env(safe-area-inset-bottom)]`) or top (when `mobileDock === "top"`, such as when spotlighting `mobile-bottom-nav`) so copy never clips on narrow screens.
  - Displays **Pingo** (`/mascot-4.png` / `/mascot-5.svg`) on Welcome and Completion cards, step counter (`X / Y`), progress indicators, and `Back` / `Next` / `Skip` / `Finish` actions.

### 5.2 Integration Points in Existing Files

1. **`frontend/src/components/shared/app-shell.tsx`**
   - Extend `IdentitySummary` to include `userId?: string` and `onboardingTourCompletedAt?: string | null`.
   - Pass `isSignedIn`, `userId`, and `onboardingTourCompletedAt` into `OnboardingTourProvider`.
   - Force desktop sidebar expanded (`!sidebarCollapsed`) whenever `requireSidebarExpanded` is true during the desktop nav step.
   - Add `data-tour` attributes:
     - `data-tour="desktop-sidebar"` on `<aside data-testid="desktop-sidebar">`
     - `data-tour="mobile-bottom-nav"` on `<nav data-testid="mobile-bottom-nav">`
     - `data-tour="mobile-menu-trigger"` on the mobile menu `<Button data-testid="mobile-menu-trigger">`
     - `data-tour="topbar-actions"` on the right-side actions container wrapping `NotificationBell` and `authSlot`.
2. **`frontend/src/components/profiles/profile-setup-wizard.tsx`**
   - On the `isSuccess` screen, make **"Continue to Rallies"** (`/${locale}/app`) the primary `Button`, and move **"View my profile"** (`/${locale}/profiles/${username.trim()}`) to a secondary outline button or link.
3. **`frontend/src/components/support/support-portal-client.tsx`**
   - Add a dedicated **"App Tour"** card/panel with a button calling `startTour()` from `useOnboardingTour()` (navigates to `/app` and launches Step 1 without mutating backend completion state if already completed).
4. **Target Workspace Anchors (`data-tour="..."`)**
   - `frontend/src/components/app/app-dashboard-client.tsx` → `data-tour="app-dashboard-feed"` (wrapping location filter + clubs/announcements/events feed)
   - `frontend/src/components/clubs/clubs-directory-client.tsx` → `data-tour="clubs-workspace"`
   - `frontend/src/components/events/events-marketplace-client.tsx` → `data-tour="events-workspace"`
   - `frontend/src/components/scoreboard/scoreboard-lobby-client.tsx` → `data-tour="scoreboard-workspace"`
   - `frontend/src/components/leagues/leagues-explorer-client.tsx` → `data-tour="leagues-workspace"`
   - `frontend/src/components/tournaments/tournaments-explorer-client.tsx` → `data-tour="tournaments-workspace"`
   - `frontend/src/components/profiles/profile-me-client.tsx` → `data-tour="my-profile-workspace"`

---

## 6. Localization (`next-intl`)

Add all copy under an `onboardingTour` namespace in both `frontend/src/messages/en.json` and `frontend/src/messages/pt-BR.json` (plus `profiles.setup.continueToApp` for the Profile Setup success screen).

Suggested key structure:
- `onboardingTour.welcome`: `title`, `description`, `startCta`, `skipCta`
- `onboardingTour.completed`: `title`, `description`, `supportHint`, `finishCta`
- `onboardingTour.controls`: `next`, `back`, `skip`, `finish`, `stepOf` (e.g. `"{current} of {total}"`), `loadingStep`
- `onboardingTour.supportCard`: `title`, `description`, `cta`
- `onboardingTour.steps.<stepId>`: `title`, `description` for every step ID in `tour-steps.ts`

Rules from `docs/12-localization-and-i18n.md`:
- Step IDs, routes, and `data-tour` selectors remain language-neutral.
- Business logic must never inspect translated strings.

---

## 7. Edge Cases & Technical Pitfalls

- **Mobile bottom-bar overlap:** When spotlighting `mobile-bottom-nav`, dock the mobile tour card at the top/middle of the screen so it never covers the tab bar it is explaining.
- **Route streaming & SSR latency:** Show a subtle transitioning state on the popover card during `router.push(...)` so the spotlight cutout does not flash on stale coordinates while the next page renders.
- **Viewport resize mid-tour:** If the user resizes across the `768px` (`md`) breakpoint while a tour is active, re-compute the active step list cleanly and clamp `stepIndex` so the spotlight never targets a hidden desktop/mobile element.
- **Mock auth mode:** When `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is unset, `MockAuthObserver` should still read `onboardingTourCompletedAt` from `/identity/me` and pass it into the tour provider identically.
- **Existing Playwright E2E tests:** Ensure seeded/existing mock users in test setups have `onboardingTourCompletedAt` set (via migration/seed) so existing E2E flows landing on `/app` are not blocked by the welcome modal.
- **PWA safe areas & accessibility:** Respect `pb-[env(safe-area-inset-bottom)]` on bottom-docked mobile cards, use `role="dialog"` + `aria-modal="true"`, support `Escape` to close/skip, and restore focus cleanly when the tour exits.

---

## 8. Verification & Testing Plan

### Backend
- **Unit tests (`backend/src/modules/identity/identity.service.test.ts`):** Verify `completeOnboardingTour` sets `onboardingTourCompletedAt` and preserves an existing timestamp idempotently.
- **Integration tests:** Verify `GET /identity/me` exposes `onboardingTourCompletedAt`, `PATCH /identity/me/onboarding-tour` requires auth (`401` when unauthenticated) and returns `200` with a populated timestamp, and existing users backfilled by the migration have non-null timestamps.

### Frontend & End-to-End (Playwright)
- **Typecheck & Lint:** `pnpm --filter ./backend typecheck`, `pnpm --filter ./frontend typecheck`, `pnpm --filter ./frontend lint`, and production builds.
- **E2E Scenarios:**
  1. **New user full walkthrough:** Complete Profile Setup → click *"Continue to Rallies"* → `/app` shows Pingo welcome modal → click *"Take a quick tour"* → step through all routes → Completion card appears → return to `/app` → page reload does **not** re-prompt.
  2. **Skip flow:** New user on `/app` clicks *"Skip for now"* → modal closes → page reload does **not** re-prompt.
  3. **Mobile viewport (`390x844`):** Bottom tab bar and mobile menu trigger steps render cleanly inside the viewport without horizontal overflow or overlapping the spotlighted bottom nav.
  4. **Manual replay from `/support`:** Existing user visits `/support` → clicks *"App Tour"* → navigates to `/app` and starts Step 1.
  5. **Grandfathered user:** Existing user with `onboardingTourCompletedAt` set lands on `/app` without seeing the welcome modal.

---

## 9. Phased Implementation Checklist

- [ ] **Phase 1 (Backend):** Add `User.onboardingTourCompletedAt` in Prisma, generate forward-only migration with existing-user backfill, update `identity` schemas/repo/service/controller/routes, and add unit + integration tests.
- [ ] **Phase 2 (Tour Engine):** Build `frontend/src/components/onboarding/` (`tour-steps.ts`, `onboarding-tour-provider.tsx`, `tour-spotlight-overlay.tsx`, `tour-popover-card.tsx`) and wire into `AppShell`.
- [ ] **Phase 3 (Integration & Anchors):** Add `data-tour` attributes across `AppShell` and the 7 target pages, update `ProfileSetupWizard` success CTA, and add the replay card to `SupportPortalClient`.
- [ ] **Phase 4 (i18n, Polish & Tests):** Add `en.json` and `pt-BR.json` translations, verify mobile/desktop light & dark themes, and add Playwright E2E tests.
