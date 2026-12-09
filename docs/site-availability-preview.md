# Feature availability preview

The existing feature-blocker branch now has a site-wide catalog and a private **Feature availability** page in Development HQ. The original Edge Config pilot remains active when the site-wide read path is disabled. Site-wide writes and reads default to off.

## Prepare a matched preview pair

1. Apply `development-hq/migrations/004_feature_availability.sql` to a separate preview database or preview database branch. Keep production availability databases and configuration out of previews.
2. Give the public site's database role `SELECT` on `public.ta_public_feature_availability` only. Give the HQ writer `SELECT, INSERT, UPDATE` on `public.ta_feature_availability` and `INSERT` on `public.ta_feature_availability_history`. Grant schema usage and the history sequence permission if required by the connection role. The mutation records the administrator and the change time in the same statement as the status update.
3. Set `TA_SITE_AVAILABILITY_READ_URL` and `TA_SITE_AVAILABILITY_ENABLED=1` on the public preview. Set `DEVHQ_AVAILABILITY_WRITE_URL` and `DEVHQ_AVAILABILITY_WRITES=1` on the private HQ preview. Both connections must target the same preview database. Set `DEVHQ_AVAILABILITY_PUBLIC_ORIGIN` to the public-site preview HTTPS origin. If that preview is protected, supply the protected deployment's bypass secret as `DEVHQ_AVAILABILITY_PREVIEW_ACCESS` in HQ.
4. Sign into HQ, search for Block Builder, and use **Pause**, **Coming Soon**, and **Make Live**. Keep the homepage and search results open in another tab, and open `/brain-arcade/block-builder/` and its `index.html` URL directly. Listings keep their original design and refresh the badge every five seconds in visible tabs. The site usually rereads status within 1.5 seconds of a change, plus database and network latency. HQ shows saved and public state independently and may need a refresh for confirmation.
5. For multiplayer coverage, the protected room service behind the public preview must run this branch's proxy envelope and room changes. Test a new join, an existing seat reconnect, and mini-game selection after a pause. Active sessions and rounds keep their assets. The public launch checks continue to work independently of the room service version.

## Add a feature

The catalog builder discovers HTML entry points in the supported game and tool libraries, with explicit aliases for shared pages and alternate launch URLs. When moving a launch URL, keep the existing feature ID by adding a `stableIds` entry for the new file and an alias for the old path. Add shared-page variants to the generator as needed, run `npm run build:availability`, and commit both generated catalogs. Verify new sections also appear in the middleware matcher. Search, Cabinet, and public pages using the shared navigation initialize the same badge renderer. The public build also adds it to static launch listings without shared navigation.
