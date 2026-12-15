# Question set covers

## Inventory and release boundary

The website branch serves the Cabinet and Midway Mayhem. The host redirect points to a separate Classroom Studio service running the release/classroom-snow-day code. Its picker launches Snow Day Defenders. The website owns the cover registry, assignments, WebPs and render tools. Make routine cover changes on a website feature branch only. Classroom Studio keeps a verified fallback for slow networks, rollbacks and independent previews. Game rules, room APIs and account data are separate from this release process.

## Publishing cover data

The website build validates every official ID against the freshly generated question bank. It checks that both index.js and library-v1.json match the registry and the asset fingerprints. The manifest contains only public lookups, asset slugs and truncated SHA-256 fingerprints. Use a new slug for replacements to avoid stale caches. Run `node --test scripts/test-cover-release.mjs` after changing the resolver or release format.

Production Studio renders its backup immediately. Once per page it requests https://www.teacharcade.com/multiplayer/covers/library-v1.json without credentials or a referrer. The browser can cache it for five minutes. Only the production play origin receives cross-origin read access. A new page can pick up published assignments without a Studio deployment. Preview builds stay isolated. Unchanged files use local copies. New or changed images load on demand from the website. A failed image retries its local assignment and then the universal fallback. The Studio credits page links both collections.

Keep v1 compatible with IDs and subject keys still in the classroom backup. Coordinate ID retirements and schema changes across both releases. A timeout, missing key, unsupported version or invalid index leaves the backup active. Publish the website first and verify the manifest and credits before promoting Studio. A website rollback restores previous assignments after cache expiry and page reload. Removing a file for rights reasons also requires removing it from the classroom backup and invalidating caches. New question content and component code still follow the separate classroom release process.

## Original inventory

The shared inventory is public/review-lab/catalog.js. The six source manifests under question-bank generate 487 bank entries and portable JSON copies. Three older JS packs add Scientific Method, U.S. Constitution Basics and One-Variable Linear Equations. All 490 question lists were distinct when compared by sorted prompts. Studio's four featured file IDs are aliases retained for bookmarks. The sample, teacher sets, independent game packs outside the selectable catalog and SQL question versions do not add Originals. World War I, World War II, Digital Citizenship and Digital Illustration each occur twice. Use category and ID to disambiguate.

| Subject | Sets |
|---|---:|
| Math |130|
| Science |124|
| Social Studies |110|
| English Language Arts |70|
| Fine Arts |51|
| General Knowledge and Life Skills |5|

All 490 IDs have explicit assignments. 228 use an exclusive image and 262 share related artwork. Across 338 assigned images, 68 serve two sets and 42 serve three. A further parabola plot is reserved for the Quadratic Functions topic. The checker warns when an image appears on more than three sets. Review repeated art within subjects before adding another use. No official ID depends on runtime fallback. Some shared covers are conceptual cues, especially for abstract topics. The generated subject-page artwork is excluded from all picker paths including error recovery.

339 local 640×360 WebPs total 5,939,746 bytes, averaging 17,521 bytes. The collections include 78 Art Institute of Chicago works, 16 Met works, 60 Commons files, 22 NASA images and 17 Natural Earth map crops. The registry classifies 126 as CC0 and 67 as public domain. The other 146 are original diagrams and worked examples. The March on Washington archive image was resampled from 588 pixels wide. Regenerate diagrams and examples from the repository root with `python scripts/render-question-diagrams.py` and `python scripts/render-cover-examples.py` using NumPy, Matplotlib and Pillow. Inspect exports before committing them. See public/multiplayer/covers/registry.json for item URLs, attribution, changes and associations. Per-image fields override defaults by license. The credits page loads this file on demand.

## Maintenance

1. Read the questions and choose an existing suitable ID or verify the original item page, creator, reuse and modification rights, credits, sensitive content and any other restrictions. Never treat search results as licenses. Record the review date separately on new entries. Prefer first-party, CC0 or verified public domain. Keep uncertain material out.
2. For a new photograph run `python scripts/optimize-question-cover.py source.jpg museum-slug --focus 0.5 0.35` with Pillow installed locally. Inspect the result at card size. Focus values choose how to distribute the crop along each axis. Use a new slug when replacing an asset. Target below 80 KB.
3. Edit the registry only. Follow a neighboring record including id, path, sets, subjects, topics, title, creator, source, url, license, licenseUrl, attribution, accessed and changes. Match official IDs exactly. Explicitly override inherited fields if they differ. New license types require review and a defaults entry. Confirm required credit is visible at /multiplayer/covers/credits.html.
4. Run `node scripts/question-covers.mjs --write` then `node scripts/question-covers.mjs` from the root. Commit both generated files, registry and asset together. The checker rejects unknown and missing IDs, duplicate bytes and keys, stale indexes, orphan exports and incomplete records. It cannot certify licenses or editorial accuracy.
5. Import coverHTML from /multiplayer/covers/cover.js and include cover.css. Only registered keys are accepted. Selection uses coverId, official ID or sourceSetId, title or topic/category, subject, then universal puzzle art. A failed image retries the fallback once. The current Cabinet can pass its resolved ID to Studio. Named copies can inherit art by title. Renaming or copying ambiguous titles can lose that match. Future durable custom choices should persist a reviewed coverId on copy and share. No teacher image URLs or uploads are accepted.

## QA and performance

Baseline and first open-collection release (221 images), local Chromium at 768 pixels tall. On initial load Studio requested 8 covers at 1366 pixels wide and 2 at 390 pixels, with total response bodies of 580 KB and 404 KB respectively. Midway requested 8 and 2, totaling 400 KB and 192 KB. Before adding covers, Studio had 374 KB including four embedded images and Midway had 119 KB. Layout shift was zero on all four new loads. The observer defers covers beyond 220 pixels from the viewport.

Under simulated 5 Mbps down, 1 Mbps up and 100 ms latency, three fresh browser contexts per configuration gave these median milliseconds from navigation to the first 16 Studio results or Midway search field. Studio before → after was 1284 → 1212 at 1366 and 1208 → 1180 at 390. Midway was 1424 → 1443 and 1425 → 1422 respectively. These measure UI availability, not completion of all downloads. Small differences are within run variability.

The initial release passed local decoding of all 221 images. Browser checks covered keyword and subject filtering, keyboard selection, show more, no results, bookmarks, failed image replacement, room creation and the Midway select. The 30-student Midway simulation, bank validation, 15 teacher-set tests, eight editor tests and 19 Cabinet workflow tests passed. Account tests use fixtures. Real school devices, signed-in cross-origin Cabinet handoff and a live classroom remain owner acceptance checks.

After expanding to 339 covers, both local pickers decoded every image at 640×360 and resolved all 490 assignments. Initial requests stayed at eight images on desktop and two on mobile with zero measured layout shift. Selection and search passed at both widths. The throttled timings above predate this expansion.
