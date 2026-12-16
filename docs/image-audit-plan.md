# Image review and publishing proposal

## December 16 audit

On main 50b024c, all 2,301 inventory file fingerprints matched. The 1,772 records include 343 catalog works, 516 prompt-linked records and 913 without verified source metadata. Audit flags overlap. Unverified means the inventory lacks provenance, not that the image is unauthorized. Review public-facing images with many assignments first. Confirm original sources, rights, attribution, crop, relevance and legibility before reuse. Keep game and teacher assets separate.

- No exact SHA-256 duplicates or unresolved literal paths in the snapshot. Dynamic game references may be absent. Of 503 groups without detected use, preserve 378 subject/topic groups for possible rollback. The other 125 include 24 documentation groups. No automated cleanup.
- Two independent decoders failed on ten Jigsaw Puzzle images and ten corresponding thumbnails. Recover originals and verify the picker and game separately before replacing anything. See Failed to open for paths.
- 22 groups include files at least 500,000 bytes. Inspect the largest first and measure page loads before compressing sprites or game backgrounds.
- 64 possible visual pairs among 1,068 representatives. 684 excluded from visual matching, including repetitive crossword templates, thumbnails, vectors and low-detail artwork. Repeated diagram styles and screenshots can give false matches. Review against usage and content. No pair is an automatic replacement.

After refreshing the inventory run `python scripts/images/compare.py` with Pillow on a trusted checkout. It checks every fingerprint, compares representative images by aspect ratio, grayscale difference hash and thumbnail RGB error, and writes only private HQ metadata. A changed inventory disables stale comparisons. Export filtered inventory exports saved records. Export review includes local edits separately.

## Proposed next release

1. Select a specific card or group of cards in HQ. Show existing and proposed crops, affected links and unchanged uses. Use permanent resource IDs. Keep question covers on their existing release path.
2. Begin with approved images. For new uploads, require server-side administrator checks, bounded size and pixel count, raster decoding and re-encoding, removal of metadata, source and rights fields, and a stable content hash. Keep originals private. Reject active formats. Stage approved derivatives under versioned paths using existing repository storage. No new paid service required for this pilot.
3. Have a server-only, repository-scoped integration create a draft branch from a recorded base revision. Validate allowed paths and replacements, block stale reviews, regenerate cards, inventory and matches, run checks and preview desktop and mobile. Keep public pages static with no HQ dependency.
4. Require explicit approval before merge. Record operator, timestamps, old and new IDs, commit and deployment result in private HQ history. Confirm live URLs before marking a release successful. Restore via a reviewed reverse mapping and deployment. Keep prior assets available. No automatic deletion.

This release introduces no write API, upload endpoint, new credentials or production publishing permission.
