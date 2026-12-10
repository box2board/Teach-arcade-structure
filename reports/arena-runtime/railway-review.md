# Hosted Midway classroom preview

Railway review deployment e8692aed-45f4-46ab-9592-b217aea6a582 serves source 4cac99959c6554b65d1ef6002d413f31042ef1b3. The previously deployed Scale 40 review version was ed5c5517-77f5-4ebb-ab5a-ea0f448920ee (source 93f40b729f871cfb97303108b2b06dd6bb3a13a2). The pilot uses the existing review service and its free-plan sleep setting.

* [Host Magnet Mayhem](https://flagship-scale-40-review-review.up.railway.app/multiplayer/?game=midway-mayhem&review=magnet-mayhem)
* [Host Bumper Boats](https://flagship-scale-40-review-review.up.railway.app/multiplayer/?game=midway-mayhem&review=bumper-boats)
* [Join as a student](https://flagship-scale-40-review-review.up.railway.app/join)

Each link launches a targeted Midway review. Create the room, join with its six-digit code on the preview host, choose a character and start from the teacher screen. Both hosted games passed with one Chromium teacher and two independently authenticated Chromium student contexts. The teacher saw the mini-game, a student's keyboard movement received a server acknowledgment, a refresh returned that student to the arena, and both students and the teacher reached final standings.

## Hosted input confirmation

Synthetic clients ran on one external test machine through its network proxy. Each class used thirty independently authenticated seats, four teams, a teacher, and one targeted round. Each seat submitted sequenced movement to the same authoritative arena and checked its own acknowledgment. Teacher and students agreed on the final standings. Both games used the same hosted service. These measurements cover the request, processing and response at the client, including network transit. They do not measure local input-to-pixel delay, remote movement smoothness or the server's compute time alone.

| Game | HTTPS connection behavior | Confirmed inputs | Median | P95 | P99 |
| --- | --- | ---: | ---: | ---: | ---: |
| Magnet Mayhem | Reopened for each request | 90 | 2,831 ms | 3,169 ms | 3,182 ms |
| Magnet Mayhem | Reused per student | 240 | 156 ms | 193 ms | 214 ms |
| Bumper Boats | Reopened for each request | 90 | 3,336 ms | 4,022 ms | 4,037 ms |
| Bumper Boats | Reused per student | 240 | 156 ms | 201 ms | 234 ms |

A first Magnet run received HTTP 429 after thirty students joined. A repeat completed. Simple health requests took 3.99 seconds for the first connection and 110–112 ms across four subsequent requests on the same connection. Connection setup strongly affects measurements on this path. A separate two-student Magnet browser sample of 180 animation-frame intervals measured 16.7/16.7/16.8 ms (median/P95/P99). Frame cadence alone does not establish smooth player movement. Magnet's synthetic input path yielded zero points on all four teams, so those standings confirm agreement only. Boats also exercised nonzero awards.

Reproduce the reused-connection trial with Python 3 from the repository root. The harness only targets this temporary review service.

```sh
python scripts/benchmark-hosted-review.py magnet-mayhem
python scripts/benchmark-hosted-review.py bumper-boats
```

## Classroom evaluation

Use one teacher laptop to host and project the round. Join from two school Chromebooks first, then repeat with a full class on school Wi-Fi. Have two students steer beside each other, reverse direction and compete for the same object. Have one reload during play. Compare what the teacher and both students see during the interaction and at final standings. Record device, selected transport, stalls, and whether steering, release and the other student's movement appear promptly. Avoid recording student names.

The 150 ms typical authoritative-confirmation target remains open. Physical Chromebook and school-network performance, classroom-size browser rendering, delivered snapshot timing by transport, and a complete hosted three-round educational session still need separate verification before a production decision.

## Steering transport and hosted movement retest

Review source `48b68c44e18e95ee49f9a4b6340e6185c61505cb`, deployment `f11d2936-8f8e-42f7-9e48-abe26622c70a`. The preceding review deployment was `02a103fd-7040-482a-ab66-ff48e84e0583`; the pre-fix comparison was `e8692aed-45f4-46ab-9592-b217aea6a582`.

The original hosted browser test showed the socket handshake being cancelled by the client. Steering also continued to use HTTP even after a socket became healthy. The review build gives the connection time to open while polling continues, sends ordinary steering on a confirmed healthy socket, uses acknowledged delivery for boosts, and reuses HTTP steering snapshots during fallback. A fresh boat direction can supersede an outstanding ordinary steering request.

The browser probe samples the position passed to the Magnet renderer. Six left/right starts were issued from one student browser. The clock starts immediately before sending the keyboard event. A change must move the pose more than half a world unit in the commanded direction between consecutive renders. This measures the render path and includes test driver overhead. A missing sample can also occur at an obstacle. The probe does not measure physical display latency or guarantee that every measured character is inside the camera view.

* Pre-fix, two students plus teacher, automatic transport: peer 153–542 ms, teacher 182–575 ms. No socket frames reached the controlling browser. A second pre-fix run gave 153–302 ms for the peer.
* Final review build, thirty independently authenticated students plus teacher: two student browsers and one teacher browser rendered the game. Twenty-eight HTTP clients supplied 450 additional confirmed inputs. For six direction changes the controlling player took 3–19 ms, the peer took 173–236 ms and the teacher took 143–252 ms. The controlling browser recovered from a failed socket attempt, received 37 socket snapshots, sent six socket inputs, and used HTTP for thirteen inputs.
* With both push transports deliberately blocked, a full-class trial returned HTTP 429 on a background input. The browser observed four of six peer direction changes, taking 163–368 ms for those four. This trial failed. A separate two-student test under overlapping load also missed two peer direction changes.
* Bumper Boats reached final standings in the teacher and both student browsers after directional steering and a boost request. Socket use varies by connection. This Boats playthrough used HTTPS. A school Chromebook and a physical school network remain untested.

The production release gate remains open. The healthy full-class result is a short sample; it cannot establish tail latency over a class period. The earlier HTTP acknowledgment benchmark and this direction-to-render benchmark measure different events.

To repeat the two-student browser probe, install Python Playwright and its Chromium browser, or set CHROMIUM_BIN to an installed Chromium binary. Run either command from the repository root. Use --test-proxy only in an isolated test environment with an intercepting proxy.

```sh
python scripts/benchmark-hosted-movement.py
python scripts/benchmark-hosted-movement.py --poll
```
