import Link from 'next/link';
import { requireAdmin } from '../../lib/neon';
import { availabilityConfigured, catalog, statuses, savedAvailability, publicAvailability } from '../../lib/availability';
import HqFrame from '../HqFrame';
import { updateAvailability } from './actions';

export const dynamic = 'force-dynamic';

const sections = [...new Set(Object.values(catalog).map(feature => feature.section))].sort();

function Status({ label, value, fallback }) {
  return <div className="hq-availability-state">
    <dt>{label}</dt>
    <dd><span className={`pill hq-status hq-status-${value ?? 'unknown'}`}>{statuses[value] ?? fallback}</span></dd>
  </div>;
}

export default async function Availability({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const search = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const section = sections.includes(params.section) ? params.section : '';
  const state = typeof params.state === 'string' && Object.hasOwn(statuses, params.state) ? params.state : '';
  const configured = availabilityConfigured();
  const [saved, published] = await Promise.all([
    configured ? savedAvailability().catch(() => null) : null,
    configured ? publicAvailability() : null,
  ]);
  const searchTerm = search.toLowerCase();
  const entries = Object.entries(catalog)
    .filter(([id, feature]) => (!section || feature.section === section) &&
      (!state || (published && (published[id] ?? 'live') === state)) &&
      [feature.title, feature.section, feature.path].some(value => value.toLowerCase().includes(searchTerm)))
    .sort(([, a], [, b]) => a.section.localeCompare(b.section) || a.title.localeCompare(b.title));
  const changed = typeof params.feature === 'string' && Object.hasOwn(catalog, params.feature) ? params.feature : null;
  const confirmed = changed && saved && published && (saved[changed] ?? 'live') === (published[changed] ?? 'live');

  return <HqFrame current="/availability">
    <header className="hq-page-header">
      <div><h1>Feature availability</h1>
        <p>Manage which games and tools visitors can open across Teach Arcade.</p>
      </div>
    </header>
    <section className="card hq-filter-card" aria-label="Filter games and tools">
      <form action="/availability" className="hq-filters">
        <label>Find a game or tool
          <input name="q" type="search" defaultValue={search} maxLength={100} placeholder="Search by name or URL" />
        </label>
        <label>Section
          <select name="section" defaultValue={section}><option value="">All sections</option>
            {sections.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>Site status
          <select name="state" defaultValue={state}><option value="">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button type="submit">Search</button>
        {(search || section || state) && <Link className="hq-clear" href="/availability">Clear filters</Link>}
      </form>
    </section>
    {!configured && <p className="integration-note">Availability publishing is disabled for this deployment.</p>}
    {configured && saved === null && <p role="alert" className="error">Saved availability is unavailable. Changes are disabled.</p>}
    {configured && published === null && <p className="integration-note">The connected site’s status could not be confirmed.</p>}
    {params.result === 'saved' && <p role="status" className="alert">
      {confirmed ? `${catalog[changed].title} is ${statuses[published[changed] ?? 'live']} on the connected site.`
        : 'Status saved. The connected site has not confirmed it yet. Reload to check again.'}
    </p>}
    {(params.result === 'failed' || params.result === 'invalid') &&
      <p role="alert" className="error">The status could not be saved. Review the current status and try again.</p>}
    <section aria-label="Games and tools">
      <p className="hq-result-count">{entries.length} {entries.length === 1 ? 'result' : 'results'} · {Object.keys(catalog).length} in catalog</p>
      {entries.length === 0 && <p className="empty-queue">No games or tools match these filters.</p>}
      <div className="hq-availability-list">
        {entries.map(([id, feature]) => {
          const desired = saved ? (saved[id] ?? 'live') : null;
          const actual = published ? (published[id] ?? 'live') : null;
          return <article className="hq-availability-row" key={id} id={id} aria-labelledby={`${id}-title`}>
            <div className="hq-feature">
              <small>{feature.section}</small>
              <h2 id={`${id}-title`}>{feature.title}</h2>
              <code>{feature.path}</code>
            </div>
            <dl className="hq-feature-states">
              <Status label="Saved in HQ" value={desired} fallback="Unavailable" />
              <Status label="On the site" value={actual} fallback="Unconfirmed" />
            </dl>
            <form action={updateAvailability} className="hq-feature-actions" aria-label={`Change availability for ${feature.title}`}>
              <input type="hidden" name="feature" value={id} />
              <input type="hidden" name="q" value={search} />
              <input type="hidden" name="section" value={section} />
              <input type="hidden" name="state" value={state} />
              <button className="hq-pause-button" name="status" value="under_improvement" disabled={!desired || desired === 'under_improvement'}>Pause</button>
              <button className="hq-button-secondary" name="status" value="coming_soon" disabled={!desired || desired === 'coming_soon'}>Coming Soon</button>
              <button name="status" value="live" disabled={!desired || desired === 'live'}>{desired === 'under_improvement' ? 'Resume' : 'Make Live'}</button>
            </form>
          </article>;
        })}
      </div>
    </section>
  </HqFrame>;
}
