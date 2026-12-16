// Run from a full Teach Arcade checkout to refresh HQ's catalog covers.
import { access, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? fileURLToPath(new URL('../../', import.meta.url)));
const repoModule = file => import(pathToFileURL(resolve(root, file)).href);
const { parse } = createRequire(resolve(root, 'package.json'))('parse5');
const { loadCards } = await repoModule('scripts/resource-cards/catalog.mjs');
const { availabilityId, catalog } = await repoModule('public/assets/scripts/availability-paths.js');
const target = new URL('../app/lib/availability-artwork.json', import.meta.url);
const origin = 'https://www.teacharcade.com';
const covers = new Map();

async function add(href, image, base = origin) {
  if (!href || !image) return;
  const launch = new URL(href, base);
  const art = new URL(image, base);
  if (launch.origin !== origin || art.origin !== origin || !art.pathname.startsWith('/assets/')) return;
  const id = availabilityId(launch.pathname, launch.searchParams);
  if (!id || covers.has(id)) return;
  const smaller = art.pathname.replace(/-768\.webp$/, '-384.webp');
  for (const path of new Set([smaller, art.pathname])) {
    try {
      await access(resolve(root, 'public' + decodeURIComponent(path)));
      covers.set(id, path);
      return;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
}

function attribute(node, name) {
  return node?.attrs?.find(item => item.name === name)?.value;
}

function* descendants(node) {
  for (const child of node.childNodes ?? []) {
    yield child;
    yield* descendants(child);
  }
}

for (const card of (await loadCards()).values()) {
  await add(card.url, card.homeArt?.image ?? card.image);
}

const listings = [
  'index.html', 'arcade-review-games/index.html', 'brain-arcade/index.html', 'career-arcade/index.html',
  'escape/index.html', 'mini-games/index.html', 'print-play-games/index.html', 'review-lab/index.html',
  'simulations/index.html', 'teacher-tools/index.html', 'tools/index.html', 'tools/graphic-organizers/index.html',
];
for (const page of listings) {
  const file = resolve(root, 'public', page);
  let html;
  try {
    html = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }
  for (const link of [...descendants(parse(html))].filter(node => node.tagName === 'a')) {
    const card = attribute(link.parentNode?.parentNode, 'class')?.split(/\s+/).includes('mission-card')
      ? link.parentNode.parentNode : link;
    const image = [...descendants(card)].find(node => node.tagName === 'img');
    await add(attribute(link, 'href'), attribute(image, 'src'), new URL(page, origin));
  }
}

for (const [id, feature] of Object.entries(catalog)) {
  if (covers.has(id) || feature.path.includes('?')) continue;
  const page = feature.path.endsWith('/') ? feature.path + 'index.html' : feature.path;
  let html;
  try {
    html = await readFile(resolve(root, 'public' + page), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }
  const meta = [...descendants(parse(html))].find(node => node.tagName === 'meta' && attribute(node, 'property') === 'og:image');
  const image = attribute(meta, 'content');
  if (image && !/(?:ta-social-card|default|placeholder)/i.test(image)) await add(feature.path, image);
}

await writeFile(target, JSON.stringify(Object.fromEntries([...covers].sort()), null, 2) + '\n');
console.log(`HQ availability artwork: ${covers.size} covers`);
