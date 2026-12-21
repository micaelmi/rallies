# Club Chat V1

Open `/{locale}/clubs/{slug}?tab=chat`. The chat uses the existing pinned announcement preview. Messages render as plain text, including line breaks. There are no attachments, reactions, threads, direct messages or rich text.

## Deployment

Apply the Prisma migrations, regenerate the backend client and set `REDIS_URL` to a reachable Redis instance shared by all API processes. If the limiter is unavailable, new sends return 503. History and deletion still work. Chat history is private and must never enter a public page cache.

## Contract

All routes require bearer authentication and an active club. Use the club ID from the detail response. The API checks current membership on every request.

| Method and path under `/api/v1/clubs/:clubId` | Behavior |
|---|---|
| GET `/messages?limit=30&cursor=…` | Active members and platform admins can read. Returns `items` newest first, `canSend` and an opaque `nextCursor` or null. Limit 1–50. Omit the cursor for the latest messages. |
| POST `/messages` | Active members only. Send `{body, clientMessageId}` with 1–1,000 trimmed characters and a UUID. Returns 201 and the message. |
| DELETE `/messages/:messageId` | Active authors, owners and club admins can soft-delete. Returns 204. Missing, deleted or cross-club IDs return 404. |

Each message includes its ID, body, creation time, author ID, name and avatar URL, and viewer-specific `canDelete`. Only the author receives the retry UUID. Platform admin status alone grants read access only.

Reuse the UUID when retrying a failed send. The server returns the original message for an identical retry. A changed body or deleted message returns 409. Redis atomically limits each user to 10 new sends per club in a sliding 15-second window. A 429 includes `Retry-After` in seconds. The global API limit also applies.

The visible tab polls every five seconds, refreshes on focus and reconnect, backs off on failures and clears the room on loss of access. Each poll refreshes the latest page and cycles through one additional loaded page. Deletions deep in history can take several cycles to appear. The client preserves the reader's scroll position and follows new messages when near the bottom.

## Verification

Use a migrated disposable PostgreSQL database and Redis instance. Set `CHAT_TEST_DATABASE_URL` and `CHAT_TEST_REDIS_URL` to enable integration coverage. Without both variables, the database suite is skipped.

```sh
pnpm --filter ./backend exec vitest run src/modules/clubs src/plugins/swagger.test.ts
pnpm --filter ./frontend exec playwright test club-chat.spec.ts club-announcements.spec.ts --workers=1
pnpm --filter ./frontend exec playwright test club-chat-pair.spec.ts --project chromium --workers=1
```

The browser tests use the local mock API and Playwright request interception. Run the club scenarios serially because the mock API shares club and session state.

The pair test requires both test URLs above. Two independent browser contexts use an owner and a member. The club page and Clerk identities are simulated. Message requests go through Fastify injection, the auth plugin, PostgreSQL and Redis. The test checks polling, moderation, membership removal, per-user throttling and retry after the real cooldown.
