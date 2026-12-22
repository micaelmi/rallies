# Rallies launch priorities and product decisions

The [GitHub backlog](https://github.com/users/micaelmi/projects/3/views/1) tracks delivery. This document records the agreed sequence and the reasoning behind it. [Club and tournament chat](https://github.com/micaelmi/rallies/issues/2) was already in review.

Start with organizers who can introduce an entire league to Rallies. Delegated scoring makes simultaneous matches practical and league subscriptions can capture some of the resulting savings. Finalized results then give players a reason to return for personal statistics and verified awards. Shared shelves and rankings can introduce the next group of players.

## Development order

| Rank | Priority | Issue |
| ---: | :---: | --- |
| 1 | P0 | [#4 Delegate tournament match scoreboards to umpires](https://github.com/micaelmi/rallies/issues/4) |
| 2 | P0 | [#10 Offer league plans based on athlete capacity and visibility](https://github.com/micaelmi/rallies/issues/10) |
| 3 | P0 | [#11 Recognize founders, ambassadors and administrators with optional badges](https://github.com/micaelmi/rallies/issues/11) |
| 4 | P0 | [#1 Issue promotional coins from the admin panel](https://github.com/micaelmi/rallies/issues/1) |
| 5 | P1 | [#6 Show each linked player a post-tournament performance report](https://github.com/micaelmi/rallies/issues/6) |
| 6 | P1 | [#8 Display verified trophies and medals on a 3D prize shelf](https://github.com/micaelmi/rallies/issues/8) |
| 7 | P1 | [#5 Export branded league and tournament rankings to PDF](https://github.com/micaelmi/rallies/issues/5) |
| 8 | P1 | [#9 Announce scoreboard scores and match results aloud](https://github.com/micaelmi/rallies/issues/9) |
| 9 | P2 | [#7 Reward successful player referrals with coins](https://github.com/micaelmi/rallies/issues/7) |
| 10 | P2 | [#3 Create customizable mascot avatars with optional coin accessories](https://github.com/micaelmi/rallies/issues/3) |
| 11 | P3 | [#12 Control scoreboard scoring with voice commands](https://github.com/micaelmi/rallies/issues/12) |

## League pilot and pricing experiments

Liga Nipo is a prospective founding league. In the workflow described, umpires write results on paper, a runner collects sheets and staff retype scores into CBTM. Test a complimentary stage where umpires confirm digital results at each table and standings update immediately. Investigate authorized CBTM import or integration before promising to eliminate re-entry. Include any remaining manual handoff in the timing.

Compare staff hours, time from match end to publication, transcription errors, simultaneous tables, total stage duration and organizer satisfaction against a comparable paper-based stage. Ask whether the organizer would run a second stage and what they would pay.

At 800 paid entries of R$80, illustrative gross registrations are R$64,000 per stage and R$512,000 across eight stages. Costs and willingness to pay remain unknown. A flat R$50 monthly fee yields R$600 annually. Test pricing against measured savings.

| Proposed tier | Active athletes | Monthly price |
| --- | ---: | ---: |
| Free | 20 | R$0 |
| Starter | 50 | R$49.90 |
| Pro | 150 | R$149.90 |
| Elite | 400 | R$349.90 |
| Enterprise | 1,000 | R$699.90 |
| Custom | Over 1,000 | Negotiated |

At 800 entries per stage, compare Enterprise at R$8,398.80 per year with R$1,200 per stage or R$1.50 per participating athlete per stage. Both usage models yield R$9,600 over eight equal stages. Validate seasonality, unique athlete counting, tier benefits and visibility before publishing terms.

## Delivery details

Use English and Brazilian Portuguese for player and organizer flows. Keep business values language-neutral and test mobile use in a venue.

### #4 Delegate tournament match scoreboards to umpires

An organizer running multiple tables needs to delegate scoring while retaining control of the tournament.

- Assign a registered user to a specific match and allow the organizer to revoke access. Start with individual assignments, then support a tournament umpire role.
- Authorize scoreboard access and result updates on the server for the assigned scope. Reject stale or conflicting submissions and log corrections.
- Keep live points separate from durable results. Sync the confirmed result once, even after a retry, and update standings.
- Test simultaneous tables, reassignment, reconnects and unauthorized access.

### #10 Offer league plans based on athlete capacity and visibility

Large leagues need predictable pricing that reflects the time saved running each stage. Validate with a pilot of roughly 800 athletes.

- Reuse club plan patterns. Define active athlete counting, visibility benefits and upgrade rules before publishing prices.
- Show usage and plan limits to managers. Enforce entitlements server-side and preserve historical results on downgrade.
- Use verified, idempotent billing updates. Test renewals, capacity boundaries and failed payments.
- Compare monthly, per-stage and per-athlete pricing against measured staff time and result turnaround. Confirm CBTM handoff requirements separately.

### #11 Recognize founders, ambassadors and administrators with optional badges

Recognize early supporters while the first cohorts are still identifiable.

- Record the first 100 users, first 10 clubs and first 10 leagues using stable creation order and a deterministic tie-breaker. Include existing records.
- Preserve founding eligibility across retries. Define founding club and league benefits before granting them.
- Let authorized admins assign and revoke ambassador status. Reflect current administrator roles automatically.
- Allow optional public display. Hiding a badge preserves eligibility and badge visibility never grants permissions.

### #1 Issue promotional coins from the admin panel

Admins need to sponsor pilots, reward ambassadors and resolve support cases without checkout.

- Allow an authorized admin to select themselves or a user, enter a positive whole amount and a required reason, then confirm the recipient and amount.
- Use wallet grantCredits with a unique reference per operation. Record the actor, recipient, amount, reason and timestamp in the audit trail.
- Distinguish promotional issuance from paid purchases. Bypass Stripe and reuse existing transfers for subsequent distribution.
- Verify permission checks, duplicate retries and balance reconciliation. One million coins is an example, not a default.

### #6 Show each linked player a post-tournament performance report

Give participants a reason to return after results are finalized.

- Show placement where available and wins and losses for matches, sets and points, plus match win percentage.
- Calculate from finalized results and reflect corrections. Define handling of byes, walkovers and missing point totals.
- Show average opponent rating when available, with coverage. Handle zero matches and incomplete data explicitly.
- Respect profile visibility and verify totals against tournament standings.

### #8 Display verified trophies and medals on a 3D prize shelf

Give players a shareable collection of career achievements. The shelf replaces the original planet concept.

- Award eligible linked players a verified trophy or medal from finalized placements. Link to the event, category, date, organizer and result. Reconcile corrections without duplicates.
- Provide a free shelf with five proposed positions, manual arrangement and a mobile-friendly fallback. Keep every achievement accessible even when display space is full.
- Allow additional rows through idempotent coin purchases. Confirm pricing before launch.
- Support sharing a public shelf or individual award with privacy controls. Keep future personal uploads visibly distinct from verified awards.

### #5 Export branded league and tournament rankings to PDF

Organizers need printable standings and a file they can distribute through club channels.

- Export the selected ranking with correct order, ties, category, competition name and generation date.
- Include organizer branding when supplied, Rallies branding and a QR code for an accessible live ranking where permitted.
- Respect visibility rules. Verify long names, accents, multi-page tables and both supported locales.

### #9 Announce scoreboard scores and match results aloud

Let players hear the score without looking away from the table.

- Provide opt-in speech in English and Brazilian Portuguese. Announce the score after each point in a consistent order, plus game and match winners.
- Handle corrections and rapid changes without stale announcements. Offer serve announcements and voice, speed and volume settings where supported.
- Keep manual scoring functional when speech is unavailable. Narration requires no microphone.

### #7 Reward successful player referrals with coins

Encourage existing communities to bring new players to Rallies once coins have demonstrated value.

- Provide individual share links and an optional onboarding code. Attribute each newcomer to at most one inviter.
- Choose a qualifying activation event before launch. Evaluate profile completion plus tournament participation and a proposed 100 coins per person.
- Prevent self-referrals and duplicate rewards. Record both ledger grants against the referral and recover safely from partial failure.
- Show reward status and track activated referrals.

### #3 Create customizable mascot avatars with optional coin accessories

Let players personalize their profile using the Rallies mascot artwork.

- Preview and save combinations of background, expression and accessories. Evaluate additional bird species later.
- Provide free choices and clearly price optional items. Validate ownership server-side and charge only once per unlock.
- Persist selections across devices and render the avatar consistently on mobile and public profiles.

### #12 Control scoreboard scoring with voice commands

Explore hands-free scoring in noisy venues after narration ships in #9.

- Require explicit microphone activation and show listening state. Support English and Brazilian Portuguese where recognition is available.
- Test adding points to either side, undo, pause and resume. Confirm accepted actions audibly and reject ambiguous commands.
- Use existing scorer permissions and scoring rules. Keep manual controls available when offline, unsupported or denied permission.
- Measure false activations and missed commands near adjacent tables before rollout.

## Prize shelf experiments and follow-ups

Keep the complete collection available for free. Test five display slots on the first row and charge for display expansion. Illustrative coin prices are 200 for an extra row, 150 for materials or a background, 100 for lighting or a pedestal and 250 for animated effects. Validate prices against the coin economy.

Explore historical self-reported awards, organizer-branded seasonal trophies, shareable achievement cards, rotating clips, story formats and annual recaps. Consider an organizer operations dashboard during the pilot. These are discovery ideas outside the eleven ranked issues.

## Measures of success

Track the share of first-time organizers who run a second tournament within a consistent observation window. Also track completed tournaments, weekly recorded matches, active clubs and leagues, participant account conversion, 30-day player return, shelf shares, referral activation and paid conversion. Review these measures after each pilot before expanding the commercial rollout.
