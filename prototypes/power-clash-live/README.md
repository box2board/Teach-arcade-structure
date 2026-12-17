# Power Clash • Two-player preview

Use Node 22 or 24. Run `npm install --omit=dev` and `npm start` in this folder. Open http://localhost:3000 in two browsers on the same machine. For separate devices on a trusted LAN, use the host machine's local IP and port 3000 on both devices. The host needs to allow inbound connections. Use a single Node process with same-origin WebSocket support. Classroom hosting, accounts and Cabinet are outside this preview.

Choose a fighter on each screen. Player one picks an arena, presses Host, chooses lives and a built-in topic, and creates a duel. Player two clicks Join duel and enters the six-digit code. Both press Ready. Each answers three questions in up to 60 seconds. Then a three-second countdown leads to 30 seconds of fighting. A/D move, W jumps twice, S drops through platforms, Q dashes, F punches and G kicks. Try F F G for Blitz.

One correct answer gives 10 shield, two halve dash cooldown, three add 8 damage to the first hit. Scores and perks reset each round. Lose a life on a loss. Ties preserve lives. Three consecutive wins restore one missing life up to the starting limit. Rooms live in memory for up to 30 minutes, with a 45-second disconnect grace period. Keep both tabs open. No persistent data. Anyone with the code can take an open seat.

For the automated Linux Chromium check, install dev dependencies with npm install and ensure Chromium runtime libraries and fonts are available. With the server running, run node test.mjs http://localhost:3000 012345 for six matchups across five maps, then node test.mjs http://localhost:3000 1 timer for a timer finish. The browser test uses two separate processes. It is intended for an isolated test environment only.

## Isolated hosted preview

The local server above is the original offline-development baseline. The hosted build uses network/index.html and network/api/duel.js. Run python3 build-preview.py /tmp/clash-preview with a new output directory and deploy that output to the dedicated Power Clash preview project. Only the preview environment needs DUEL_DATABASE_URL. Use a restricted runtime role with SELECT, INSERT, UPDATE, DELETE on this table in a dedicated preview database.

    CREATE TABLE duel_rooms(code text primary key, rev integer not null, expires bigint not null, body text not null);

No personal details or Cabinet records are required. Room data includes seat credentials. Keep the database private. Rooms expire after 30 minutes and expired rows are removed on subsequent room creation. Do not log request bodies or share URLs.

The server advances the 60 Hz simulation from saved state. On inputs, phase changes and periodic checkpoints it writes using a revision comparison. A conflicting writer reloads and replays. Each player has a sequence number to make retries safe. Two sockets in the same process can wake one another immediately. Other clients refresh via the shared database. The browser renews aging connections between fights and switches to same-origin POST after a socket failure. Horizontal movement is predicted while grounded. Server state remains authoritative for collisions and scores.

## Browser comparison

Install the dev dependencies from the parent package.json. From this directory run node network-test.mjs "$PREVIEW_URL" slow 10 and node analyze.mjs. Set PREVIEW_URL locally to the active share URL. Repeat with block 2 to force HTTPS, cut 2 for a mid-fight disconnect, or direct 2 without added delay. Remove previous generated round JSON files between separate runs or run in clean copies. Use these checks in a disposable Chromium test environment.

The slow run adds 40 ms to outbound and inbound WebSocket events and applies 3x CPU slowdown. The analyzer compares both screens and reports frame rates, frame gaps and input-to-first-drawn horizontal changes in ms (count, minimum, median, p95, maximum). It samples the first five directions per player per round. This excludes physical display latency. Tests cover duels only. No 15-room load claim.
