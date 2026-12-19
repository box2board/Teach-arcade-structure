# Arcade Pass — isolated v1 prototype

Direct preview route: /arcade-pass/ (noindex; no global navigation entry yet).
This is an optional **single-player, self-directed** mode; no change to the other
game launch paths, mini-game runtime, question-bank authoring, teacher assignments,
account infrastructure, or HQ. The initial pilot game is RV Road Trip Mayhem only. Future games are deferred
until separately approved. The card uses a local WebP frame sampled from the
game's actual Canvas 2D rendering code, with ordinary game inputs simulated for the
capture. They are not stock illustration or generated game art. Revisit image-library
inventory/placement workflows before production launch.

## Rules
- Choose any eligible public built-in Review Lab question set (at least ten valid
  questions). Uses existing catalog, filters, loader, answer contract and shuffler.
- Ten distinct correct answers earn five minutes, cap fifteen minutes. Wrong answers
  receive feedback; they return to the end of the deck; no points for repeated submits.
  Closing a challenge discards that attempt. Previously earned gameplay is not lost.
- Time is stored in sessionStorage, no accounts or student information. It counts
  down while an eligible game frame is open, including in-game menus and pauses.
  A student can exit to preserve unused time; reopening starts a new game session.
- A deadline (not tick-counting) protects against background timer throttling.
  Refreshing recovers unused time and closes a game; no reward awarded twice.
- At zero, the game frame is destroyed and the library relocks. No unfinished game
  state is promised. The launcher does not count loading time before the frame is ready.
- The existing availability API and the game route's middleware both remain in force.
  Missing/blocked games do not consume a pass. The arcade checks availability on
  entry and again before launch; an already running game is not monitored continuously.
- The embedded same-origin games are trusted first-party content. The iframe blocks
  top navigation and popups as a convenience; the launcher returns home on game links.
  RV Road Trip Mayhem does not require new game-engine code.
- This is a client-side **motivational gate**, not an enforcement/security boundary:
  direct game URLs, devtools, copied tabs or edited storage can bypass it. Teacher
  assignments need a server-authoritative assignment/session and access model.
  No teacher UI, new analytics, DB or changes to standalone game functionality in v1.

## Validation
Run `node --test tests/arcade-pass.mjs`. Browser preview checklist:
1. Verify at 1366x768, 1024x768 and a narrow touch viewport; artwork loads.
2. Browse topics, filter/search, answer incorrectly then correctly, verify count.
3. Earn play time; launch RV Road Trip Mayhem, interact, return, check balance does not decrement
   in library; reload; earn again; verify unlocked and capped to 15 minutes.
4. Wait for zero, verify frame is destroyed, library relocks, and earn again.
5. Configure a game unavailable using an isolated test environment, verify it stays blocked.
6. Confirm no change to existing URLs or modes. Review noindex, image inventory, accessibility,
   and HQ feature registration before approving a public navigation link.
