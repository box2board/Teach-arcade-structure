# Beyond the Bell | Westwood High

## Product decision

Keep one school, a shared collection and two optional paths into play. A player with five free minutes can find a clue, fit out a locker and leave with the next lead saved. A teacher who only hosts games can collect the same core rewards without touching an RPG screen. Standard lessons and teaching tools must work with every reward service disabled.

This document separates the 0.12 prototype from proposed features. No account, wallet, service, or HQ changes are part of this branch.

## Takeover record

The handoff branch prototype/beyond-the-bell pointed to 6bf453e79093399bc6700da2cb0101ad734e7cd1. Vercel deployment BpXsWMh5DS48o98aRarHUbucr3eA matched. In Chrome, standing near an interactable triggered an invalid six-argument ellipse call and aborted drawing before the player and prompt. Commit 0cf4d875 fixed it and separated elapsed activity time from bounded motion. Keep the original branch as a reference.

In 0.12 the hall, room accents, sunlight, sprites and student ID use original code and indexed art. No external art or font licenses required. The five appearance options share one head renderer. The 0.12.0 Chrome walk from spawn to the office earned 10 XP and restored location, name and cap on reload. The separately triggered Development HQ check failed on the baseline because Vercel reported a missing development-hq/app root. Leave build configuration with the HQ owner.

### Inventory and engineering decisions

| Area | Keep | Next change |
|---|---|---|
| campus.js, world.js, school-life.js, exploration.js | Four zones, portals, collision, schedules, two chapters, notebook and discoveries | Separate interaction prerequisites from text. Use a stable ID for each clue. Test paths to every target each period. |
| clubs.js, events.js, activities.js | Six clubs and ranks, five rotating events, quiz, science and two existing solo engines | Move repeat policies to data. Replace static rival scores with seeded practice results per event, displayed before committing. |
| profile.js, input.js, frame.js | Local migration, closet, bonds, mastery, keyboard and pointer handling, elapsed clocks and bounded steps | Split save validation from presentation. Add migrations and warnings for unavailable storage. Keep local saves separate from account entitlements. |
| art.js, assets.js, character.js, environment.js, westwood.js, audio.js | Zone caching, shared portraits and costumes, synthesized audio | Use tile coordinates to align collision and props. Profile memory across all zones. Keep an asset register with creator, source, terms and attribution for any later imports. |
| index.html, style.css, polish.js, game.js | Canvas, journal, interaction priority, mini-map and responsive layout | First extract panel rendering and save handling. Next isolate interaction dispatch and scene drawing behind the current coordinator. Avoid a framework rewrite. |

The current coordinator mixes input, saves, panels, movement and drawing. Introduce a pure transition from state and action to next state and effects. The coordinator performs sounds, writes and focus changes once. Preserve the v1 save key, migrate a copy, and only replace the saved record after successful validation. Include an explicit local-only warning on shared devices. Never import local XP, items or balances as trusted awards.

## Play design

**Opening five minutes.** Begin in the main hall. The club display offers a missing mascot case, the locker offers a free starter decoration, and a student offers a quick notebook search. Pin one lead. Hide future solutions until discovered. Allow hints in text, disable automatic spoilers, and retain an optional route arrow. On return, show the last clue and who can help. Let players skip dialogue they have read.

**The Missing Mascot.** Interview Jordan and the librarian in either order. Compare a torn ticket with a costume rack tag. The ticket time excludes one witness and the matching patch identifies the theater trunk. Choose whether to return the repaired costume quietly or stage a reveal. Both paths award the key, with different dialogue and a photo for the locker. Wrong answers expose another hint and never consume an item. Existing completed saves keep the key or open archive state.

**The Forgotten Archive.** Match the crest on the key with a dated display upstairs. Rotate three yearbook images to reconstruct the observatory skyline. Offer a keyboard list with descriptive alternatives for each silhouette. Return the journal to Rivera to open the rooftop stairs. The first observatory puzzle aligns three landmarks visible from campus. Its reward is a star projector that changes the lighting of the player's room.

**Small independent stories.** Riley's notebook has a pressed leaf and a sketch. Visiting either the garden or art room unlocks a clue about the owner. A photograph collection uses only rendered campus scenes. Garden plots advance on completed adventures with no wilting. Locker projects combine found pins, posters, earned trophies and colors. Add a personal room only after placement, rotation, undo, storage and keyboard operation work at locker scale.

| Club | Signature activity | Persistent change |
|---|---|---|
| Athletics | Practice Free Throws or plan a relay | Team pennant in the gym |
| Academic | Solve a clue sequence or join a review | Display an annotated book |
| Theater | Arrange props and choose stage lighting | See the set during the rally |
| Detective | Compare testimony and evidence | Add a case to the archive |
| Art | Compose a tile mural | Install it in the hall |
| Gardening | Combine seeds and plan a plot | Grow courtyard flowers |

Keep five ranks and the existing jackets. Unlock a new activity, relationship scene or environmental change at each milestone. Give NPCs a routine, a personal objective and a remembered choice. Jordan can reveal a fear of performing. Riley can offer a garden shortcut after the notebook case. Start with those two relationships before adding more rooms.

**Calendar.** Keep the 17-minute active day for the baseline. Trial a voluntary end-day action after one meaningful interaction, with confirmation and a clear next-event preview. Keep missed events available as practice. Do not refresh account reward caps by changing the school day. Pause during menus, hidden tabs and dialogue. Compare an 8-minute day with voluntary advancement on short classroom sessions before changing the default. Never expire quest progress or use attendance streaks.

## Economy for a sandbox trial

Retain permanent XP and the existing level formula of 1 + floor(sqrt(XP / 50)). Levels 2, 3 and 4 require 50, 200 and 450 lifetime XP. Keep credits spendable, reputation as a story unlock, skills as local activity mastery, and achievements as one-time collectibles. No conversion between XP and credits. Avoid adding another spendable balance. No purchases with money, random paid items, trading, ads or public rankings.

| Proposed source | XP | Credits | Repeat rule |
|---|---:|---:|---|
| Valid participation or a substantive teacher session | 10 | 5 | First three distinct sessions per rolling 24 hours |
| Complete a five-session club challenge | 30 | 15 | Once per quest edition, no deadline |
| Complete an exploration case | 30 | 15 | Once per case |
| Optional club project | 10 | 5 | First three different projects per rolling 24 hours |
| Personal best or cooperation | 0 | 0 | One cosmetic badge per milestone |

These are trial values. Preserve existing chapter payouts locally. A first chapter currently gives 100 XP and 50 credits. Together both chapters yield 225 XP and 125 credits. The seven priced starter items total 165 credits. That leaves little need for repeat play, so test richer sinks before increasing awards. Keep 15–35 credit clothing, add 40–70 credit locker kits and 90–150 credit room themes. Core adventures remain free. Five eligible sessions across two days plus one challenge give 80 XP and 40 credits. Three sessions on one day give 30 XP and 15 credits, enough for a first purchase. Compare median sessions to first choice, balances after 5/20/50 sessions, and earning gaps by path using synthetic cohorts. Tune the shared cap if mixed paths compound too quickly. Practice remains available after caps and quest eligibility continues. Never tie primary progress to winning.

## Integration findings

Code audit against main 323dee556f6ed595f7fcaa4fa497637bef32a854. Code presence does not establish live configuration. Production account, availability and room health were not independently verified. No credentials or configuration are required for prototype play.

- api/teacher.js and lib/teacher/backend.js implement Supabase email verification, server sessions, origin checks, cabinet and account deletion. Reuse verified teacher identity. Saving a favorite does not demonstrate authorship. Require a committed, owned, reusable resource before awarding creation.
- lib/multiplayer/vercel.js forwards to the configured room service and includes teacher-account and feature availability handling. api/boats-live.js forwards room traffic. A join code, nickname or room player ID alone cannot establish persistent identity. Do not award transferable value until an approved binding exists.
- lib/multiplayer/minigames.js registers Red Light Green Light, Spotlight Sneak, Bumper Boats and Magnet Mayhem. Keep create, advance, input, snapshot, finished and results unchanged. Emit one eligible event at a finalized parent session boundary. Do not duplicate Midway board rewards. Preserve existing multiplayer ownership and transports.
- Free Throws and Memory Match are already imported from public/mini-games/games. Keep these adapters. Consider the shared Magnet Mayhem core for a future science club exhibit after profiling. Use the review catalog and stable subject IDs for deep links. Static game finishes remain practice until independently validated.
- Development HQ uses Next.js and Neon dependencies. Existing availability tests cover feature policy and middleware. Propose one default-off RPG route gate plus independent earn and spend switches. Verify direct URL and server enforcement before beta. Keep HQ administrative identity separate from player identity.

## Proposed shared contract v1

A trusted producer records a durable completion in its own transaction and queues a fact. A server worker converts that fact to the following minimal internal event. The browser never submits this object as proof.

```json
{
  "version": 1,
  "eventId": "evt_42",
  "source": "classroom",
  "sourceRecord": "session_81",
  "actorId": "opaque_17",
  "role": "student",
  "kind": "session.participated",
  "activityId": "review.team",
  "subject": "history",
  "status": "final",
  "occurredAt": "2026-12-14T16:20:00Z"
}
```

Source record and actor references are opaque internal IDs. Omit subject when unnecessary. Exclude names, answers, scores, question contents, emails, room codes, tokens and free text. Authenticate the producer and check the authoritative record, actor binding, role, eligibility version, timestamps and final status. Reject unknown versions, mismatches, abandoned sessions and page opens. Quarantine conflicting duplicates. A qualifying participation needs a finalized session with recorded meaningful actions, independent of correctness. Define equivalent accessible actions with the game owner. No reward for mere presence.

| Quest | Event and filters | Aggregation and reward |
|---|---|---|
| Arcade Adventurer | student, session.participated or game.completed, approved sources | Five distinct canonical sessions, club patch and trial bonus |
| Brain Booster | game.completed, Brain Arcade | Three distinct activity IDs, puzzle poster |
| World Explorer | session.participated, subject present | Three distinct subjects, map |
| Creative Teacher | teacher, resource.published, approved original owned set | First eligible resource, desk decoration |
| Classroom Innovator | teacher, session.hosted, real participants | Two distinct modes, club banner |

Definitions carry immutable ID, version, role, source allowlist, event kinds, filters, uniqueness key, target, grant ID and optional return NPC. Students choose a challenge with an NPC, leave through an optional approved link and return to a refreshed journal. Respect teacher-directed navigation. Allow teachers to collect from their cabinet. Credit only events after acceptance, including delayed delivery by occurrence time. Freeze the definition through completion. The fifth distinct session changes active to ready. Claiming changes ready to granted once. The NPC can replay the celebration without issuing another grant.

**Storage and settlement.** Prefer an existing approved transactional database after reviewing tenancy and cost. Keep a producer outbox, event receipt, enrolled quest, unique contribution, immutable grant ledger, wallet projection and inventory entitlement. Uniqueness constraints cover producer/event, producer/canonical record/actor/kind, enrollment/distinct key, actor/grant/edition and actor/item. Lock affected rows in a consistent order. In one transaction record receipt, evaluate indexed active definitions, insert contributions, advance progress and credit automatic grants. A claim transaction locks the enrollment, verifies entitlement, writes the grant and balances, then marks claimed. A purchase locks the wallet, checks catalog version, ownership and sufficient funds, debits and inserts the entitlement atomically. Return the original result on request retries. Correct errors with compensating ledger entries. Reconcile projections from the ledger. Keep a minimal tombstone for deduplication within the approved replay window.

**Client boundary.** A read-only bootstrap returns authorized progress, balances, owned items, equipped appearance and revision. Commands accept a quest or item ID, expected revision and idempotency key. Resolve actor server-side. Refresh on return and after mutations. Reject stale mutations and reload the latest view. Prototype fixtures use separate local storage and never sync balances. During outages continue gameplay, show pending status, retry bounded producer deliveries with backoff, and prevent spending stale balances. No database writes per frame, polling loop or new paid service. At 30 players and one host, one session generates at most 31 primary receipts before retries. Measure write amplification, monthly hosting usage and backlog before expansion.

**Governance.** Require documented school and student privacy review, approved identity design, data retention periods, deletion workflow, resource access tests and owner approval before connecting accounts. Keep guests local. No second login, public profiles, unrestricted chat or student identifiers in analytics. Enforce actor-scoped reads, administrator-only policy changes with revision history, separate preview data, rate limits and origin validation. Test deletion across progress, inventory, pending events, logs and backups under the approved policy. Disable earning and spending independently while preserving existing balances. Coordinate feature and infrastructure changes with their owners.

## Delivery order and acceptance

1. **P0 stability.** Run both Node tests. In Chrome finish both cases with ordinary movement, check all doors, dialogue, save recovery, overlays and input loss. Test pointer and real touch separately. Use ?perf on the preview for local three-second frame samples. Record p95, input delay, load time and memory on a school Chromebook at 1366×768 over ten minutes. Aim for 60 FPS and investigate sustained rates below 30. Cloud browser evidence cannot certify a Chromebook.
2. **P1 play.** Deliver the revised mascot puzzle, one club project, locker placement and hint controls. Validate keyboard-only completion, reduced movement, readable contrast, small screens, save migration and no soft locks. Keep a non-academic route through every core unlock.
3. **P1 simulated rewards.** Implement a fixture-only evaluator and test five unique events, replay, reordered delivery, interrupted claims, unauthorized roles, cross-account isolation and concurrent spends. Verify identical outcomes after reload. Trial voluntary days and economy cohorts.
4. **P2 controlled integration, approval required.** Verify hosting, student binding and privacy requirements. Start with one finalized hosted session and one teacher-owned resource in a private environment. Shadow-evaluate with no grants, reconcile, then enable test grants. Exercise recovery and deletion across devices. Obtain approval for costs or production changes.
5. **P3 private beta then launch.** Gate a small class, record accessibility and support findings, rehearse rollback and confirm normal teaching works with rewards disabled. Require explicit owner approval before merging or opening public access.
