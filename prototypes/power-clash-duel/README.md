# Power Clash duel preview

Run from this directory with Node 22+ and Bun 1.4.

    node build.mjs > /tmp/power-clash.tsx
    PORT=3000 bun /tmp/power-clash.tsx

Open http://localhost:3000 in two browsers. Create a duel in one, then enter its code in the other. Each player presses Ready. Both have up to 60 seconds to answer three questions before a four-second countdown and a 45-second fight. Use A/D, W, Q, F and G or the on-screen controls.

A correct answer adds 10 shield, the second halves dash cooldown from 1.6s to 0.8s, the third adds 8 damage to the first connecting attack. Health and perks reset every round. A loss costs one life. A tie preserves lives and breaks streaks. Three straight wins restore one missing life up to the initial cap.

Standalone single-process WebSocket experiment. Uses the original Review Lab Power Clash canvas drawing and four built-in Studio sets. Rooms expire after 30 minutes or 45 seconds after disconnect. No student accounts, production database, full class pairing or Cabinet access. This prototype requires WebSockets and a stable single instance. Preview use only.

Browser checks use two separate Chromium processes on Linux with playwright-core@1.55 and @sparticuz/chromium@140 installed and Chromium shared libraries available. Run node test.mjs URL and node draw-test.mjs URL. The second test waits for a full timed draw.
