import Link from 'next/link';
import { requireAdmin } from '../../lib/neon';
import { availabilityConfigured, catalog, statuses, savedAvailability, publicAvailability } from '../../lib/availability';
import artwork from '../../lib/availability-artwork.json';
import HqFrame from '../HqFrame';
import { updateAvailability } from './actions';

export const dynamic = 'force-dynamic';

const categories = {
  all: 'All',
  games: 'Games',
  tools: 'Tools',
  labs: 'Labs & simulations',
  print: 'Print & play',
};
const categorySections = {
  tools: ['Classroom Tools', 'Creation and Teacher Tools', 'Teacher Tools', 'Icebreakers'],
  labs: ['Science Lab', 'Simulations', 'Decision Simulator'],
  print: ['Print & Play'],
};

function categoryFor(section) {
  return Object.keys(categorySections).find(key => categorySections[key].includes(section)) ?? 'games';
}

const sections = new Set(Object.values(catalog).map(feature => feature.section));
const statusFilters = { '': 'Any status', live: 'Live', under_improvement: 'Paused', coming_soon: 'Coming Soon' };
const siteOrigin = 'https://www.teacharcade.com';

function cleanTitle(feature) {
  if (/^index\.html$/i.test(feature.title)) {
    return feature.path.split('/').filter(Boolean).at(-1).replace(/-/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
  }
  return feature.title.replace(/\.html$/i, '').replace(/\s*[|·]\s*Teacher Tools$/i, '');
}

function filterUrl(filters) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value && !(name === 'category' && value === 'all')) query.set(name, value);
  }
  return query.size ? '/availability?' + query.toString() : '/availability';
}

function AvailabilityTile({ entry, desired, actual, filters }) {
  const { id, feature, title, category } = entry;
  const image = artwork[id];
  const status = actual ?? desired;
  const actionState = desired ?? actual;
  const sameState = !desired || desired === actual;
  return <article className={`feature-tile feature-tile-${category}`} id={id} aria-labelledby={`${id}-title`}>
    <div className="feature-tile-cover">
      {image && <img src={siteOrigin + image} alt="" width="384" height="240" loading="lazy" decoding="async" />}
      <span className={`feature-state feature-state-${status ?? 'unknown'}`}>
        {statuses[status] ?? 'Status unconfirmed'}
      </span>
    </div>
    <div className="feature-tile-main">
      <small>{feature.section}</small>
      <h2 id={`${id}-title`}>{title}</h2>
      {!sameState && <p className="feature-state-note">
        {actual ? 'Site still updating.' : 'Site status unconfirmed.'}
        {desired && <> Saved as {statuses[desired]}.</>}
      </p>}
      <form action={updateAvailability} className="feature-tile-actions" aria-label={`Change availability for ${title}`}>
        <input type="hidden" name="feature" value={id} />
        {Object.entries(filters).map(([name, value]) => <input type="hidden" key={name} name={name} value={value} />)}
        {actionState !== 'live' && <button name="status" value="live" disabled={!desired}>
          {actionState === 'under_improvement' ? 'Resume' : 'Go Live'}
        </button>}
        {actionState !== 'under_improvement' && <button className="hq-pause-button" name="status"
          value="under_improvement" disabled={!desired}>Pause</button>}
        {actionState !== 'coming_soon' && <button className="hq-button-secondary" name="status"
          value="coming_soon" disabled={!desired}>Coming Soon</button>}
      </form>
    </div>
  </article>;
}

export default async function Availability({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const search = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const category = typeof params.category === 'string' && Object.hasOwn(categories, params.category) ? params.category : 'all';
  const section = sections.has(params.section) ? params.section : '';
  const state = typeof params.state === 'string' && Object.hasOwn(statuses, params.state) ? params.state : '';
  const filters = { q: search, category, section, state };
  const configured = availabilityConfigured();
  const [saved, published] = await Promise.all([
    configured ? savedAvailability().catch(() => null) : null,
    publicAvailability(),
  ]);
  const searchTerm = search.toLowerCase();
  const entries = Object.entries(catalog)
    .map(([id, feature]) => ({ id, feature, title: cleanTitle(feature), category: categoryFor(feature.section) }))
    .filter(entry => (category === 'all' || entry.category === category) && (!section || entry.feature.section === section) &&
      (!state || (published && (published[entry.id] ?? 'live') === state)) &&
      [entry.title, entry.feature.section, entry.feature.path].some(value => value.toLowerCase().includes(searchTerm)))
    .sort((a, b) => a.title.localeCompare(b.title));
  const changed = typeof params.feature === 'string' && Object.hasOwn(catalog, params.feature) ? params.feature : null;
  const confirmed = changed && saved && published && (saved[changed] ?? 'live') === (published[changed] ?? 'live');

  return <HqFrame current="/availability">
    <header className="hq-page-header">
      <div><h1>Feature availability</h1><p>Choose what players and teachers can open on Teach Arcade.</p></div>
    </header>
    <section className="card feature-picker" aria-label="Filter games and tools">
      <nav className="feature-tabs" aria-label="Feature type">
        {Object.entries(categories).map(([value, label]) => <Link key={value}
          aria-current={value === category ? 'page' : undefined}
          href={filterUrl({ ...filters, category: value, section: '' })}>{label}</Link>)}
      </nav>
      <form action="/availability" className="feature-search">
        <input type="hidden" name="category" value={category} />
        {section && <input type="hidden" name="section" value={section} />}
        <label htmlFor="feature-name" className="sr-only">Find a game or tool</label>
        <input id="feature-name" name="q" type="search" defaultValue={search} maxLength={100} placeholder="Find a game or tool" />
        <label htmlFor="feature-status" className="sr-only">Site status</label>
        <select id="feature-status" name="state" defaultValue={state} disabled={!published}>
          {Object.entries(statusFilters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="submit">Search</button>
        {(search || section || state) && <Link href={filterUrl({ category })}>Clear filters</Link>}
      </form>
    </section>
    {!configured && <p className="integration-note">Publishing is disabled here.</p>}
    {configured && saved === null && <p role="alert" className="error">Saved availability is unavailable. Changes are disabled.</p>}
    {configured && published === null && <p className="integration-note">The site’s status could not be confirmed.</p>}
    {params.result === 'saved' && <p role="status" className="alert">
      {confirmed ? `${cleanTitle(catalog[changed])} is ${statuses[published[changed] ?? 'live']} on Teach Arcade.`
        : 'Status saved. Refresh to confirm it on Teach Arcade.'}
    </p>}
    {(params.result === 'failed' || params.result === 'invalid') &&
      <p role="alert" className="error">The status could not be saved. Try again.</p>}
    <section aria-label="Feature catalog">
      <p className="hq-result-count">{entries.length} {entries.length === 1 ? 'item' : 'items'}{section ? ` in ${section}` : ''}</p>
      {entries.length === 0 && <p className="empty-queue">No games or tools match these filters.</p>}
      <div className="feature-grid">
        {entries.map(entry => <AvailabilityTile key={entry.id} entry={entry} filters={filters}
          desired={saved ? saved[entry.id] ?? 'live' : null}
          actual={published ? published[entry.id] ?? 'live' : null} />)}
      </div>
    </section>
  </HqFrame>;
}
