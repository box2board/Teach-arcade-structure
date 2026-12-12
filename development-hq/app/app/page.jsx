import { requireAdmin } from '../lib/neon';
import { createTask, updateProject, createProject } from './actions';
import WorkBoard from './WorkBoard';
import HqFrame from './HqFrame';
import { getWorkDelivery } from '../lib/integrations';
import { PROJECTS, getProjectAreas } from '../lib/projects';

export const dynamic = 'force-dynamic';
const categories = ['Gameplay feature','Bug fix','Visual quality','New game prototype','Testing and QA'];
export default async function Home({ searchParams }) {
  const { user, sql } = await requireAdmin();
  let tasks = [], projects = [], databaseError = false, projectDatabaseError = false;
  try {
    tasks = await sql`SELECT t.id, COALESCE(p.name, t.project) AS project, t.project_id,
        t.category, t.description, t.status,
        to_jsonb(t) ? 'work_title' AS work_fields,
        to_jsonb(t)->>'work_title' AS work_title, to_jsonb(t)->>'assigned_to' AS assigned_to,
        to_jsonb(t)->>'pull_request_url' AS pull_request_url, to_jsonb(t)->>'test_plan' AS test_plan,
        to_jsonb(t)->>'review_notes' AS review_notes, to_jsonb(t)->>'reviewed_commit' AS reviewed_commit,
        to_jsonb(t)->>'test_decision' AS test_decision
      FROM devhq_tasks t LEFT JOIN devhq_projects p ON p.id=t.project_id AND p.owner_id=t.owner_id
      WHERE t.owner_id=${user.id} AND t.status <> 'archived'
      ORDER BY t.created_at DESC LIMIT 100`;
  } catch {
    databaseError = true;
  }
  try { projects = await getProjectAreas(sql,user.id); }
  catch {
    projectDatabaseError = true;
    projects = PROJECTS.filter(project=>!project.unassigned).map((project,index)=>({
      id:`unavailable-${index}`,slug:project.id,name:project.name,description:project.description,
      repository_name:project.repository.name,repository_url:project.repository.url,public_url:project.publicUrl,
      base_branch:project.baseBranch,development_branch:project.developmentBranch,
      vercel_project_id:project.vercelProjectId,documentation_url:project.documentationUrl,lifecycle:project.lifecycle,
    }));
  }
  const taskProjects=projects.filter(project=>project.lifecycle==='active');
  const q = await searchParams;
  const linked = [...new Set(tasks.filter(task => !['draft', 'complete'].includes(task.status))
    .map(task => task.pull_request_url).filter(Boolean))];
  const deliveries = new Map(await Promise.all(linked.map(async link => [link, await getWorkDelivery(link)])));

  return <HqFrame current="/">
    <header className="hq-page-header hq-arcade-hero">
      <div><h1>Development HQ</h1><p>Pick up work, open a preview, or decide what’s ready.</p></div>
      <a className="hq-button" href="#new-task">New work item</a>
    </header>
    <WorkBoard tasks={tasks} deliveries={deliveries} params={q} databaseError={databaseError} />
    <section className="card hq-new-task" id="new-task" aria-labelledby="new-task-title"><h2 id="new-task-title">New work item</h2>
      {q?.created && <p className="alert">Task draft saved.</p>}
      {['save', 'invalid'].includes(q?.error) && <p role="alert" className="error">Unable to save task. Check the fields and database setup.</p>}
      <form action={createTask}><div className="fields"><div><label htmlFor="project">Project</label>
      <select id="project" name="project">{taskProjects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}<option value="unassigned-new-game">New Game (unassigned)</option></select></div>
      <div><label htmlFor="category">Work type</label><select id="category" name="category">{categories.map(x=><option key={x}>{x}</option>)}</select></div></div>
      <label htmlFor="description">Development request</label><textarea id="description" name="description" minLength="12" maxLength="5000" required placeholder="Describe the game, bug, or improvement, including anything that must be preserved."/>
      <button disabled={databaseError || projectDatabaseError}>Save task draft</button></form></section>
    <section id="projects" className="projects-section hq-section" aria-labelledby="projects-title">
      <div className="section-heading"><h2 id="projects-title">Project areas</h2><span className="pill">{projects.length} tracked</span></div>

      {projectDatabaseError && <p className="integration-note">Project settings are unavailable until the HQ database update is applied.</p>}
      {q?.projectSaved && <p className="alert">Project settings saved.</p>}{q?.projectCreated && <p className="alert">Project area added.</p>}
      {(q?.error==='project'||q?.error==='project-save') && <p role="alert" className="error">Project settings could not be saved. Check the values and try again.</p>}
      <div className="project-grid">{projects.map(project=>{
        const projectTaskCount=tasks.filter(task=>task.project_id===project.id).length;
        return <article className="project-card" key={project.id}>
          <div className="project-title"><h3>{project.name}</h3><span className={`pill ${project.lifecycle==='active'?'connected':''}`}>{project.lifecycle}</span></div>
          <div className="project-count"><strong>{projectTaskCount}</strong><span>{projectTaskCount===1?'task':'tasks'} in queue</span></div>
          {project.description && <p>{project.description}</p>}
          <details className="project-editor" open={q?.editProject===project.id}>
            <summary>Edit project details</summary>
            <form action={updateProject}>
              <input type="hidden" name="id" value={project.id}/>
              <label>Name<input name="name" defaultValue={project.name} required minLength="2" maxLength="80"/></label>
              <label>Purpose<textarea name="description" defaultValue={project.description} maxLength="500"/></label>
              <label>GitHub repository name<input name="repository_name" defaultValue={project.repository_name} maxLength="200" required/></label>
              <label>GitHub repository URL<input type="url" name="repository_url" defaultValue={project.repository_url} required/></label>
              <label>Public site URL<input type="url" name="public_url" defaultValue={project.public_url ?? ''}/></label>
              <div className="fields"><label>Base branch<input name="base_branch" defaultValue={project.base_branch} maxLength="120" required/></label>
              <label>Development branch<input name="development_branch" defaultValue={project.development_branch ?? ''} maxLength="160"/></label></div>
              <label>Vercel project ID<input name="vercel_project_id" defaultValue={project.vercel_project_id ?? ''} maxLength="200"/></label>
              <label>Project documentation URL<input type="url" name="documentation_url" defaultValue={project.documentation_url ?? ''}/></label>
              <label>Workstream status<select name="lifecycle" defaultValue={project.lifecycle}><option value="active">Active</option><option value="paused">Paused</option><option value="archived">Archived</option></select></label>
              <button disabled={projectDatabaseError || project.id.startsWith('unavailable-')}>Save project settings</button>
            </form>
          </details>
        </article>;
      })}</div>
      {!projectDatabaseError && <details className="add-project"><summary>Add a project area</summary><form action={createProject}>
        <div className="fields"><label>Name<input name="name" required minLength="2" maxLength="80" placeholder="Project or workstream name"/></label><label>Workstream status<select name="lifecycle"><option value="active">Active</option><option value="paused">Paused</option></select></label></div>
        <label>Purpose<textarea name="description" maxLength="500" placeholder="What belongs in this workstream?"/></label>
        <div className="fields"><label>GitHub repository name<input name="repository_name" defaultValue="box2board/Teach-arcade-structure" required/></label><label>GitHub repository URL<input type="url" name="repository_url" defaultValue="https://github.com/box2board/Teach-arcade-structure" required/></label></div>
        <div className="fields"><label>Public site URL<input type="url" name="public_url" placeholder="https://..."/></label><label>Base branch<input name="base_branch" defaultValue="main" required/></label></div>
        <div className="fields"><label>Development branch<input name="development_branch" maxLength="160" placeholder="Optional"/></label><label>Vercel project ID<input name="vercel_project_id" maxLength="200" placeholder="Optional"/></label></div>
        <label>Project documentation URL<input type="url" name="documentation_url" placeholder="Optional https://..."/></label>
        <button>Add project area</button>
      </form></details>}
    </section>
    <details className="hq-execution">
      <summary>AI execution settings</summary>
      <p>Mode 2 API billing is OFF.</p>
      <section className="modes">
      <article className="card"><div className="eyebrow">MODE 1 · PREFERRED</div><h2>ChatGPT Plus / Codex</h2><span className="pill">Not connected</span><p>Task drafts can be handed to a supported Codex workflow. Subscription-backed direct execution requires eligibility verification.</p></article>
      <article className="card"><div className="eyebrow">MODE 2 · OPTIONAL</div><h2>OpenAI API</h2><span className="pill">Disabled · No charges</span><p>Separately billed automated coding is unavailable. Paid execution requires future approval and budget controls.</p></article>
      </section>
    </details>
  </HqFrame>;
}
