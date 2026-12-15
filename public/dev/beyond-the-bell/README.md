# Beyond the Bell — prototype 0.1
Isolated development route: /dev/beyond-the-bell/ (not indexed or linked from public navigation).
A single-player, top-down school RPG vertical slice: six rooms, camera-following movement, collision, six NPCs, one complete quest, XP, credits, reputation and backpack, local device persistence, keyboard and touch controls.
Architecture: campus.js contains world, NPC and quest definitions plus pure state transitions. game.js contains the renderer, movement, input and persistence. style.css and index.html provide UI.
No shared navigation, production feature flags, accounts, classroom questions or existing mini-game adapters are changed. Those are follow-up integrations. No external dependencies.
Manual acceptance: start fresh; walk to office and interact with Rivera; walk to gym and talk to Jordan; visit library desk and collect slip; return to Rivera; verify 100 XP, 50 credits, 10 reputation, mysterious key, no duplicate rewards, save/reload and reset, touch controls, room walls and doorways. Browser/device and performance testing still required.

## 0.2 visual/exploration pass
Cached static campus art in art.js, directional avatars, smooth camera, minimap, five inspectable discoveries with saved journal, campus bounds, and HUD update throttling. All six original rooms and quest steps remain intact. No external art assets or shared site changes. Browser/device verification remains outstanding.

## 0.3 living school
school-life.js provides a persistent accelerated school clock (one in-game minute per two real seconds), five periods, day rollover, scheduled NPC navigation, four new NPCs, a repeat-safe notebook side quest and optional synthesized bell sound. Main quest NPCs stay in their original locations so the mystery cannot be blocked by timing. No attendance penalty or forced bedtime. Audio defaults off. Automated simulated tests cover all routes, time rollover, quest rewards and startup; real browser and Chromebook playtesting still required.

## 0.4 character ownership
profile.js contains save migration, customization, cosmetic catalog, store purchases, equipment, level thresholds, skill statistics, achievements and daily friendship progression. Local-only nickname; no user accounts or payments. Locker 108 in main hall; school store in cafeteria. Cosmetic equipment only; skill stats are currently descriptive, not gameplay modifiers. Browser/device validation remains necessary.

## 0.5 campus activities
Gym and library adapters import the existing Free Throws and Memory Match engine modules without modifying them. The classroom challenge has a local, shuffled five-question mixed-subject round; makeQuiz accepts a question array for future teacher question-set integration. Rewards scale by score, require minimum performance, and are capped at three rewarded runs per activity per school day. Practice remains unlimited. Activity records, skill points and achievements save locally. The school clock pauses during activities; closing an unfinished round awards nothing. Browser/device QA remains outstanding.

## 0.6 expanded campus
world.js defines second floor, outdoor grounds, locked archive, zone portals, per-zone collision and cached art, six new characters, eight optional discoveries, and Chapter 2. Existing ground-floor activities and NPC schedules remain unchanged; new-zone NPCs are stationary and new activity rooms are exploration-only for now. No new external assets. Simulated routes, portal arrivals and quest-state checks; real browser QA pending.

## 0.7 clubs
Six independent clubs, five ranks, rank rewards and exclusive president jackets. Three use existing activity results; three have simple daily observation projects gated by discoveries. More advanced club projects and other clubs remain future work.

## 0.8 school calendar
Five-day repeating event calendar, local simulated NPC opponents, one entry per event per school week, event-only rewards, science-specific question bank, and persistent standings records. Monday open house is a membership check-in, Tuesday quiz, Wednesday science quiz, Thursday shared hoops engine, Friday shared memory engine. Events do not also pay normal activity or club rewards. No real multiplayer/online leaderboard. Browser QA remains required.

## 0.9 quality pass
Game-first tabbed HUD, compact responsive layout, objective waypoint and minimap indicator, wall-aware nearby selection with exact-target priority, modal keyboard/focus isolation, viewport-only cached scene blit, minimap updates at 10 Hz, reduced background rendering during panels, subtle procedural atmosphere and sprite shading. Existing procedural artwork retained; no professional asset pack yet. Simulated QA is not equivalent to device benchmarking or browser playthrough.

## 0.10 original art and audio pass
assets.js supplies original procedural pixel-art characters with four directions, four walking poses plus idle, palette variants, cached portrait artwork, furniture details, and zone motion. Existing map collision data is unchanged. audio.js supplies an opt-in original synthesized theme, bell and cues; browser autoplay is avoided. No external art/music dependencies. This remains an interim handmade/procedural asset pass, not a commissioned commercial asset pack. Real-device/browser and art review still required.

## 0.11 environmental art kit
A single environment.js renderer replaces both independent ground and expanded-zone renderers. Original deterministic tiles, room themes, reusable cached furniture art, hall signage, sports markings, foliage and archive detailing are generated locally into static canvases. All collision/map/quest geometry unchanged. No external downloads. This is a purpose-designed procedural asset kit, not a hand-painted commercial asset pack. Browser visual verification still needed.

## 0.11.1 character visibility hotfix
Player and NPC sprites now paint directly to the main canvas with explicit opacity/compositing and restored transforms; portraits still use cached canvases. Player is rendered after atmosphere with a high-contrast halo and YOU label; the minimap includes NPC dots. Existing movement and save state are unchanged. Reported live visibility issue was not reproduced in a real browser; these changes remove the intermediate sprite canvas dependency and improve contrast.

## 0.11.2 movement hotfix
Keyboard capture uses physical key codes, focusable canvas, explicit reset on overlays, pointer capture fallback, window pointer release, and a non-destructive Resume controls button. Movement pauses only for visible dialogs/panels; journal focus no longer disables WASD or arrows. Render errors are surfaced without permanently terminating animation scheduling. Existing saves unchanged.

## 0.12.1 • Westwood art and character editor

See [design, evidence and integration roadmap](../../../docs/beyond-the-bell.md). The preview uses indexed sprite layers, capped costume caching, a shared live ID portrait, selectable hair and cap, campus decorations, a compact header and expanded view. All new artwork is original. Existing saves default to Sweep. Progress remains browser-local and separate per deployment origin. For local timing samples, append ?perf to the game URL and play with panels closed. No measurements are transmitted.

From the repository root run `node tests/beyond-bell-frame.mjs` and `node tests/beyond-bell-character.mjs`. The second test exercises state transitions and pixel definitions, not a browser playthrough.

## 0.12.2–0.12.3 • input and frame comparison

Tap durations are accumulated on input transitions as well as frames. Keep the 200 ms stall guard and 25 ms collision steps. The canvas hit test excludes letterboxing. The light overlay is cached by tint, and room details are painted at zone creation. Run `node tests/beyond-bell-motion.mjs` for movement, blur and hit testing.

Open the preview with `?bench` in a visible tab to compare four seconds each of full graphics, an empty screen and light graphics. Add `&reverse` to start with light graphics. The same timed inputs and initial state are used in both walking passes. Light mode uses a 720×405 backing canvas and skips atmosphere and ambient effects. It uses a disposable state, makes no save writes and reports locally. Reload without the query for ordinary play. JS time covers synchronous frame work, excluding asynchronous GPU presentation. Compare with `?perf` in ordinary play and repeat on target hardware before drawing device conclusions.

## 0.13.0 • Illustrated main hall study

Only the ground-floor main hall uses the new scene. The two 1536×1024 source sheets westwood-hall.webp and westwood-props.webp were generated specifically for Teach Arcade using OpenAI image generation on 2026-12-14 and encoded as WebP. No third-party game art. Combined transfer about 884 KiB before HTTP overhead. The decoded layers are composited once into a 3200×800 canvas. If an image fails the existing map stays playable. Original character sprites, saves, quests and collision geometry remain in use.

The camera, minimap and pointer use the same world-space zoom. Light graphics retain the illustration. Reduced motion suppresses motes and trophy glints. Run `node tests/beyond-bell-hall.mjs` alongside the existing movement, frame and character tests. Verify the office, library and gym thresholds visually and check locker 108 before broadening the style.

### 0.13.1 • Walkthrough corrections

A short timed transition prevents the original and illustrated walls remaining superimposed when the player stops on a threshold. Click areas include the raised cabinet, pinboard and locker as well as the detective satchel. A click still requires normal proximity and line of sight. A gold arrow points toward off-screen chapter objectives in the main hall.

## 0.13.2 • Public school hallway

The single westwood-school.webp atlas replaces the two decorative sheets in the running game. Generated with OpenAI image generation for this project on 2026-12-14, then encoded as WebP. The ground floor uses painted block, blue lockers, a refill station, sports case, classroom doors and vinyl tile. The hallway fern stamps have also been removed from the fallback rendering. Exterior landscaping is unchanged.

## 0.16.0 • The Missing Mascot investigation

Interview Jordan and Mr. Lee in either order, collect the checkout slip and rack tag, then use their time and emblem to choose a trunk upstairs. Case notes retain discovered evidence. Players can turn off the route guide and decide how Rivera announces the costume's return. Wrong guesses can be retried immediately.

Chapter payouts and the archive unlock remain unchanged. Earlier saves keep their progress, including saves already awaiting the hand-in. The case and route preference save on the current browser origin. Run `node tests/beyond-bell-mascot.mjs` for both endings, repeat protection and legacy saves.

## 0.17.0 • Doorways and room exploration

The ground and second floors share the same doorway animation and room camera. The hallway retains its close view. Inside, the camera frames the active room, follows movement within its bounds, and dims adjacent space. The exit direction stays visible, and the minimap continues to show the same floor.

`room-view.js` derives doorway anchors from each room's existing geometry. To add a room, supply its usual `id`, bounds, `door` center, and doorway `side`. A room can specify `viewWidth` in world units or `openAir` for a gate. A zone can specify its corridor or open-area view and any separate portal doors. Visual leaves never block movement or grant access. Existing portal rules still apply, including the archive lock. Reduced motion uses immediate door and camera states.

Run `node tests/beyond-bell-hall.mjs` to exercise approach, entry, room scrolling, exit, reduced motion, key-gated doors, and pointer projection.

## 0.18.0 • Westwood greenhouse

Take the east exit to the outdoor campus and follow the cross-campus path to the greenhouse. The glass room sits on the existing campus map and inherits the shared doorway, camera, and exit behavior. The planting bench is available without a quest or club membership.

Choose sunflower, purple coneflower, or basil. Planting places visible seedlings and watering changes the bed to the grown appearance immediately so it fits a short session. Players can replace a crop for free. The current crop and stage save with the local student, with an empty planter for older saves. This activity gives no account rewards or classroom credit. Run `node tests/beyond-bell-greenhouse.mjs` to check the walking route, camera, reachable bench, and persisted growth.

## 0.19.0 • Gym passage

The gym has a marked door to the athletic grounds. Use Interact at either side to cross, then follow the outdoor path east to the greenhouse or take the main-hall entrance back inside. The passage uses the existing zone transition and doorway rules. The original east entrance remains the main story's default route.

## 0.20.0 • Locker 108

Locker 108 has two display shelves and a free Westwood pennant. Use the labeled controls to place decorations, swap shelves, or put an item back in the collection. The existing outfit and locker style controls remain in the same panel.

After watering a greenhouse crop, take one clipping of that variety to decorate your locker. Collecting leaves the greenhouse plant intact. Older saves receive the starter pennant and empty shelves. The collection and placement save locally with the student.

## 0.21.0 • Five close-up discoveries

Look for the small interaction marker in Room 101, the library, science lab, art studio, and auditorium. The puzzle desk, bookshelf, lens workbench, print table, and stage light board use the same close-up panel. Choices and discoveries save locally. Auditorium lighting also changes the stage in the walkable world. The Campus tab shows discovered names and keeps unvisited spots unnamed. These are optional and leave XP and story progress alone.

## 0.22.0 • Keepsakes

Each close-up offers one optional keepsake. Solve the desk riddle or read the telescope engraving to unlock those two keepsakes. At the bookshelf, printmaking table, and light board, any selection reveals the collect button. Previous close-up choices still count when players revisit. Collecting adds the item once to Locker 108 without moving existing decorations or changing XP, credits, or quest progress.

## 0.23.0 • The Missing Star Chart

Read the Skywatch log on the library bookshelf and magnify the telescope plate in the science lab. Both clues are saved in either order. Compare the clues at the observatory display to restore its chart. The optional mystery adds a journal entry and makes the restored chart visible in the science lab.
