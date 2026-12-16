# Publishing artwork from Development HQ

## Review a change

Open Images in HQ. Expand **Upload or replace artwork** for a new library record, or open a card image and choose **Replace on selected cards**. Select each placement individually. A card ID may appear on several pages. Catalog tiles may share an original artwork path. The operation affects all instances of a checked ID. It never rewrites a game sprite or a question set cover.

Use an approved image or select a still PNG, JPEG or WebP. The pilot accepts documented public domain and CC0 artwork under the current library rules. Upload limits are 3.5 MB, 24 megapixels and at least 640 × 360. Check public credits, source and rights URLs. The original stays in the browser until submission. An exported proposal includes original bytes and metadata. Keep it private. The server strips metadata and stores a 640 × 360 WebP derivative with a content-based name.

**Create publishing draft** creates a GitHub branch under hq-images and opens a draft pull request. The first commit contains source edits. Wait for **Prepare HQ image preview** to push its second commit, **Generate reviewed image placements and inventory**. Only review a preview of that second commit. The first temporary build can fail while waiting for generated files. Never publish the source commit alone. If generation or a check fails, close the draft and correct the cause. If main changes during review, prepare a fresh draft. Check the gallery, credits, affected cards, and mobile layout. Use the GitHub review link for final approval and merge. Confirm production deployment before describing the release as live. History is in the PR and commits. For rollback, revert the published change through another reviewed PR, checking for later references first.

## Enable after review

1. Release the HQ and public repository changes together after review. Confirm the workflow exists on main and Actions can push to hq-images branches. Protect main with required checks and review. Keep main protected from the staging identity.
2. In the separate Development HQ project, add a server-only HQ_IMAGE_GITHUB_TOKEN from a repository-scoped automation identity with repository contents and pull requests read/write, no workflow edit or administration permission. Do not place it on the public website, in an untrusted preview, or in the repository. Set HQ_IMAGE_STAGING=enabled only in the trusted HQ environment. Redeploy HQ. The ordinary GitHub chat integration is separate from this runtime credential.
3. Start with a draft using approved art. Verify that the expected two commits and the Vercel preview exist. Close the test draft without merging. Disable staging by removing the switch and redeploying. Revoke the credential if compromised.

## Offline review

Export a proposal and use a clean feature branch with dependencies installed in the repository root and development-hq/app. Install Pillow for the comparison scan. Run `node scripts/images/proposal.mjs /private/path/image-proposal.json` to validate locally, then repeat with `--apply` to regenerate on the branch. Inspect the diff and run `npm run build` before opening a review. The importer makes no remote changes. Existing **Export review** files use the older batch-review format in scripts/images/review.mjs.

## Verification

Run `node --test development-hq/app/scripts/image-release.test.mjs development-hq/app/scripts/jigsaw-art.test.mjs`, `npm run images:check` and the HQ safety checks and build. The December repair restores the last ten puzzles from saved illustrations. All 50 full-size images and their thumbnails decode. The earlier image audit describes the pre-repair baseline.
