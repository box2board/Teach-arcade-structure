import CopyTask from './CopyTask';
import { recordWorkTest, saveWorkItem, updateTaskStatus } from './actions';
import { deliveryState, parsePullRequest } from '../lib/work-items.mjs';

const lanes = [
  { id: 'working', title: 'In progress', empty: 'Nothing in progress yet.' },
  { id: 'testing', title: 'Ready to test', empty: 'Ready previews will appear here.' },
  { id: 'decision', title: 'Needs your decision', empty: 'Nothing waiting for a decision.' },
];
export const messages = {
  saved: 'Work item saved.',
  recorded: 'Test result recorded.',
  invalid: 'Check the title and GitHub link, then try again.',
  failed: 'HQ could not save the work item. Try again shortly.',
  changed: 'The preview changed or is unavailable. Open the current preview before recording your result.',
};
const statuses = [
  ['draft', 'Draft'], ['ready', 'Ready to start'], ['in_progress', 'In progress'],
  ['review', 'Needs review'], ['complete', 'Complete'], ['archived', 'Archive'],
];

function taskTitle(task) {
  const firstLine = task.description.trim().split('\n')[0];
  return task.work_title || (firstLine.length > 76 ? firstLine.slice(0, 73) + '…' : firstLine);
}

function MoveTask({ task, value, children, workspace }) {
  return <form action={updateTaskStatus}>
    {workspace && <input type="hidden" name="workspace" value={workspace} />}
    <input type="hidden" name="id" value={task.id} />
    <button className="hq-button-secondary" name="status" value={value}>{children}</button>
  </form>;
}

export function WorkCard({ item, workspace = null }) {
  const { task, delivery, state } = item;
  const link = parsePullRequest(task.pull_request_url)?.url;
  const ready = delivery?.previews?.filter(preview => preview.state === 'ready') ?? [];
  const title = taskTitle(task);
  const decisionIsCurrent = delivery?.commit && delivery.commit === task.reviewed_commit;
  return <article className="work-card" aria-labelledby={`work-${task.id}`}>
    <div className="work-card-meta"><span>{task.project_id && !workspace ? <a href={'/projects/' + task.project_id}>{task.project}</a> : task.project}</span><span>{task.assigned_to || 'Unassigned'}</span></div>
    <h3 id={`work-${task.id}`}>{title}</h3>
    <span className={`work-status work-status-${state.lane}`}>{state.label}</span>
    {task.test_plan && ready.length > 0 && <p className="work-test-plan">{task.test_plan}</p>}
    {decisionIsCurrent && task.review_notes && <p className="work-test-plan">{task.review_notes}</p>}
    <div className="work-card-actions">
      {task.status === 'draft' && <MoveTask workspace={workspace} task={task} value="in_progress">Start work</MoveTask>}
      {ready.map(preview => <a className="hq-button" key={preview.url} href={preview.url} target="_blank" rel="noreferrer">
        {ready.length === 1 ? 'Open preview' : preview.project === 'teach-arcade-development-hq' ? 'Open HQ preview'
          : preview.project === 'teach-arcade-structure' ? 'Open site preview' : 'Open project preview'}
      </a>)}
      {link && state.lane === 'decision' && <a className="hq-button hq-button-secondary" href={link} target="_blank" rel="noreferrer">View changes</a>}
      {(state.lane === 'decision' && (delivery?.merged || (decisionIsCurrent && task.test_decision === 'passed'))) &&
        <MoveTask workspace={workspace} task={task} value="complete">Mark complete</MoveTask>}
    </div>
    {ready.length > 0 && task.status !== 'complete' && <details className="work-details work-result">
      <summary>Record test result</summary>
      <form action={recordWorkTest}>
        {workspace && <input type="hidden" name="workspace" value={workspace} />}
        <input type="hidden" name="id" value={task.id} />
        <input type="hidden" name="commit" value={delivery.commit} />
        <label>Test notes<textarea name="review_notes" maxLength={2500}
          defaultValue={decisionIsCurrent ? task.review_notes ?? '' : ''} /></label>
        <div className="work-card-actions">
          <button name="decision" value="passed">Test passed</button>
          <button className="hq-button-secondary" name="decision" value="changes_requested">Needs changes</button>
        </div>
      </form>
    </details>}
    <details className="work-details">
      <summary>{link ? 'Work details' : 'Link changes or edit item'}</summary>
      {task.description !== title && <p className="work-test-plan">{task.description}</p>}
      <CopyTask task={{project:task.project,category:task.category,description:task.description}} />
      {link && <p><a href={link} target="_blank" rel="noreferrer">View on GitHub</a></p>}
      {task.work_fields ? <form action={saveWorkItem}>
        {workspace && <input type="hidden" name="workspace" value={workspace} />}
        <input type="hidden" name="id" value={task.id} />
        <label>Title<input name="title" defaultValue={title} required maxLength={100} /></label>
        <label>Handled by<input name="assigned_to" defaultValue={task.assigned_to ?? ''} maxLength={100} placeholder="Person or account" /></label>
        <label>GitHub pull request<input type="url" name="pull_request_url" defaultValue={link ?? ''} maxLength={240} placeholder="Paste the link to your changes" /></label>
        <label>What to test<textarea name="test_plan" defaultValue={task.test_plan ?? ''} maxLength={2500} /></label>
        <button>Save work details</button>
      </form> : <p className="integration-note">Linking work to previews requires the HQ database update.</p>}
      <form action={updateTaskStatus} className="work-move">
        {workspace && <input type="hidden" name="workspace" value={workspace} />}
        <input type="hidden" name="id" value={task.id} />
        <label>Move to<select name="status" defaultValue={task.status}>
          {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <button className="hq-button-secondary">Move item</button>
      </form>
    </details>
  </article>;
}

export default function WorkBoard({ tasks, deliveries, params, databaseError }) {
  const groups = { working: [], testing: [], decision: [], other: [] };
  for (const task of tasks) {
    const delivery = deliveries.get(task.pull_request_url);
    const state = deliveryState(task, delivery);
    groups[state.lane].push({ task, delivery, state });
  }
  const message = messages[params?.work];
  const success = ['saved', 'recorded'].includes(params?.work);
  return <section id="tasks" className="hq-section work-board" aria-labelledby="tasks-title">
    <div className="section-heading"><h2 id="tasks-title">Work board</h2></div>
    <ol className="work-guide" aria-label="How to use the work board">
      <li><strong>Add work</strong><span>Create an item. Link the GitHub changes when there’s a preview to track.</span></li>
      <li><strong>Test it</strong><span>Open a ready preview and record what passed or needs changes.</span></li>
      <li><strong>Decide</strong><span>Review test results and failed builds. Close the work when you’re done.</span></li>
    </ol>
    {message && <p role={success ? 'status' : 'alert'} className={success ? 'alert' : 'error'}>{message}</p>}
    {params?.statusUpdated && <p role="status" className="alert">Work item moved.</p>}
    {params?.error === 'task-status' && <p role="alert" className="error">HQ could not move this work item.</p>}
    {databaseError ? <p role="alert" className="error">The work board is temporarily unavailable.</p> : <>
      <div className="work-lanes">
        {lanes.map(lane => <section className={`work-lane work-lane-${lane.id}`} key={lane.id} aria-labelledby={`lane-${lane.id}`}>
          <header><h3 id={`lane-${lane.id}`}>{lane.title}</h3><span className="work-count">{groups[lane.id].length}</span></header>
          {groups[lane.id].length
            ? <div className="work-lane-items">{groups[lane.id].map(item => <WorkCard item={item} key={item.task.id} />)}</div>
            : <p className="work-empty">{lane.empty}</p>}
        </section>)}
      </div>
      {groups.other.length > 0 && <details className="work-other" open={params?.created === '1' || ['draft', 'complete'].includes(params?.queue)}>
        <summary>Drafts and completed work <span className="work-count">{groups.other.length}</span></summary>
        <div className="work-lanes">{groups.other.map(item => <WorkCard item={item} key={item.task.id} />)}</div>
      </details>}
    </>}
  </section>;
}
