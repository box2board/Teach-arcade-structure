# Magnet Mayhem renderer pilot

**Keep the custom Canvas renderer as the classroom default.** Phaser can reuse this game's authoritative multiplayer engine. The pilot sharpened score feedback and made animations easy to author, but added client weight and startup time. The fallback matched the original's frame rate while consuming more JavaScript heap. Software WebGL had the least CPU headroom. A class deployment would need a hardware-accelerated Chromebook test before making a renderer decision for that device fleet.

[Play the Phaser round](https://teach-arcade-structure-git-experi-d44aee-ash-christies-projects.vercel.app/experiments/magnet-mayhem/?view=phaser) · [Compare both games](https://teach-arcade-structure-git-experi-d44aee-ash-christies-projects.vercel.app/experiments/magnet-mayhem/?view=both)

## What is being compared

Base commit `dcef3552` contains a standalone magnet table and a larger multiplayer fairground. This comparison uses the fairground in both panes. Each round starts with the same seed, 29 scripted classmates, the existing 30 Hz room simulation, and one controllable player. Each pane accepts its own input. Run one pane at a time for measurements. Spectator view shows the whole fairground. Add `&canvasFallback=1` to the Phaser URL to try the Canvas backend.

In Midway, append `magnetRenderer=phaser` to the **game page** query on each participating preview client. The selection belongs to that browser page. Other clients in the room can keep using the original renderer. The host uses its existing client for legacy rooms. The pilot needs the normal build to copy the locked Phaser distribution and its license into the static output.

## Measured results

| Metric | Original Canvas | Phaser WebGL, software graphics | Phaser Canvas |
|---|---:|---:|---:|
| Scene updates per second | 60.0 | 56.2 | 60.0 |
| 95th-percentile interval between updates | 17.8 ms | 21.8 ms | 17.0 ms |
| Navigation to first scene update | 87 ms | 416 ms | 222 ms |
| Renderer main-thread task time / wall time | 23% | 98% | 26% |
| Used JavaScript heap at sample end | 3.2 MiB | 8.1 MiB | 6.1 MiB |
| Subresource response bodies over local HTTP | 3.59 MB | 4.79 MB | 4.79 MB |
| Keydown to observed pose change, median | 6.8 ms | 0.4 ms | 4.9 ms |
| Keydown to accepted local simulation input, median | 59.7 ms | 37.3 ms | 54.2 ms |

Headless Chromium 158.0.8127.0 on Linux at 1366 × 768, device pixel ratio 1. Two fresh browser contexts per backend in mirrored order. Eight alternating steering presses per run, around six seconds of gameplay per sample. Table entries average the two runs except the input rows, which pool 16 samples per backend. CPU is the Chrome DevTools Performance TaskDuration delta on the page, including the local simulation. Heap excludes GPU textures, native allocations and other processes. HTTP byte counts exclude the document and headers. Local HTTP served uncompressed files. School network and Vercel transfer sizes will differ.

The input probe timestamps the first changed pose prepared by the client. Phaser still needs to submit that scene to the renderer, and the compositor and panel have their own timing. The sub-millisecond WebGL number cannot establish a visible latency advantage. Canvas can draw a placeholder before decoding the fairground PNG, while Phaser preloads it. The startup number measures the actual paths a student encounters. No physical Chromebook, managed Chrome policy, hardware GPU, school Wi-Fi or internet round trip was measured. Two short runs establish the size of the tradeoff in this environment, with limited precision for small differences.

## Multiplayer, visuals and architecture

| Area | Existing Canvas | Phaser prototype |
|---|---|---|
| Physics, score, rewards | Room advances the simulation and awards tickets | Same engine, snapshot schema and results. No client physics or score authority |
| Network and input | Midway polls input, sequences packets, suppresses acknowledged repeats and smooths player motion | Same host, packet generation, polling interval and prediction |
| Scene | Cached fairground and immediate-mode drawing functions | Same board and portrait art uploaded to textures. Persistent display objects for avatars, ball, pickups and hazards |
| Camera and navigation | World transform, spectator overview, minimap and offscreen ball guide | Phaser camera uses the same shared world bounds and predicted pose. Own minimap and edge guide |
| Effects | Score text position calculated from snapshot age | Score labels tween upward and fade. Gold ticket pulses. Tethers and polarity indicate magnet state |
| Maintenance | Custom drawing code and a requestAnimationFrame loop | Explicit engine initialization, resize, backend selection, texture creation, display object lifetime and teardown. Shared input and game rules reduce drift, but visual changes need review in two renderers |

The artwork determines most of the appearance. Phaser's tween API made the score and gold-ticket effects straightforward. The original has more detailed bumpers and a dashed animated pull tether. No timed developer study was performed. The pilot demonstrates an authoring advantage for animated objects, with no measured net reduction in development time. A future game with many animated sprites and camera sequences could justify an engine trial on its own merits.

The repository's 30-student Midway test exercised all four minigames, reconnect, room state, 30 participants in Magnet Mayhem and once-only rewards. Browser smoke checks mounted the real Midway host with a 30-player snapshot, sent steering through its input method, confirmed acknowledgement suppression, then remounted as a spectator and checked disposal. These tests cover different layers. Neither measures 30 physical browsers competing for wireless airtime. No paid service is required.

## Reproduce

1. Run `npm ci && npm run build` and serve `public` with `python -m http.server 8000 --directory public`.
2. With Python Playwright installed, run `CHROMIUM=/path/to/chromium python scripts/pilot/benchmark.py http://127.0.0.1:8000/experiments/magnet-mayhem`. The script prints one JSON record per run. Archived samples are in [chromium.jsonl](chromium.jsonl).
3. Run `node scripts/test-magnet-mayhem.mjs` and `npm run test:midway`. Run the companion browser check with the same CHROMIUM setting and base URL using `python scripts/pilot/smoke.py`. It also plays both views to completion and compares the unattended scores.
4. For a hardware decision, repeat single-view runs on the oldest supported Chromebook with its usual acceleration policy. Compare first ready frame, p95 frame intervals, and filmed key-to-display latency. Then compare a mixed-renderer class joining the same test room, including the teacher overview and reconnect. A material gain in that setting would justify reconsidering adoption.
