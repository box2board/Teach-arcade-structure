# Beyond the Bell — prototype 0.1
Isolated development route: /dev/beyond-the-bell/ (not indexed or linked from public navigation).
A single-player, top-down school RPG vertical slice: six rooms, camera-following movement, collision, six NPCs, one complete quest, XP, credits, reputation and backpack, local device persistence, keyboard and touch controls.
Architecture: campus.js contains world, NPC and quest definitions plus pure state transitions. game.js contains the renderer, movement, input and persistence. style.css and index.html provide UI.
No shared navigation, production feature flags, accounts, classroom questions or existing mini-game adapters are changed. Those are follow-up integrations. No external dependencies.
Manual acceptance: start fresh; walk to office and interact with Rivera; walk to gym and talk to Jordan; visit library desk and collect slip; return to Rivera; verify 100 XP, 50 credits, 10 reputation, mysterious key, no duplicate rewards, save/reload and reset, touch controls, room walls and doorways. Browser/device and performance testing still required.

## 0.2 visual/exploration pass
Cached static campus art in art.js, directional avatars, smooth camera, minimap, five inspectable discoveries with saved journal, campus bounds, and HUD update throttling. All six original rooms and quest steps remain intact. No external art assets or shared site changes. Browser/device verification remains outstanding.
