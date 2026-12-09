import 'server-only';
import { neon } from '@neondatabase/serverless';
import catalog from './availability-catalog.json';

export { catalog };
export const statuses = {
  live: 'Live',
  under_improvement: 'Under Improvement',
  coming_soon: 'Coming Soon',
};

export function availabilityConfigured() {
  return process.env.DEVHQ_AVAILABILITY_WRITES === '1' &&
    Boolean(process.env.DEVHQ_AVAILABILITY_WRITE_URL);
}

function database() {
  if (!availabilityConfigured()) throw new Error('Availability controls are disabled');
  return neon(process.env.DEVHQ_AVAILABILITY_WRITE_URL);
}

export async function savedAvailability() {
  const rows = await database()`SELECT feature_id, status FROM public.ta_feature_availability`;
  return Object.fromEntries(rows.map(row => [row.feature_id, row.status]));
}

export async function saveAvailability(id, status, actor) {
  if (!Object.hasOwn(catalog, id) || !Object.hasOwn(statuses, status)) {
    throw new Error('Unknown feature or availability status');
  }
  const sql = database();
  await sql`
    WITH change AS (
      INSERT INTO public.ta_feature_availability AS feature (feature_id, status, updated_by)
      VALUES (${id}, ${status}, ${actor})
      ON CONFLICT (feature_id) DO UPDATE
      SET status = EXCLUDED.status, updated_at = clock_timestamp(), updated_by = EXCLUDED.updated_by
      WHERE feature.status IS DISTINCT FROM EXCLUDED.status
      RETURNING feature_id, status, updated_at, updated_by
    )
    INSERT INTO public.ta_feature_availability_history (feature_id, status, updated_at, updated_by)
    SELECT feature_id, status, updated_at, updated_by FROM change
  `;
}

export async function publicAvailability() {
  const origin = process.env.DEVHQ_AVAILABILITY_PUBLIC_ORIGIN;
  if (!origin) return null;
  try {
    const url = new URL(origin);
    if (url.username || url.password || url.protocol !== 'https:' ||
        (!url.hostname.endsWith('.vercel.app') && url.hostname !== 'www.teacharcade.com')) return null;
    const bypass = url.hostname.endsWith('.vercel.app') && process.env.DEVHQ_AVAILABILITY_PREVIEW_ACCESS;
    const response = await fetch(new URL('/api/feature-availability', url), {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(2300),
      headers: bypass ? { 'x-vercel-protection-bypass': bypass } : undefined,
    });
    if (!response.ok) return null;
    const result = await response.json();
    return result.mode === 'sitewide' && result.features ? result.features : null;
  } catch {
    return null;
  }
}
