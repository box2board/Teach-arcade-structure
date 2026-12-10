'use server';
import { requireAdmin } from '../../../lib/neon';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { isUuid } from '../../../lib/work-items.mjs';

export async function saveProjectNote(id, noteId, form) {
  const { user, sql } = await requireAdmin();
  if (!isUuid(id) || !isUuid(noteId)) notFound();
  const body = String(form.get('body') ?? '').trim();
  const path = '/projects/' + id;
  if (!body || body.length > 5000) redirect(path + '?note=invalid');
  try {
    await sql`INSERT INTO devhq_project_notes (id, project_id, body)
      SELECT ${noteId}::uuid, id, ${body} FROM devhq_projects
      WHERE owner_id=${user.id} AND id=${id}::uuid
      ON CONFLICT (id) DO NOTHING`;
  } catch { redirect(path + '?note=failed'); }
  revalidatePath(path);
  redirect(path + '#conversation');
}
