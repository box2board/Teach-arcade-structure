# Question set covers

## Inventory and release boundary

The website branch serves the Cabinet and Midway Mayhem. The host redirect points to a separate Classroom Studio service running the release/classroom-snow-day code. Its picker launches Snow Day Defenders. Review both changes together. Keep the identical covers directory and scripts in sync when promoting the two releases. The Docker changes include existing small tiles and the static handler permits those filenames. No changes to game rules, room APIs, database or uploads.

The shared inventory is public/review-lab/catalog.js. The six source manifests under question-bank generate 487 bank entries and portable JSON copies. Three older JS packs add Scientific Method, U.S. Constitution Basics and One-Variable Linear Equations. All 490 question lists were distinct when compared by sorted prompts. Studio's four featured file IDs are aliases retained for bookmarks. The sample, teacher sets, independent game packs outside the selectable catalog and SQL question versions do not add Originals. World War I, World War II, Digital Citizenship and Digital Illustration each occur twice. Use category and ID to disambiguate.

| Subject | Sets |
|---|---:|
| Math |130|
| Science |124|
| Social Studies |110|
| English Language Arts |70|
| Fine Arts |51|
| General Knowledge and Life Skills |5|

All 490 IDs have explicit assignments. 180 use an exclusive image and 310 share related artwork. No official ID depends on runtime fallback. Some shared illustrations are broad visual cues, particularly algebra, statistics, elementary literacy and life skills. They should not be used as instructional diagrams. Prioritize more specific art for these groups during future content revisions.

283 local WebPs total 3,995,124 bytes, averaging 14,117 bytes. 267 are existing Teach Arcade 384×256 Flat Arcade illustrations, contained within a reserved 16:9 frame. Their prompts and provenance are in docs/design/topic-tile-art.md and topic-tile-flat-prompts.json. The 16 new 640×360 exports add 503,324 bytes. Ten use public-domain file records on Commons and six use The Met's public-domain objects under CC0. See public/multiplayer/covers/registry.json for item URLs, attribution, changes and associations. Per-image fields override defaults by license. The credits page loads this file on demand.

## Maintenance

1. Read the questions and choose an existing suitable ID or verify the original item page, creator, reuse and modification rights, credits, sensitive content and any other restrictions. Never treat search results as licenses. Record the review date separately on new entries. Prefer first-party, CC0 or verified public domain. Keep uncertain material out.
2. For a new photograph run `python scripts/optimize-question-cover.py source.jpg museum-slug --focus 0.5 0.35` with Pillow installed locally. Inspect the result at card size. Focus values choose how to distribute the crop along each axis. Use a new slug when replacing an asset. Target below 80 KB.
3. Edit the registry only. Follow a neighboring record including id, path, sets, subjects, topics, title, creator, source, url, license, licenseUrl, attribution, accessed and changes. Match official IDs exactly. Explicitly override inherited fields if they differ. New license types require review and a defaults entry. Confirm required credit is visible at /multiplayer/covers/credits.html.
4. Run `node scripts/question-covers.mjs --write` then `node scripts/question-covers.mjs` from the root. Commit the generated index, registry and asset together. The checker rejects unknown and missing IDs, duplicate bytes and keys, stale indexes, orphan exports and incomplete records. It cannot certify licenses or editorial accuracy.
5. Import coverHTML from /multiplayer/covers/cover.js and include cover.css. Only registered keys are accepted. Selection uses coverId, official ID or sourceSetId, title or topic/category, subject, then universal puzzle art. A failed image retries the fallback once. The current Cabinet can pass its resolved ID to Studio. Named copies can inherit art by title. Renaming or copying ambiguous titles can lose that match. Future durable custom choices should persist a reviewed coverId on copy and share. No teacher image URLs or uploads are accepted.

## QA and performance

Local Chromium, three fresh contexts per configuration, median milliseconds to the first 16 Studio results or Midway search control. Slow profile used 5 Mbps down, 1 Mbps up and 100 ms latency. Requests include the document. Payloads are response body bytes on the local Node services, excluding headers. Production CDN compression and hardware will differ.

| Picker and width | Local ms before → after | Slow ms before → after | Requests | Body KB | Initial images |
|---|---:|---:|---:|---:|---:|
| Studio 1366 |96 → 124|928 → 945|6 → 17|374 → 486|8|
| Studio 390 |61 → 63|935 → 897|6 → 11|374 → 413|2|
| Midway 1366 |70 → 54|947 → 1038|11 → 22|119 → 281|8|
| Midway 390 |48 → 37|943 → 1044|11 → 16|119 → 203|2|

The old Studio embedded four images directly in HTML. The new views defer imagery beyond 220 pixels from the viewport. Search plus forced layout took at most 6.1 ms for the median six-query maximum across final configurations. Initial layout shift measured zero. Midway added about 0.1 seconds on the slow profile.

Both local services decoded all 283 images. Browser checks covered keyword and subject filtering, keyboard selection, show more, no results, bookmarks, failed image replacement, room creation and the Midway select. The 30-student Midway simulation, bank validation, 15 teacher-set tests, eight editor tests and 19 Cabinet workflow tests passed. Account tests use fixtures. Real school devices, signed-in cross-origin Cabinet handoff and a live classroom remain owner acceptance checks.
