# Delegate tournament match scoreboards to umpires

Implementation plan for [issue #4](https://github.com/micaelmi/rallies/issues/4), P0 in the [launch backlog](launch-backlog.md).

## First release

Owners can appoint multiple managers. From the existing match score modal, an owner or manager can score directly or optionally assign, replace or revoke a registered umpire. The umpire opens that same modal and either saves a manual result or launches the live scoreboard. Both paths update the group standings or bracket without a second sync action. Reassignment preserves live points and removes the former umpire's control.

Proposed defaults for both league and standalone tournaments

- One active umpire per match. An account can have multiple assignments. Use internal User IDs, never participant names or unlinked league player records.
- The organizer can take over, revoke, reassign and correct results. Require takeover before scoring an assigned match to avoid competing operators.
- Umpires can enter sets, record a walkover with an explicit winner, or start or resume live scoring, undo and confirm. They cannot change scheduling, delegate, manage participants, publish, change privacy, reset downstream matches or edit confirmed results.
- Organizer means owner or authorized manager throughout this plan. Tournament-wide scoring-only access follows the match pilot. Full managers are part of the first release.

## Current integration points

The [score modal](../frontend/src/components/leagues/tournament-match-score-modal.tsx) creates a room, attaches its ID and offers a separate sync action. Both [league](../backend/src/modules/leagues/leagues.tournaments.service.ts) and [standalone](../backend/src/modules/tournaments/tournaments.service.ts) services look up finished games and call their score update path. Those paths assume management access and can return a full bracket.

The [scoreboard service](../backend/src/modules/scoreboard/scoreboard.service.ts) uses owner and participant checks, owner-only finish and process-local session locks. The [realtime design](realtime-scoreboard.md) separates live room state from history. Preserve that boundary and the [tournament correction rules](leagues_tournaments_module_specification.md).

## Delivery sequence

### 0. Support multiple managers before delegating matches

- [ ] Reuse the [league service](../backend/src/modules/leagues/leagues.service.ts) owner-managed ADMIN membership and verify the owner can add, list and remove several registered accounts in league settings. League admins manage every season and tournament in that league, including future stages. Keep league membership as the source of inherited access.
- [ ] Standalone management currently checks createdById or platform admin. Add a TournamentManager relation unique on tournamentId and userId, with grantor and timestamp. Let the standalone creator or parent league owner grant tournament-only access from tournament settings, including for a single league stage. A stage grant confers no league or sibling permissions. Preserve existing platform administration.
- [ ] Define strict manager list, add and remove schemas before routes. Show the owner direct and inherited access separately. Prevent duplicate grants and owner removal. Audit grants and removals. On removal re-evaluate remaining grants immediately, including open modals and sockets. Never retain access solely because a former league admin created a stage.
- [ ] Give managers full operational control within scope, including private views, settings, participants, categories, schedules, draws, umpire assignments, scoring, corrections, resets, standings and publication. Proposed owner-only exceptions are manager appointments, ownership transfer, billing or renewal and deletion of the entire managed resource. Check destructive routes explicitly before broadening management checks.
- [ ] Apply the same policy to managed lists, detail views, writes and live controls in both modules. Support a stage-only manager opening a private stage directly without exposing the parent league. Return separate capabilities for management, manager appointments and match scoring. Never infer permissions from a visible button.

### 1. Persist assignments and define access policy

- [ ] Write policy tests first for manager, active assignee, former assignee, participant, spectator and unrelated account. Resolve the full tournament, category and match relationship before granting access. Reuse each module's management policy.
- [ ] Add nullable umpireUserId and an indexed assignment lookup to TournamentMatch in [Prisma](../backend/prisma/schema.prisma). Add a monotonic scoringRevision defaulting to zero. Increment on assignment changes, session replacement, participant changes, reset, confirmation and correction. Keep live point sequence numbers in the room.
- [ ] Record assignment changes, takeover, confirmation and corrections in an append-only audit trail within the write transaction. Include actor, match and tournament IDs, previous and new values, reason for corrections, revision, timestamp and request ID. Preserve evidence across bracket regeneration.
- [ ] Inspect existing scoreboardSessionId duplicates before enforcing unique non-null bindings. Resolve collisions explicitly. Invalidate affected assignments and rooms when participants change or matches are cleared or regenerated. Cover both repositories and existing data in migration tests.

### 2. Define contracts and organizer commands

- [ ] Define strict Zod requests, minimal responses, auth requirements and OpenAPI errors before routes. Use the existing match prefixes in both modules. Proposed suffixes are PUT /umpire with userId and expectedRevision, DELETE /umpire with a revision precondition, POST /scoreboard/start and POST /scoreboard/confirm. Add an authenticated, paginated GET /me/umpire-assignments for both tournament types.
- [ ] Return only assigned match context, table, time, sides, format, status, revision and permitted actions to umpires. Keep account lookup limited to organizers and avoid exposing email lists or private brackets. Use existing error envelopes for unauthenticated, forbidden, missing and conflicting requests.
- [ ] Add a match-scoped GET for opening the modal and POST /result for manual submission. Accept expectedRevision, confirmationId and either COMPLETED with validated set scores or WALKOVER with a participating winnerId. Reject schedule, assignment and reset fields. Return a scoped receipt. Reuse score validation and progression without granting bracket management.
- [ ] Implement commands in services with conditional repository writes. Validate active accounts and eligible match state. Reject stale writes with 409 and require a refresh. Keep the existing combined score/schedule PATCH, attach, sync and reset routes manager-only under the same revision guards. Prevent legacy routes from bypassing delegation.

### 3. Bind rooms and enforce live control

- [ ] Expose a narrow tournament authorization contract to scoreboard. Start derives both sides, order and best-of from the match. Require two players. Create or resume one private room, bind it conditionally and clean up losing concurrent starts. Never grant ownership or add the umpire as a player. Reject foreign, reused or mismatched room IDs.
- [ ] For bound rooms, check current assignment and revision on HTTP reads, WebSocket join and reconnect, each mutation, finish and any alternate save path. Preserve permitted spectator reads and ordinary scoreboard behavior. A detached room must never fall back to ordinary owner privileges.
- [ ] Serialize handoff and mutations across instances using a shared per-match lock or equivalent fencing. Check the durable revision under that guard. Apply room changes atomically with expected sequence and command ID deduplication in Redis and equivalent local behavior. Reject delayed frames even after reassignment back to the same user.
- [ ] On revocation invalidate control, notify connected clients and remove unauthorized subscriptions. On reconnect fetch the authoritative snapshot before enabling controls. If a room expires, show recovery to the organizer and require explicit restart or manual entry. Never silently reset the score.

### 4. Confirm once and refresh standings

- [ ] For manual entry, validate against the current players and best-of rules. Preserve existing manual history behavior without fabricating a live session. Starting live increments the revision and blocks manual saves until the organizer explicitly closes the unfinished room. Warn before switching away from a manual draft or discarding live progress.
- [ ] For live confirmation require session ID, expected scoring revision, final room sequence and a stable confirmation ID. Freeze the reviewed snapshot under the mutation guard. Validate completion and side mapping server-side. Derive sets from that snapshot and disallow client overrides or downstream resets.
- [ ] Extract transaction-aware history and tournament repository operations behind application contracts. In one PostgreSQL transaction lock the category for progression, re-read the match and authorization, validate the revision, save live history when applicable, apply score and progression, audit and store a receipt unique by match and confirmation ID. Allow only one accepted result per match revision across both modes and one per live session. Keep Redis outside the database transaction.
- [ ] Reuse the tournament engine and applyMatchScoreAndProgression logic in both paths. Compute progression from current locked data so two tables feeding one round retain both winners. Route manual edits through the same concurrency checks. Keep season points on the existing category completion path.
- [ ] An authorized identical retry returns the original receipt even after room cleanup. Reject changed payloads or a second result for that session. After rollback allow retry. After commit close the room and refresh bracket and group views, with refetch on reconnect. Recover abandoned freezes by checking the receipt before reopening. Never replay an old confirmation over a correction.
- [ ] Require a reason for manager corrections, preserve before/after sets and link the original history record to the correction. Apply existing downstream safeguards and invalidate affected rooms. Verify corrected scores agree across history, standings and bracket views.

### 5. Deliver the mobile workflow

- [ ] In TournamentMatchScoreModal, place an optional umpire picker under the player names above the live action for organizers. Show the assigned name with replace, revoke and takeover actions. Persist assignment independently of Save Score and Save Schedule/Table. Opening or cancelling the modal must never require an assignment. Confirm disruptive handoffs and refresh on conflict.
- [ ] Open the same component from group and knockout views and from a signed-in My Assignments list or scoped deep link. For umpires show table and time read-only, hide assignment and schedule actions, and retain set rows, add/remove set, walkover, Save Score and Open Live Scoreboard. Split the current combined submit payload so umpire saves contain only permitted result fields. Never fetch the manager bracket to render this modal.
- [ ] Show connection state and final set review. Disable input while disconnected or confirming. Retain the confirmation ID across retries and reloads. Show success only after the receipt arrives. On revocation disable submission immediately and remove the assignment from the list.
- [ ] Provide English and Brazilian Portuguese translations for every new state, including access lost, stale score, room expired and retry. Test touch controls and legibility on phones at a venue.

## Release gates

| Scenario | Required evidence |
| --- | --- |
| Multiple managers | Owner adds two managers. Both operate independently. Remove one during an edit and reject their save while the other retains access. Verify inherited, stage-only and overlapping grants, private views and owner-only exceptions. |
| Shared modal | Score without assignment. Assign without saving a score. As umpire save sets or a walkover and launch live on another match. Reject forged schedule and reset fields, and stale manual saves after revocation. |
| Competing submissions | Race manual save against live start and repeat a manual request after response loss. Exactly one mode wins and progression happens once. |
| Two tables in one category | Two browser contexts score independently and finish concurrently. Both results and downstream slots survive. |
| Handoff mid-set | Revoke with a socket open. Old frames, reconnect and finish fail. Replacement resumes the exact score. |
| Permission boundaries | Wrong category, copied link, participant write, foreign session, unauthorized manual sync and reset all fail without changing state. |
| Network interruption | Duplicate point, stale device, lost confirmation response, rollback and restart after commit yield one accepted result and one history record. |
| Correction and reset | Organizer reason and score changes are traceable. Protected downstream results remain intact and old retries cannot overwrite edits. |
| Compatibility | Run both tournament variants, both locales, private and broadcast regression tests, and existing unassigned organizer flows. |

Run policy and engine unit tests, Fastify and PostgreSQL integration tests, multi-instance Redis/WebSocket tests and mobile end-to-end tests. Validate migrations, OpenAPI, types, lint and builds in CI.

Pilot behind a tournament flag after deploying the additive migration and server guards. Monitor confirmation failures, conflicts, duplicate retries and time to visible standings. Disable new assignments on rollback, let organizers take over active rooms and retain receipts and audit history. Keep authorization guards deployed while bound rooms exist.

## Follow-up release for tournament-wide umpires

Add a revocable tournament membership scoped to scoring. Allow members to claim an unassigned eligible match atomically through the same assignment command. Explicit assignments take priority. Track claim origin so revoking membership invalidates role-derived claims and open sockets without removing independent assignments. Test simultaneous claims, cross-tournament isolation and role removal during play before enabling this release.
