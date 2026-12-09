import Link from 'next/link';
import { requireAdmin } from '../../lib/neon';
import { availabilityConfigured, catalog, statuses, savedAvailability, publicAvailability } from '../../lib/availability';
import { updateAvailability } from './actions';

export const dynamic = 'force-dynamic';

export default async function Availability({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const search = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const configured = availabilityConfigured();
  const [saved, published] = await Promise.all([
    configured ? savedAvailability().catch(() => null) : null,
    configured ? publicAvailability() : null,
  ]);
  const entries = Object.entries(catalog)
    .filter(([, feature]) => !search ||
      [feature.title, feature.section, feature.path].some(value => value.toLowerCase().includes(search.toLowerCase())))
    .sort(([, a], [, b]) => a.section.localeCompare(b.section) || a.title.localeCompare(b.title));
  const changed = Object.hasOwn(catalog, params.feature) ? params.feature : null;
  const confirmed = changed && saved && published && (saved[changed] ?? 'live') === (published[changed] ?? 'live');

  return <main className="shell">
    <header>
      <div><Link href="/">Development HQ</Link><h1>Feature availability</h1></div>
    </header>
    <section className="card">
      <form action="/availability" className="fields">
        <label>Find a game or tool<input name="q" type="search" defaultValue={search} maxLength={100} /></label>
        <div><button>Search</button> {search && <Link href="/availability">Clear</Link>}</div>
      </form>
      {!configured && <p>Availability publishing is disabled for this deployment.</p>}
      {configured && saved === null && <p role="alert">Saved availability is unavailable. Changes are disabled.</p>}
      {params.result === 'saved' && <p role="status">
        {confirmed ? `${catalog[changed].title} is ${statuses[published[changed] ?? 'live']} on the connected site.`
          : 'Status saved. The connected site has not confirmed it yet. Reload to check again.'}
      </p>}
      {(params.result === 'failed' || params.result === 'invalid') &&
        <p role="alert">The status could not be saved. Review the current status and try again.</p>}
      <p>{entries.length} games and tools</p>
      {entries.map(([id, feature]) => {
        const desired = saved ? (saved[id] ?? 'live') : null;
        const actual = published ? (published[id] ?? 'live') : null;
        return <article className="project-card" key={id} id={id}>
          <div className="project-title"><h2>{feature.title}</h2><span className="pill">{feature.section}</span></div>
          <p><code>{feature.path}</code></p>
          <p>Saved: {desired ? statuses[desired] : 'Unavailable'} · Site: {actual ? statuses[actual] : 'Unconfirmed'}</p>
          <form action={updateAvailability}>
            <input type="hidden" name="feature" value={id} />
            <input type="hidden" name="q" value={search} />
            <div className="actions">
              <button name="status" value="under_improvement" disabled={!desired || desired === 'under_improvement'}>Pause</button>
              <button name="status" value="coming_soon" disabled={!desired || desired === 'coming_soon'}>Coming Soon</button>
              <button name="status" value="live" disabled={!desired || desired === 'live'}>{desired === 'under_improvement' ? 'Resume' : 'Make Live'}</button>
            </div>
          </form>
        </article>;
      })}
    </section>
  </main>;
}
