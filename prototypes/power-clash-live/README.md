# Power Clash • Two-player preview

Use Node 22 or 24. Run `npm install --omit=dev` and `npm start` in this folder. Open http://localhost:3000 in two browsers on the same machine. For separate devices on a trusted LAN, use the host machine's local IP and port 3000 on both devices. The host needs to allow inbound connections. Use a single Node process with same-origin WebSocket support. Classroom hosting, accounts and Cabinet are outside this preview.

Choose a fighter on each screen. Player one picks an arena, presses Host, chooses lives and a built-in topic, and creates a duel. Player two clicks Join duel and enters the six-digit code. Both press Ready. Each answers three questions in up to 60 seconds. Then a three-second countdown leads to 30 seconds of fighting. A/D move, W jumps twice, S drops through platforms, Q dashes, F punches and G kicks. Try F F G for Blitz.

One correct answer gives 10 shield, two halve dash cooldown, three add 8 damage to the first hit. Scores and perks reset each round. Lose a life on a loss. Ties preserve lives. Three consecutive wins restore one missing life up to the starting limit. Rooms live in memory for up to 30 minutes, with a 45-second disconnect grace period. Keep both tabs open. No persistent data. Anyone with the code can take an open seat.

For the automated Linux Chromium check, install dev dependencies with npm install and ensure Chromium runtime libraries and fonts are available. With the server running, run node test.mjs http://localhost:3000 012345 for six matchups across five maps, then node test.mjs http://localhost:3000 1 timer for a timer finish. The browser test uses two separate processes. It is intended for an isolated test environment only.

## Isolated Vercel preview

Run `python3 build-preview.py /tmp/clash-preview` with a fresh output path. Use the generated directory as the root for a preview deployment in the dedicated Power Clash project. No production target is required. Keep the share token out of source control.

This configuration is for one short two-player test at a time. The WebSocket function uses 300 seconds max duration, a single region and in-process room state. Multiple instances do not share rooms. Two clients routed to separate instances may fail to pair. A cold start or function shutdown can clear the room. Do not rely on this configuration for class tournaments.
