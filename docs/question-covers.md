# Classroom cover releases

The website owns all image selection, licensing, generation and assignments. See [website maintenance](https://github.com/box2board/Teach-arcade-structure/blob/main/docs/question-covers.md). Do not author covers on the classroom branch.

The picker starts with a local snapshot. On play.teacharcade.com it also checks the public v1 manifest from www.teacharcade.com once per page. Unchanged files stay local. New or changed files load from the website. No private set data is sent. Filtering, focus, and game launch do not wait on this check. The browser can cache the manifest for five minutes. Reload after expiry to pick up changes. Isolated previews intentionally use the snapshot.

## Backup maintenance

Normal image releases need only the website. Refresh the fallback when releasing new classroom question banks, before retiring old IDs, and when pulling withdrawn artwork. For a rights withdrawal also remove retired copies and invalidate caches. The release build validates the local backup without internet access. Unsupported schema versions, missing backup set or subject keys, and network failures leave local mappings in place. No classroom service credentials are needed for image updates.

1. Start with clean Studio files and a separate trusted checkout of the reviewed website revision.
2. From the Studio root run `node scripts/question-covers.mjs --from ../website` with that checkout path. This runs the website validator, copies the registry, index and approved assets, and updates scripts/classroom-covers.sha256. It leaves unrelated files alone. Review warnings and remove retired WebPs after confirming they are unused.
3. Run `node scripts/question-covers.mjs` and `node --test scripts/test-cover-release.mjs`. Review the diff and commit the snapshot and checksum together on a classroom feature branch. To roll back, restore both from the same revision.
4. For a resolver contract change, test both versions before rollout. Publish compatible website data before promoting the classroom change. Verify classroom selection, the link to current and backup credits, and the blocked-network case.

The snapshot covers 490 official sets using 338 assigned images plus one topic default. The verifier checks every image fingerprint and the registry and index against the approved snapshot.
