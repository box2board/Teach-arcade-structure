import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { MINI_GAMES } from '../public/teacher/mini-catalog.js';

const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const outputs = [
  new URL('../development-hq/app/lib/availability-catalog.json', import.meta.url),
  new URL('../public/assets/scripts/availability-catalog.js', import.meta.url),
];
const sections = {
  'arcade-review-games': 'Arcade Review Games', 'brain-arcade': 'Brain Arcade',
  'career-arcade': 'Career Arcade', 'choose-your-path-adventure': 'Choose Your Path',
  classroom: 'Classroom Tools', 'decision-simulator': 'Decision Simulator',
  escape: 'Escape Rooms', games: 'Games', icebreakers: 'Icebreakers',
  'mini-games': 'Mini Games', multiplayer: 'Multiplayer', 'print-play-games': 'Print & Play',
  'review-lab': 'Review Lab', 'science-lab': 'Science Lab', simulations: 'Simulations',
  'teacher-tools': 'Teacher Tools', tools: 'Creation and Teacher Tools',
};
const exclusions = new Set([
  'tools/ai-check/index.html', // Unlisted device diagnostic, not a classroom tool.
  'multiplayer/covers/credits.html', // Attribution only, never a playable feature.
  'arcade-review-games/index.html', 'brain-arcade/index.html', 'career-arcade/index.html',
  'escape/index.html', 'escape/play.html', 'mini-games/index.html', 'multiplayer/index.html',
  'multiplayer/join/index.html', 'review-lab/index.html', 'teacher-tools/index.html',
  'tools/index.html', 'print-play-games/index.html', 'multiplayer/minigame-preview/index.html', 'multiplayer/project/index.html',
  'science-lab/teacher-overview.html', 'science-lab/lab-report.html',
]);
const stableIds = { 'brain-arcade/block-builder/index.html': 'brain-block-builder' };
const namesByPath = new Map(MINI_GAMES.map(({ url, title }) => [url, title]));
const aliases = {
  'arcade-review-games/social-studies/wwi-trench-run.html': 'arcade-review-games/social-studies/wwi-trench-run/index.html',
  'arcade-review-games/category-clash/index.html': 'review-lab/category-clash/index.html',
  'arcade-review-games/category-clash/french-revolution/index.html': 'review-lab/category-clash/index.html',
  'review-lab/category-clash/french-revolution/index.html': 'review-lab/category-clash/index.html',
  'mini-games/games/skeeball/index.html': 'mini-games/games/magnet-mayhem/index.html',
  'review-lab/snow-day-defenders/legacy-index.html': 'review-lab/snow-day-defenders/index.html',
  'brain-arcade/crossword.html': 'brain-arcade/crossword/index.html',
  'brain-arcade/slide-and-snap/game.html': 'brain-arcade/slide-and-snap/index.html',
  'brain-arcade/sequence-breaker/game.html': 'brain-arcade/sequence-breaker/index.html',
  'brain-arcade/rv-road-trip-mayhem/rolling-hills.html': 'brain-arcade/rv-road-trip-mayhem/index.html',
  'arcade-review-games/social-studies/cold-war-shadow-run/game.html': 'arcade-review-games/social-studies/cold-war-shadow-run/index.html',
};

const launchPath = file => '/' + file.replace(/(^|\/)index\.html$/, '$1');
const featureId = file => launchPath(file).replace(/^\/|\/$|\.html$/g, '').replaceAll('/', '-')
  .replace(/^brain-arcade-/, 'brain-');
const entity = { amp: '&', quot: '"', apos: "'", '#39': "'", nbsp: ' ', ndash: '–', mdash: '—' };
const titleOf = html => html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1]
  ?.replace(/&([\w#]+);/g, (all, key) => entity[key] ?? all)
  .replace(/\s*[|·–—-]\s*Teach Arcade.*$/i, '').replace(/\s+/g, ' ').trim();
async function htmlFiles(dir) {
  const result = [];
  for (const entry of await readdir(join(publicRoot, dir), { withFileTypes: true })) {
    const path = dir + '/' + entry.name;
    if (entry.isDirectory()) result.push(...await htmlFiles(path));
    else if (entry.name.endsWith('.html')) result.push(path);
  }
  return result;
}

const files = (await Promise.all(Object.keys(sections).map(htmlFiles))).flat()
  .concat(['cuban-missile-crisis.html', 'side-scroller.html']).sort();
const catalog = {};
for (const file of files) {
  if (exclusions.has(file) || Object.hasOwn(aliases, file) ||
      /(?:^|\/)(?:debug|test|tests)\.html$|-teacher-guide\.html$/.test(file)) continue;
  const html = await readFile(join(publicRoot, file), 'utf8');
  const path = launchPath(file);
  const id = stableIds[file] ?? featureId(file);
  if (catalog[id]) throw new Error('Duplicate feature ID: ' + id);
  catalog[id] = {
    title: namesByPath.get(path) || titleOf(html) || path, path,
    section: sections[file.split('/')[0]] || 'Games',
    aliases: Object.entries(aliases).filter(([, target]) => target === file).map(([alias]) => launchPath(alias)),
  };
}
for (const [slug, title] of Object.entries({
  wwi: 'World War I Escape Room',
  'scientific-method': 'Scientific Method Escape Room',
  'equation-vault': 'Equation Vault Escape Room',
})) {
  catalog['escape-rooms-' + slug] = {
    title, section: 'Escape Rooms', path: '/escape/play.html?room=' + slug, aliases: ['/escape/?room=' + slug],
  };
}
catalog['escape-rooms-long-road-west'].aliases.push('/escape/?room=long-road-west', '/escape/play.html?room=long-road-west');
const science = { LABS: {}, module: { exports: {} } };
runInNewContext(await readFile(join(publicRoot, 'science-lab/catalog.js'), 'utf8'), science, { timeout: 1000 });
for (const [slug, lab] of Object.entries(science.module.exports.INVESTIGATIONS)) {
  if (!lab.route) catalog['science-lab-exploration-' + slug] = {
    title: lab.title, section: 'Science Lab', path: '/science-lab/?exploration=' + slug, aliases: [],
  };
}
const json = JSON.stringify(catalog, null, 2);
const expected = [json + '\n', '// Generated by scripts/build-availability-catalog.mjs.\nexport default ' + JSON.stringify(catalog) + ';\n'];
await Promise.all(outputs.map(async (path, index) => {
  if (process.argv.includes('--check')) {
    if (await readFile(path, 'utf8') !== expected[index]) throw new Error('Run npm run build:availability and commit the updated catalog.');
  } else await writeFile(path, expected[index]);
}));
console.log('Availability catalog: ' + Object.keys(catalog).length + ' features');
