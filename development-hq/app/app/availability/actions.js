'use server';

import { redirect } from 'next/navigation';
import { requireAdmin } from '../../lib/neon';
import { catalog, statuses, saveAvailability } from '../../lib/availability';

export async function updateAvailability(formData) {
  const { user } = await requireAdmin();
  const id = formData.get('feature');
  const status = formData.get('status');
  const search = formData.get('q');
  const query = new URLSearchParams();
  if (typeof search === 'string' && search) query.set('q', search.slice(0, 100));
  if (typeof id !== 'string' || typeof status !== 'string' ||
      !Object.hasOwn(catalog, id) || !Object.hasOwn(statuses, status)) {
    query.set('result', 'invalid');
  } else {
    try {
      await saveAvailability(id, status, user.id);
      query.set('result', 'saved');
      query.set('feature', id);
    } catch {
      query.set('result', 'failed');
    }
  }
  redirect('/availability?' + query.toString());
}
