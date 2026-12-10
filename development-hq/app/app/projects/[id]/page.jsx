import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import { requireAdmin } from '../../../lib/neon';
import { getWorkItems } from '../../../lib/work-queries';
import { isUuid, deliveryState } from '../../../lib/work-items.mjs';
import { getWorkDelivery } from '../../../lib/integrations';
import HqFrame from '../../HqFrame';
import CopyTask from '../../CopyTask';
import { WorkCard, messages } from '../../WorkBoard';
import { createTask } from '../../actions';
import { saveProjectNote } from './actions';

export const dynamic = 'force-dynamic';

export default async function Workspace({ params, searchParams }) {
  const { user, sql } = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [project] = await sql`SELECT name, description, lifecycle, repository_name, base_branch, development_branch
    FROM devhq_projects WHERE owner_id=${user.id} AND id=${id}::uuid`;
  if (!project) notFound();
  const [tasks, notes, query] = await Promise.all([
    getWorkItems(sql, user, id),
    sql`SELECT n.id, n.body, n.created_at FROM devhq_project_notes n
      JOIN devhq_projects p ON p.id=n.project_id WHERE p.owner_id=${user.id} AND p.id=${id}::uuid
      ORDER BY n.created_at DESC, n.id DESC LIMIT 100`,
    searchParams,
  ]);
  notes.reverse();
  const links = [...new Set(tasks.filter(t => !['draft','complete'].includes(t.status)).map(t => t.pull_request_url).filter(Boolean))];
  const deliveryByLink = new Map(await Promise.all(links.map(async link => [link, await getWorkDelivery(link)])));
  const items = tasks.map(task => {
    const delivery = deliveryByLink.get(task.pull_request_url);
    return { task, delivery, state: deliveryState(task, delivery) };
  });
  const previews = items.filter(item => item.delivery?.previews?.some(preview => preview.state === 'ready'));
  const brief = [
    'Project: ' + project.name, project.description, 'Repository: ' + project.repository_name,
    'Base branch: ' + project.base_branch,
    project.development_branch && 'Development branch: ' + project.development_branch,
    'Project notes (oldest first):', ...notes.map(n => n.body),
    'Current work:', ...items.filter(i => i.task.status !== 'complete').map(({task, state}) =>
      [task.work_title, task.description, state.label, task.pull_request_url, task.test_plan, task.review_notes].filter(Boolean).join('\n')),
    'Continue the existing work. Review linked changes before editing. Ask before merging or publishing.',
  ].filter(Boolean).join('\n\n');
  return <HqFrame current="/#projects">
    <a href="/#projects">← Project areas</a>
    <header className="hq-page-header hq-arcade-hero"><div><h1>{project.name}</h1><p>{project.description}</p></div></header>
    {previews.length > 0 && <section className="card"><h2>Ready to playtest</h2>
      {previews.map(({task, delivery}) => <div key={task.id}><p>{task.work_title || task.description}</p>
        {delivery.previews.filter(p => p.state === 'ready').map(p =>
          <a className="hq-button" key={p.url} href={p.url} target="_blank" rel="noreferrer">Open preview{delivery.previews.length > 1 && ' · ' + p.project}</a>)}</div>)}</section>}
    <section className="card workspace-thread" id="conversation"><h2>Project notebook</h2>
      {!notes.length && <p>Start with what you want to change. Your ideas and feedback stay with this project.</p>}
      {notes.length >= 100 && <p>Showing the latest 100 notes.</p>}
      {notes.length > 0 && <ol>{notes.map(n => <li key={n.id}><time dateTime={new Date(n.created_at).toISOString()}>
        {new Date(n.created_at).toLocaleString('en-US', {timeZone:'America/New_York', timeZoneName:'short'})}</time><p>{n.body}</p></li>)}</ol>}
      {query.note && <p role="alert">Your note could not be saved. Enter up to 5,000 characters and try again.</p>}
      <form action={saveProjectNote.bind(null, id, randomUUID())}><label>What should we work on?
        <textarea name="body" required maxLength={5000} placeholder="Describe a change or leave feedback on a preview." /></label>
        <button>Save note</button></form>
      <details className="work-details"><summary>Continue in Codex</summary>
        <p>Copy this project’s notes and current work, then paste them into your Codex conversation.</p>
        <CopyTask content={brief} label="Copy project brief"/> <a className="hq-button hq-button-secondary" href="https://chatgpt.com/codex" target="_blank" rel="noreferrer">Open Codex</a>
      </details>
    </section>
    <section id="tasks" className="hq-section"><h2>Project work</h2>
      {query.created && <p role="status">Work item added.</p>}
      {query.statusUpdated && <p role="status">Work item moved.</p>}
      {messages[query.work] && <p role="status">{messages[query.work]}</p>}
      {query.error && <p role="alert">HQ could not save that change. Check the fields and try again.</p>}
      {project.lifecycle === 'active' && <details className="card" open={!tasks.length}><summary>Add a work item</summary>
        <form action={createTask}><input type="hidden" name="project" value={id}/><input type="hidden" name="workspace" value={id}/>
          <label>Work type<select name="category">{['Gameplay feature','Bug fix','Visual quality','New game prototype','Testing and QA'].map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Change to make<textarea name="description" required minLength={12} maxLength={5000}/></label><button>Add work item</button></form>
      </details>}
      <div className="project-grid">{items.map(item => <WorkCard key={item.task.id} item={item} workspace={id}/>)}</div>
    </section>
  </HqFrame>;
}
