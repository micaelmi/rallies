# Leagues & Tournaments Module — Technical Specification

> **Purpose:** Modular specification for building multi-stage League Rankings, Manual Result Logging, Rallies Profile Linking, and an Automated Tournament Organizer inside **Rallies**.
> **Agent Usage:** Prompt your agent with: *"Read `leagues_and_tournaments_spec.md` and create a detailed implementation plan for **Part X** following `AGENTS.md` before writing any code."*

---

## Global Architecture & Engineering Rules
- **Domain Isolation:** Create a dedicated DDD module (`backend/src/modules/tournaments/` or `leagues/`) and matching frontend directories (`frontend/src/components/leagues/`, `frontend/src/app/[locale]/(app)/leagues/`, `frontend/src/app/[locale]/(marketing)/leagues/`). Cross-module calls (e.g., `profiles`, `events`, `scoreboard`) must go through explicit service interfaces.
- **Schema-First & Layering:** Define Zod schemas before controllers/routes (`fastify-type-provider-zod`). Keep Prisma queries strictly inside `*.repository.ts` and domain/scoring math inside pure `*.service.ts` functions.
- **Language-Neutral Domain:** All DB enums, statuses, and keys must be English (`en`); localize all UI labels via `next-intl` (`frontend/src/messages/en.json` and `pt-BR.json`).
- **Verification Standard:** Every part must include Vitest unit/route tests, `backend/prisma/seed.ts` updates, `frontend/tests/e2e/mock-api-server.mjs` handlers, and Playwright E2E coverage.

---

## Part 1: League Core, Categories, Manual Stage Results & Dynamic Rankings

### 1.1 Scope
Replace static multi-page league ranking PDFs with an interactive, searchable, mobile-first League & Ranking experience supporting multi-category seasons, customizable stage point rules, and manual result entry for offline tournaments.

### 1.2 Data Model (Prisma)
- **`League`**: `id`, `slug` (unique), `name`, `description` (nullable, max 2000 chars), `logoUrl` (nullable), `ownerId` (`User`), `visibility` (`PUBLIC` | `PRIVATE`), `createdAt`, `updatedAt`.
- **`LeagueMember` / Organizers**: Allow league owners to delegate stage/result management (`OWNER` | `ADMIN`).
- **`LeagueSeason`**: `id`, `leagueId`, `name` (e.g., `"2026"`), `isActive` (`Boolean`), `createdAt`.
- **`LeagueCategory`**: `id`, `seasonId`, `code` (e.g., `"SUB13FA"`, `"ELITE_M"`), `name`, `description` (nullable), `displayOrder` (`Int`), `awardsYearEndPrizes` (`Boolean`, default `true` — supports beginner categories excluded from annual awards).
- **`LeaguePointScheme`**: Reusable or stage-specific placement-to-points rules (e.g., `1 -> 150`, `2 -> 105`, `3 -> 50`, `5 -> 30`, `PARTICIPATION -> 10`). Store as structured JSON or `LeaguePointRule` rows (`placementRank`, `points`).
- **`LeaguePlayer` (Canonical Roster)**:
  - `id`, `leagueId`, `displayName`, `normalizedName` (lowercased/accent-stripped for deduplication hints), `clubName` (nullable), `affiliation` (nullable), `countryCode` (nullable).
  - Profile linking fields (used in Part 2): `userId` (nullable `User`), `linkStatus` (`UNLINKED` | `PENDING` | `ACCEPTED` | `DECLINED`).
- **`Tournament` (Stage / Standalone Event)**:
  - `id`, `leagueId` (nullable — supports standalone casual tournaments), `seasonId` (nullable), `eventId` (nullable link to `Event`), `stageNumber` (nullable `Int`, e.g., `1` for `1ª Etapa`), `name`, `location` (nullable), `startsAt`, `status` (`DRAFT` | `IN_PROGRESS` | `COMPLETED` | `CANCELLED`), `mode` (`MANUAL_RESULTS` | `MANAGED_BRACKET`).
- **`TournamentCategoryEntry`**: Links a `Tournament` + `LeagueCategory` with `status` (`ACTIVE` | `CANCELLED_NO_QUORUM`) and `pointSchemeSnapshot` (JSON snapshot so changing rules later never mutates historical stage points).
- **`TournamentResult`**:
  - `id`, `tournamentCategoryEntryId`, `leaguePlayerId`, `placement` (`Int` — supports shared placements like `3`, `3`, `5`, `5`, `5`, `5`), `pointsAwarded` (`Int`), `isWalkover` (`Boolean`, default `false`).
  - Unique constraint on `(tournamentCategoryEntryId, leaguePlayerId)`.

### 1.3 Edge Cases & Business Rules
- **Shared Placements & Ties:** Must natively allow multiple players at `3rd` (semifinalists without a 3rd-place match) and `5th` (quarterfinalists). Total season standings tie-breakers: (1) Total Points DESC, (2) Highest single-stage points DESC, (3) Number of 1st-place finishes DESC, (4) Number of stages attended DESC, (5) Alphabetical `displayName` ASC.
- **Cancelled Categories / W.O.:** Marking a stage category `CANCELLED_NO_QUORUM` excludes it from stage podiums without breaking season totals. Walkover (`W.O.`) slots do not create ghost players in season rankings.
- **Player Deduplication:** Provide an organizer **"Merge Players"** action (`sourcePlayerId` -> `targetPlayerId`) that reassigns historical `TournamentResult` rows in a transaction and deletes the duplicate `LeaguePlayer`.
- **Multi-Category Participation:** A player can compete in multiple categories within the same season; standings are strictly scoped to `(seasonId, categoryId)`.

### 1.4 UX & Frontend Requirements
- **Public League Explorer (`/leagues` & `/leagues/[slug]`):**
  - Dynamic filter bar: Season selector, Stage selector (`Overall Season Ranking` vs. specific `Etapa 1..N`), Category selector, and instant debounced search by **Player Name** or **Club**.
  - **Animated Podium:** Top 3 players (1st, 2nd, 3rd—handling tied 3rds gracefully) displayed with animated podium cards for the selected category/stage.
  - **Optimized Standings Table (Mobile-First):** Sticky rank + player name column, horizontal scroll for stage columns (`1ª`, `2ª`, ..., `Total`), highlighting the searched player row and showing stage-by-stage breakdown on mobile tap/expand.
- **Organizer Manual Result Entry UI:**
  - Select Stage + Category, configure/confirm point values per placement, add rows using canonical `LeaguePlayer` autocomplete (or quick-create new player), and publish results to immediately update standings.

---

## Part 2: Rallies Profile Linking & Invitation Lifecycle

### 2.1 Scope
Connect canonical `LeaguePlayer` records to registered Rallies `User` profiles via non-blocking invitations so players automatically display verified league rankings and stage badges on their public profile.

### 2.2 Backend & Schema Behavior
- **Non-Blocking Creation:** When an organizer adds/edits a `LeaguePlayer` and fills an optional Rallies `username`, resolve `User` via the `profiles` service:
  - Immediately save the `LeaguePlayer` and any `TournamentResult` rows so tournament/ranking operations are never blocked.
  - Set `userId = targetUser.id` and `linkStatus = PENDING`, creating a `LeaguePlayerInvite` record (`id`, `leaguePlayerId`, `invitedUserId`, `invitedByUserId`, `status`, `respondedAt`).
- **Invite Actions (`POST /api/leagues/invites/:id/respond`):**
  - Target user can `ACCEPT` or `DECLINE` from their dashboard/notifications.
  - On `ACCEPT`: set `linkStatus = ACCEPTED`. All past and future `TournamentResult` entries for that `LeaguePlayer` automatically surface on the user's profile.
  - On `DECLINE`: set `linkStatus = DECLINED` and clear `userId` (keeping `displayName` intact in standings).
- **Edge Cases:**
  - Prevent linking two different `LeaguePlayer` records within the **same league** to the same `userId` (enforce unique partial index `(leagueId, userId)` where `linkStatus = 'ACCEPTED'`; prompt organizer to merge if duplicate).
  - Allow organizer to unlink or re-invite if a username typo occurred.
  - Respect user profile privacy (`PUBLIC`, `MEMBERS_ONLY`, `PRIVATE`) when rendering league history on `/profiles/[username]`.

### 2.3 Frontend Requirements
- **Organizer Roster Form:** Username autocomplete search (`@username`) with avatar preview when registering or editing a player.
- **Player Dashboard / Notifications:** Actionable invitation card (*"Liga Nipo-Brasileira invited you to link your profile to player [Name]"*) with Accept / Decline buttons.
- **Public Profile Integration (`/profiles/[username]`):** Add a **"Leagues & Rankings"** section displaying active season rank, category badge, total points, and recent stage podium finishes.

---

## Part 3: Automated Tournament Engine (Groups, Brackets & Seeding)

### 3.1 Scope
Enable organizers to run live tournaments inside Rallies—generating groups, knockout brackets, match schedules, and automatic advancement—then publish final placements directly into League Standings with one click.

### 3.2 Data Model (Prisma)
- **Tournament Configuration (on `Tournament` / `TournamentCategoryEntry`):**
  - `format`: `ROUND_ROBIN_ONLY` | `SINGLE_ELIMINATION` | `GROUPS_AND_KNOCKOUT`.
  - `hasThirdPlaceMatch`: `Boolean` (default `false`).
  - `playersPerGroup`: `Int` (nullable, e.g., `3` or `4` for group stages).
  - `advancingPerGroup`: `Int` (nullable, e.g., `2`).
  - `stageSetRules` (JSON): Per-round best-of-N configuration (`defaultBestOf: 1 | 3 | 5 | 7`, plus optional overrides per phase such as `{ groupStage: 3, knockout: 5, final: 7 }`).
- **`TournamentGroup`**: `id`, `tournamentCategoryEntryId`, `name` (e.g., `"Group A"`), `displayOrder`.
- **`TournamentParticipant`**: `id`, `tournamentCategoryEntryId`, `leaguePlayerId`, `seedNumber` (nullable `Int` — for group heads/seeds), `groupId` (nullable), `finalPlacement` (nullable `Int`).
- **`TournamentMatch`**:
  - `id`, `tournamentCategoryEntryId`, `stageType` (`GROUP` | `KNOCKOUT` | `THIRD_PLACE`), `roundNumber` (`Int`), `matchOrder` (`Int`), `groupId` (nullable).
  - `player1Id` (nullable `TournamentParticipant`), `player2Id` (nullable `TournamentParticipant`), `winnerId` (nullable).
  - `bestOfSets` (`Int`), `player1SetsWon` (`Int`, default `0`), `player2SetsWon` (`Int`, default `0`), `setScores` (JSON array of `{ p1: number, p2: number }`, nullable).
  - `status` (`PENDING` | `IN_PROGRESS` | `COMPLETED` | `WALKOVER` | `BYE`).
  - `nextMatchId` (nullable self-relation for knockout progression), `nextMatchSlot` (`1` | `2`, nullable), `loserNextMatchId` (nullable — routes semifinal losers to `THIRD_PLACE` match when `hasThirdPlaceMatch = true`).
  - `scoreboardSessionId` (nullable link to `scoreboard` module for live match tracking).

### 3.3 Core Algorithms & Edge Cases
- **Seeding & Group/Bracket Generation:**
  - Support **Random Draw** or **Seeded / Group Heads Only** (snake distribution across groups: Group A, B, C, C, B, A to balance group strength; remaining unseeded players distributed randomly while avoiding same-club clashes when possible).
  - **Knockout Byes:** For non-power-of-2 knockout sizes (e.g., 6, 12, 24 players), pad bracket to the next power of 2 (`8`, `16`, `32`), assign `BYE` matches to top seeds in Round 1, and auto-advance those seeds into Round 2.
  - **Group-to-Knockout Crossover:** Ensure 1st place of Group A and 2nd place of Group A are placed on opposite halves of the knockout bracket so they cannot meet before the Final.
- **Round-Robin Tie-Breaker Engine (ITTF / CBTM Standard):**
  1. Match points (`Win = 2`, `Loss = 1`, `Walkover/Forfeit = 0`).
  2. Head-to-head match result (for 2-way ties).
  3. Ratios among tied players only (for 3+ way ties): **Sets Won / Sets Lost** ratio, then **Points Scored / Points Conceded** ratio.
  4. Manual organizer override flag in case of exact mathematical deadlock.
- **Match Result Validation & Edits:**
  - Validate set counts against `bestOfSets` (e.g., in Best-of-5, winner must have `3` sets and loser `0..2`).
  - **Result Correction Guard:** If an organizer edits a completed match result *before* the next knockout round match has started, automatically recalculate progression; if downstream matches are already completed, require resetting downstream matches first to prevent bracket corruption.
- **One-Click Publish to League:**
  - When a tournament category finishes, map final bracket/group ranks (`1`, `2`, `3` or `3/3`, `5/5/5/5`, etc.) into `TournamentResult` rows using the category's `LeaguePointScheme` and recalculate season rankings.

### 3.4 Frontend Requirements
- **Tournament Setup Wizard:** Step-by-step creation (Format -> Sets per Stage -> 3rd Place Toggle -> Player Registration with optional `@username` & seed/group-head toggle -> Preview Groups & Bracket).
- **Interactive Group Tables & Bracket Tree:**
  - Responsive group standings cards showing `Matches`, `Wins`, `Losses`, `Sets (+/-)`, and qualifying cutoff line.
  - Zoomable/scrollable knockout bracket tree with instant score entry modal (quick set score inputs or **"Launch Live Scoreboard"** button).