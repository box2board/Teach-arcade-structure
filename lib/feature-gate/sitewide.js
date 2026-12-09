import { neon } from '@neondatabase/serverless';
import { availabilityId, catalog, siteStatuses } from '../../public/assets/scripts/availability-paths.js';

export { availabilityId, catalog };
const refreshMs = 1500;
let cached;
let pending;
let sql;
let databaseUrl;

export function siteAvailabilityEnabled() {
  return process.env.TA_SITE_AVAILABILITY_ENABLED === '1';
}

async function fetchStatuses(connection) {
  if (!connection) throw new Error('Availability database is unconfigured');
  if (connection !== databaseUrl) {
    sql = neon(connection);
    databaseUrl = connection;
  }
  const rows = await sql.query('SELECT feature_id, status FROM public.ta_public_feature_availability', [], {
    fetchOptions: { signal: AbortSignal.timeout(1800), cache: 'no-store' },
  });
  return Object.fromEntries(rows
    .filter(row => Object.hasOwn(catalog, row.feature_id) && siteStatuses.includes(row.status))
    .map(row => [row.feature_id, row.status]));
}

export async function siteAvailability() {
  if (!siteAvailabilityEnabled()) return { mode: 'disabled', features: {} };
  const connection = process.env.TA_SITE_AVAILABILITY_READ_URL;
  if (cached && cached.connection === connection && cached.expires > Date.now()) return cached.result;
  if (pending?.connection === connection && pending?.request) return pending.request;
  const request = fetchStatuses(connection)
    .then(features => ({ mode: 'sitewide', features }))
    .catch(() => {
      const last = cached && cached.connection === connection && cached.result.mode !== 'unavailable'
        && cached.result.features;
      return { mode: last ? 'stale' : 'unavailable', features: last || {} };
    })
    .then(result => {
      cached = { connection, expires: Date.now() + refreshMs, result };
      return result;
    })
    .finally(() => {
      if (pending?.request === request) pending = undefined;
    });
  pending = { connection, request };
  return request;
}

export async function featureStatus(id) {
  const { mode, features } = await siteAvailability();
  return features[id] ?? (mode === 'unavailable' && Object.hasOwn(catalog, id) ? 'unavailable' : 'live');
}
