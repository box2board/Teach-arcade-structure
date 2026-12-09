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
