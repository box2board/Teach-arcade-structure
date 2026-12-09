import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { availabilityId } from '../public/assets/scripts/availability-paths.js';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const script = '<script type="module" src="/assets/scripts/init-feature-availability.js"></script>';
const origin = 'https://www.teacharcade.com';

async function wire(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  await Promise.all(entries.map(async entry => {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['assets', 'dev'].includes(entry.name)) await wire(file);
      return;
    }
    if (!entry.name.endsWith('.html')) return;
    const html = await readFile(file, 'utf8');
    if (/\/assets\/scripts\/(?:nav|init-feature-availability)\.js/.test(html)) return;
    const location = new URL(relative(root, file), origin);
    const hasLaunchLink = [...html.matchAll(/\bhref\s*=\s*(["'])([^"']+)\1/gi)].some(([, , href]) => {
      try {
        const url = new URL(href.replaceAll('&amp;', '&'), location);
        return ['www.teacharcade.com', 'teacharcade.com'].includes(url.hostname) &&
          availabilityId(url.pathname, url.searchParams);
      } catch {
        return false;
      }
    });
    if (hasLaunchLink) await writeFile(file, html.replace(/<\/body>/i, script + '\n</body>'));
  }));
}

const index = JSON.parse(await readFile(join(root, 'search-index.json'), 'utf8'));
const listingPages = new Set(['/arcade-review-games/', '/escape/', '/print-play-games/', '/tools/']);
const missing = index.filter(item => ['game', 'tool', 'simulation'].includes(item.type)).filter(({ url }) => {
  const target = new URL(url, origin);
  if (target.origin !== origin || /^\/(?:.*\/)?tests?\.html$/.test(target.pathname)) return false;
  if (listingPages.has(target.pathname) && !target.search) return false;
  return !availabilityId(target.pathname, target.searchParams);
});
if (missing.length) {
  throw new Error('Availability catalog is missing launch URLs: ' + missing.map(item => item.url).join(', '));
}

await wire(root);
