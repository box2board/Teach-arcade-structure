import { requireAdmin } from '../../lib/neon';
import { getGitHubStatus, getVercelStatus } from '../../lib/integrations';
import HqFrame from '../HqFrame';

export const dynamic = 'force-dynamic';

export default async function Connections() {
  await requireAdmin();
  const [github, vercel] = await Promise.all([getGitHubStatus(), getVercelStatus()]);
  return <HqFrame current="/connections">
    <header className="hq-page-header"><div><h1>Connections</h1><p>GitHub and Vercel details for troubleshooting.</p></div></header>
    <section id="integrations" className="hq-section" aria-label="Integration details">
      <div className="integrations">
      <article className="card"><div className="eyebrow">READ-ONLY SOURCE STATUS</div><h2>GitHub</h2>
        {github.connected ? <><span className="pill connected">Connected · read-only</span><p><b>{github.repository}</b><br/>Branch: <code>{github.branch}</code></p>
          <p>Latest commit: <code>{github.commit.slice(0, 7)}</code> · {github.commitMessage}</p>
          {github.pullRequests.length ? <div><b>Open pull requests</b>{github.pullRequests.map(pr=><p className="integration-row" key={pr.number}><a href={pr.url} target="_blank" rel="noreferrer">#{pr.number} {pr.title}</a>{pr.draft && <span className="tag">Draft</span>}</p>)}</div> : <p>No open pull request for this branch.</p>}
          {github.updatedAt && <small>Latest commit {new Date(github.updatedAt).toLocaleString('en-US',{timeZone:'UTC'})} UTC</small>}</>
          : <><span className="pill">Unavailable</span><p>GitHub status could not be loaded. {github.error}</p></>}
      </article>
      <article className="card"><div className="eyebrow">READ-ONLY DEPLOYMENT STATUS</div><h2>Vercel</h2>
        {vercel.connected ? <><span className="pill connected">Connected · read-only</span>{vercel.deployments.length ? vercel.deployments.map(d=><div className="deployment" key={d.id}><b>{d.state}</b> · {d.target}{d.branch && <> · <code>{d.branch}</code></>}{d.commit && <> · <code>{d.commit.slice(0,7)}</code></>}{d.url && <> · <a href={d.url} target="_blank" rel="noreferrer">Open deployment</a></>}{d.createdAt && <small>{new Date(d.createdAt).toLocaleString('en-US',{timeZone:'UTC'})} UTC</small>}</div>) : <p>No deployments returned for this project.</p>}{vercel.currentOnly && <p className="integration-note">Showing this dashboard’s current Vercel deployment. Deployment history requires a read-only Vercel API connection.</p>}</>
          : <><span className="pill">{vercel.error ? 'Connection error' : 'Not connected to this app'}</span><p>{vercel.error ? `Vercel status could not be loaded. ${vercel.error}` : 'The Vercel account is connected in ChatGPT, but this private dashboard has no Vercel API credentials yet. Add the server-only settings below to show its latest deployments.'}</p>{vercel.missing && <p className="setup-hint"><code>VERCEL_API_TOKEN</code>, <code>VERCEL_TEAM_ID</code>, and <code>VERCEL_PROJECT_ID</code></p>}</>}
      </article>
      </div>
    </section>
  </HqFrame>;
}
