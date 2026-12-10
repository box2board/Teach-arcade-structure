'use server';

import { redirect } from 'next/navigation';
import { requireAdmin } from '../../lib/neon';
import { catalog, statuses, saveAvailability } from '../../lib/availability';

export async function updateAvailability(formData) {
  const { user } = await requireAdmin();
  const id = formData.get('feature');
  const status = formData.get('status');
  const query = new URLSearchParams();
  for (const name of ['q', 'category', 'section', 'state']) {
    const value = formData.get(name);
    if (typeof value === 'string' && value) query.set(name, value.slice(0, 100));
  }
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
