# Teach Arcade image library

## Release boundaries

The website owns the editorial collection. Use /image-library/ for the public credits gallery and /images on the separate Development HQ host for the administrator inventory. Classroom Studio continues to receive only the approved question set manifest. The gallery uses the existing registry and four additional reviewed works. No gameplay art or teacher submissions are automatically admitted.

The initial audit found 2,298 local image files. One redundant Block Builder SVG was removed, retaining its URL through a rewrite. Four new WebPs bring the repository to 2,301 files across 1,772 grouped records. Sizes of responsive exports are grouped. The inventory scans common raster and SVG files, literal public references, resource IDs and question assignments. It excludes dependencies, build caches and embedded graphics. A missing static reference is a review signal. Scripts, CSS and game engines may build paths dynamically.

All 310 individual topic placements and 39 subject and course placements use approved imagery on 40 pages. The 343 distinct resource IDs reuse 239 images. The site keeps each existing question image at its canonical path. Coverage includes homepage subject links. Some broad topics have conceptual artwork. A gallery credit describes the source, not a claim that an illustration documents a lesson literally.

## Editorial workflow

1. Open the admin inventory, search by title, path, set, tag or author, and inspect files and usage. The admin route requires the existing server-side administrator check. Its snapshot lives outside the public folder. Previews use the live website so unreleased images can show a placeholder.
2. Record decisions and optional tags. Local drafts persist on this browser and include free-form notes. Export the plan to a private working location. Do not commit the export or include personal data. Only decisions and tags are saved to version control. A keep decision does not establish reuse rights. Rejection flags existing art for replacement and does not delete it.
3. In a clean feature branch with dependencies installed, run `node scripts/images/review.mjs /path/to/image-review.json`. This dry run checks the snapshot, source fingerprints, destinations and allowed replacements. To apply a reviewed plan add `--apply`. Review the resulting diff. One replacement can change several resources. It does not alter the question bank, its covers, or gameplay files. Changes to those assignments follow docs/question-covers.md.
4. Run `npm run images:refresh` to regenerate the catalogs, cards, public lookup and compressed HQ snapshot. Run `npm run images:check` and `npm run build`. The latter writes generated site artifacts, so review changes before staging. In development-hq/app run `npm run check:safety` and `npm run build`. Inspect the isolated previews before release.
5. Restore the previous mapping or remove an override and regenerate to roll back. Keep the original responsive images referenced by the source catalog as rollback assets.

## Importing images

Prefer verified public-domain and CC0 works. Review the actual source, individual rights statement, creator, educational relevance, privacy, trademarks and crop. Use the existing ID when possible. To prepare a new item with Pillow, run `python scripts/optimize-question-cover.py source.jpg new-slug --library --focus 0.5 0.5`. Focus values control the crop distribution. Use gamma only when warranted and document it. Inspect the 640 × 360 WebP and review files over 80 KB. Existing responsive variants remain available for other aspect ratios. Do not upscale small originals or publish raw uploads.

Add one record in data/images/additions.json, following the examples for source and license links, creator, title, local path, access date, attribution, processing and reviewer. Only verified CC0 or public-domain additions are accepted. Other licensing models require a separate review. Never copy question files into that directory. New question images follow the question registry process. Use permanent URLs and distinct slugs when replacing files.

## Where changes apply

- data/images/placements.json maps permanent resource IDs to approved IDs. The resource renderer generates actual HTML and avoids stale alternate srcsets. The fallback script handles failed requests without changing game logic.
- data/images/tiles.json contains optional overrides for eight legacy catalogs including Arcade Review, Brain Arcade, tools, graphic organizers, escape rooms, print and play, career and Review Lab. Original tags are retained to support rollback. Existing game branding and tools retain their artwork until reviewed. Game sprites, textures, crossword previews and movie artwork remain inventoried in place.
- data/images/reviews.json holds versioned decisions and tags. The local plan importer never publishes, writes a database or grants licensing clearance. The approved registry remains the authority for reuse.
- Only the gallery downloads the complete credit records. The private audit snapshot never ships to subject pages. The build checks registered assets and generated metadata. Run the inventory check after adding files to keep HQ current.
