# Magnet Mayhem classroom runtime review

**Decision:** keep the continuous owner in preview. The trial supports the architecture for shared play. District networks, deployed routing and Chromebook hardware still need validation before adopting it across games.

## What changed

Main inspected at `c5529ac6`. The comparison base is PR #326 at `a3362551`, which already shares an arena reader, predicts local movement, interpolates classmates and sends changed steering immediately. Its HTTPS relay polls the room service. Controls update a persisted room or append to its pending control log. The engine is already authoritative. The shared ball, contested tickets, gates, prize crates, moving carts, camera, characters, lobby, private question authorization, board and rewards are existing systems.

Magnet now opts into an independently clocked owner in the existing Node room service. During a round it updates the original engine in memory at 30 Hz and sends public world frames at about 15 Hz. The classroom still uses its six-digit code and session. The active owner checks the seat, qualification, sequence, deadline, direction and rate. Inputs expire after 1.2 seconds. A player's browser predicts motion and smooths corrections. The teacher and other players consume the same public positions, tickets, effects and ball. Exact-distance collectible ties use the seed, item location and public player ID. The nearest eligible player within pickup radius wins each simulation step.

The service serializes one world per broadcast and can gzip it once for all HTTP subscribers. A slow viewer skips obsolete frames. A direct same-origin WebSocket subscriber can send steering and receive the same frames. Each browser starts with HTTPS push and ordinary HTTPS reads. On a direct room service that advertises a same-origin socket, the browser probes it and switches its incoming snapshots after two timely frames and a newer usable world update. A socket stall of 400 ms reopens the HTTPS stream, with polling available until a push path is fresh again. The browser periodically retries the socket during that round. Inputs remain sequenced HTTPS writes throughout a transport switch. The proxied deployment does not advertise a WebSocket endpoint. No school firewall exception is required by the protocol. School network compatibility needs an on-site trial.

The Node process exclusively locks a single SQLite file. It restores active matches at startup, checkpoints at least once per active second and on score changes, and commits the parent transition and scores together. An interrupted uncheckpointed movement interval can rewind. Use one service replica and a durable local volume. Distinct per-replica volumes cannot provide exclusive ownership. A distributed deployment would require keyed room routing and fenced ownership. Completed arenas release timers and subscribers. Stored rooms expire after a day.

The parent supplies the engine and the completion callback. The six-method game contract stays intact. The standalone RLGL Colyseus room demonstrates simulation and push cadence; using its standalone lobby would duplicate classroom identity. The Bumper Boats pilot relays controls to the room. The Flagship and Scale review deployments are separate prototypes. The static site uses Vercel and the repository also contains a Worker/D1 room implementation. Production's upstream configuration is private. These tests cover the Node implementation and a locally exercised Vercel handler. They do not establish which backend instance handled any individual live classroom.

PR #332's renderer study used 29 scripted peers. Existing Canvas measured 60 scene updates/s at 17.8 ms p95 and first update after 87 ms. Phaser software WebGL measured 56.2/s, 21.8 ms and 416 ms. Phaser Canvas measured 60/s, 17.0 ms and 222 ms. This trial preserves the current Canvas renderer and shared solo ball physics. The independent connections below measure networking separately.

## Results and method

`network.jsonl` contains equivalent localhost service trials with 2, 10, 20, 30, 40 and 64 student sessions plus a teacher and two simultaneous 30-seat rooms. Every seat joined with a distinct identity, subscribed over a real TCP connection and sent controls. The harness asserts the acknowledged sequence, room-specific public IDs and reconnect identity. The three-second samples reveal bottlenecks but are too short for sizing a fleet. The mixed trial includes both WebSocket and HTTP subscribers. Its wire byte counter covers only HTTP writes.

| 30 students + teacher | Request-driven | Continuous owner |
|---|---:|---:|
| Accepted control requests | 450 | 450 |
| Frames received per viewer per second | 10.8 | 15.2 |
| Frame gap p50 / p95 / p99, ms | 91.6 / 93.8 / 129.3 | 66.4 / 70.3 / 72.1 |
| Input acknowledgment p50 / p95 / p99, ms | 1.86 / 3.94 / 5.75 | 1.81 / 4.66 / 11.28 |
| Measured SQLite read / write statements | 484 / 450 | 0 / 7 |
| Service CPU milliseconds per second | 221 | 165 |
| Service resident memory, MiB | 72 | 66 |
| HTTP stream bytes on wire, KiB/s per class | 2,392 | 798 |
| Decoded stream bytes, KiB/s per class | 2,392 | 3,361 |

The baseline sent uncompressed frames. Both compression and the owner contribute to the results. At 64 seats the experimental owner sent 3,071 KiB/s of HTTP stream data, and the 99th percentile gap was 115 ms. Acknowledgment measures acceptance by the engine. It excludes travel through a real school network and the subsequent frame showing the outcome. Aggregate CPU is process CPU over wall time. The diagnostic step duration in the two-classroom run measures engine advance only.

The browser harness renders a controlled student, a second student and a teacher in separate Chromium contexts. Another 28 authenticated seats send input and receive frames. It records key events against actual Canvas draw positions, checks motion for jumps, unintended reversals and freezes of at least 100 ms during sustained steering, and validates that every commanded start/stop was drawn. The sample includes 12 starts and six stops per view. Open the logs for individual measurements.

* With 150 ms delay each way, peak visible transition time on a peer or teacher was 404 ms on the baseline and 387 ms on the continuous stream. P95 frame time stayed around 16.7 ms. The sampled steady movement passed the discontinuity checks in both builds.
* With streaming and sockets blocked and the same delay, the teacher took up to 684 ms to show a change. One stop was accepted after 154 ms but first received by the teacher after 630 ms. Rendering at 60 FPS cannot recover that missing observation.
* The healthy trial used 20 ms each way and 4× Chromium CPU throttling. Local starts took 0–16 ms and stops 22–35 ms. All sampled changes on the peer and teacher were drawn within 122 ms.
* The impaired trial uses a 45 ms base each way, deterministic additional request/response jitter and intentional omissions from the relay's stream writes. This models application delivery failures, not packet-level TCP retransmission. See the raw log for gaps, omissions and drawn transitions.
* The owner recovery test interrupts both transports, rejects duplicate/out-of-order input, tests control expiry, rejects another owner on the same file, kills/restarts the server during play, restores a seat, then verifies final team scores across another restart. A separate deterministic fixture verifies single awards for both ordinary and golden tickets in either roster order.
* Existing classroom tests exercise the private question set, all four mini-games, scoring, qualification and reconnect with 30 simulated students and four teams. That rules test is distinct from the independent network and browser trials.

## Cost envelope

At Railway's published $0.05/GB egress rate, extrapolating measured HTTP stream bytes over a 40-second 30-seat round gives approximately $0.0049 baseline and $0.0016 continuous per class. At 1,000 such rounds those components would be $4.90 and $1.63. The measured CPU at $0.00000772/vCPU-second gives roughly $0.000068 and $0.000051 per round. Memory at $0.00000386/GB-second continues to accrue on an idle always-on service. Two simultaneous classes share process memory. Abandoned active rounds still tick until their deadline. An empty service has no arena timer.

These illustrative figures exclude subscription minimums, disk, request/response traffic, TLS, idle hosting and Vercel relay time/egress. The Node fetch relay can expand compressed origin frames. Direct-origin stream savings cannot be applied automatically to the full delivery path. SQLite statement counts do not measure billable D1 rows. Existing invoice and regional relay usage are unverified. A complete monthly production price therefore remains open. See [Railway pricing](https://docs.railway.com/reference/pricing/plans), [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [Vercel pricing](https://vercel.com/docs/pricing).

## Reproduce and play

Use Node 24, run from the repository root, and use a temporary writable SQLite path outside the repository.

```sh
npm ci
MIDWAY_CONTINUOUS=true MIDWAY_REVIEW=true MIDWAY_DB=/tmp/midway-review.sqlite npm run dev:midway
```

Open `http://localhost:4173/multiplayer/?game=midway-mayhem&pilot=magnet-mayhem` as teacher, open the lobby, and join from two separate browser profiles at `http://localhost:4173/join`. Start after both seats connect. The shortcut launches the integrated 40-second Magnet round. For the complete question/board flow use `/multiplayer/`. To compare with the prior engine, stop the process, use a fresh database and run without MIDWAY_CONTINUOUS.

```sh
node --test tests/continuous-arena.mjs tests/midway-*.mjs tests/boats-pilot.mjs tests/magnet-fairground-hazards.mjs
node scripts/benchmark-arena-runtime.mjs
BENCH_MODES=mixed BENCH_SEATS=30 node scripts/benchmark-arena-runtime.mjs
BENCH_MS=31000 BENCH_MODES=continuous BENCH_SEATS=30+30 node scripts/benchmark-arena-runtime.mjs
CHROMIUM_BIN=/path/to/chromium node scripts/benchmark-midway-movement.mjs --continuous
CHROMIUM_BIN=/path/to/chromium node scripts/benchmark-midway-movement.mjs --continuous fallback
CHROMIUM_BIN=/path/to/chromium ONE_WAY_MS=20 node scripts/benchmark-midway-movement.mjs --continuous --throttle
```

## Preview, school trial and migration

A public Vercel frontend preview needs an isolated continuous Node room upstream with a persistent volume, the preview-scoped authenticated room URL/key and MIDWAY_CONTINUOUS_RELAY=true. Never point classroom tests at the production database. Existing Railway review services already serve other prototypes. A static preview alone cannot host this timer. No public end-to-end continuous-mode preview was verified.

For a school trial use that isolated HTTPS preview with the teacher and 30 district devices. Record device/browser, time to first playable frame, stream or polling path, input-to-first-draw and peer/teacher confirmation during turns, stops, ball collisions and contested tickets. Open two sessions side by side, steer in opposite directions, interrupt one student's network, rejoin, and verify the character and round result. Repeat with streams blocked and on touch. Extend testing across full periods and simultaneous classrooms. Physical Chromebook, iPad, school firewall and long-duration fleet measurements remain outstanding.

For additional games, register their existing engine, use a public snapshot, define control validation/expiry for each action, identify the events requiring durable checkpoints, and test recovery and deterministic contests for that game's rules. Boats needs one-time boost and collision/ticket tests. Spotlight needs cover and lamp-time consistency. RLGL needs red grace/finish ordering. Treasure Trail needs single-owner chests. Raceway needs checkpoint and finish order. Snowball games need authoritative projectile hits and bounded lag compensation. Add each only after its own independent-session, mixed-network and school-device checks. The lobby, networking and parent reward conversion stay shared.

## Classroom entry and blocked-stream follow-up

Tested application tree `3204d16d` from PR #326 commit `b66efe99`. A teacher opened the two-team Magnet pilot through the host form. Two independently authenticated Chromium contexts entered the displayed room code at /join, chose fox and frog, and entered the arena when the teacher clicked Start. The teacher and both students rendered the game. One student steered with the keyboard and reloaded into the active arena; the other used a touch-emulated direction button. All three reached Final standings. This used the local Node service.

The 30-seat healthy-network fallback trial blocked both sockets and streams with 20 ms one-way simulated delay and 4× Chromium CPU throttling. The local student's longest start was 16 ms and longest stop was 67 ms. The peer's longest transition was 167 ms; the teacher's was 186 ms. No sustained freeze of 100 ms or more was detected in the sampled trajectories. Snapshot streaming supplied zero frames, confirming this run exercised polling. Compare browser-healthy-fallback.log with browser-healthy.log and browser-continuous-fallback.log.

Hosted verification on the same commit reached the Vercel preview but a POST to /api/multiplayer with the catalog action returned HTTP 503 (multiplayer hosting unavailable). The three Railway review services are assigned to RLGL, Flagship Scale and Flagship World. A classroom link requires a reachable, isolated Node upstream and preview-only relay configuration.

## Second engine trial: Bumper Boats

With MIDWAY_CONTINUOUS=true and MIDWAY_CONTINUOUS_BOATS=true, an ordinary Midway Boats round uses the same owner, clock, checkpoints, authenticated feed, fallback reads and completion path as Magnet. The original connection-comparison pilot retains its legacy transport and diagnostics. For a direct local review launch use MIDWAY_REVIEW=true and open `/multiplayer/?game=midway-mayhem&review=bumper-boats` on the review host. Students enter through `/join`.

The six required game methods are unchanged. Engines opted into continuous ownership additionally expose a synchronous checkpointKey(state), a comparable value that changes on events requiring an early save. Magnet tracks points. Boats tracks individual scores and whether the one-time golden ticket spawned, so simultaneous spills and pickups cannot mask a change to ownership. The owner also saves at its regular interval. Midway's reward module converts the engine's raw results to team scores.

The benchmark supports BENCH_GAME=bumper-boats and BENCH_FINISH=true. In a direct localhost comparison, 30 independently connected riders and a teacher received 10.8 updates/sec on legacy and 15.0 on continuous HTTPS. P95 frame delivery gaps were 95.33 and 69.78 ms. P99 input acknowledgments were 10.32 and 24.92 ms. These are network samples from seven seconds of steering, not measurements of input-to-pixel latency. For the full scoring check the harness sends inputs for 35 seconds of a 45-second round, rejoins a seat, and checks that every student's final award adds up to the teacher's standings. Raw results are in boats-network.jsonl.

```sh
BENCH_GAME=bumper-boats BENCH_SEATS=30 BENCH_MODES=legacy,continuous BENCH_MS=7000 node scripts/benchmark-arena-runtime.mjs
BENCH_GAME=bumper-boats BENCH_SEATS=30 BENCH_MODES=mixed BENCH_MS=35000 BENCH_FINISH=true node scripts/benchmark-arena-runtime.mjs
```

A separate local Chromium playthrough used the actual teacher form, two student contexts, six-digit join, fox and frog characters, keyboard steering and a touch-emulated boost. Both controls produced accepted server inputs. A rider refreshed during the game and returned to the arena. Both students and the teacher reached final standings. School devices and hosted network latency still need a dedicated trial.
