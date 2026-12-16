import { parsePullRequest } from './work-items.mjs';

const OWNER = 'box2board';
const REPO = 'Teach-arcade-structure';
const BRANCH = 'prototype/development-hq-two-mode-foundation';

async function githubJson(path, freshness = { cache: 'no-store' }) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    ...freshness, signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  return response.json();
}

export async function getGitHubStatus() {
  try {
    const [branch, pulls] = await Promise.all([
      githubJson(`/repos/${OWNER}/${REPO}/branches/${encodeURIComponent(BRANCH)}`),
      githubJson(`/repos/${OWNER}/${REPO}/pulls?state=open&head=${OWNER}:${encodeURIComponent(BRANCH)}&per_page=5`),
    ]);
    const baseBranch = await githubJson(`/repos/${OWNER}/${REPO}/branches/main`);
    return {
      connected: true, repository: `${OWNER}/${REPO}`, branch: BRANCH,
      commit: branch.commit.sha, commitMessage: branch.commit.commit.message.split('\n')[0],
      updatedAt: branch.commit.commit.author?.date ?? null,
      baseCommit: baseBranch.commit.sha,
      baseCommitMessage: baseBranch.commit.commit.message.split('\n')[0],
      baseUpdatedAt: baseBranch.commit.commit.author?.date ?? null,
      baseBranchUrl: `https://github.com/${OWNER}/${REPO}/tree/main`,
      pullRequests: pulls.map(({ number, title, html_url, draft }) => ({ number, title, url: html_url, draft })),
    };
  } catch (error) {
    return { connected: false, repository: `${OWNER}/${REPO}`, branch: BRANCH, error: error.message };
  }
}

export async function getVercelStatus() {
  const token = process.env.VERCEL_API_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if ((!token || !teamId || !projectId) && process.env.VERCEL_URL) {
    return {
      connected: true,
      currentOnly: true,
      deployments: [{
        id: process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_URL,
        url: `https://${process.env.VERCEL_URL}`,
        state: 'Current HQ deployment',
        target: process.env.VERCEL_ENV ?? 'Vercel environment',
        branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
        commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
      }],
    };
  }
  if (!token || !teamId || !projectId) return { connected: false, deployments: [], missing: ['VERCEL_API_TOKEN', 'VERCEL_TEAM_ID', 'VERCEL_PROJECT_ID'] };
  try {
    const url = new URL('https://api.vercel.com/v6/deployments');
    url.searchParams.set('teamId', teamId); url.searchParams.set('projectId', projectId); url.searchParams.set('limit', '5');
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Vercel returned ${response.status}`);
    const data = await response.json();
    return { connected: true, deployments: (data.deployments ?? []).map(d => ({
      id: d.uid, url: d.url ? `https://${d.url}` : null, state: d.state ?? d.readyState,
      target: d.target ?? 'preview', branch: d.meta?.githubCommitRef ?? null, createdAt: d.createdAt ?? null,
    })) };
  } catch (error) { return { connected: false, deployments: [], error: error.message }; }
}

function previewUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      url.hostname.endsWith('.vercel.app') ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function getWorkDelivery(link, { fresh = false } = {}) {
  const source = parsePullRequest(link);
  if (!source) return { unavailable: true };
  const freshness = fresh ? { cache: 'no-store' } : { next: { revalidate: 90 } };
  const repo = `/repos${source.path}`;
  try {
    const pull = await githubJson(`${repo}/pulls/${source.number}`, freshness);
    const commit = pull.head?.sha;
    if (!/^[a-f0-9]{40}$/i.test(commit ?? '')) return { unavailable: true };
    if (pull.state === 'closed') return { commit, closed: true, merged: pull.merged, previews: [] };
    const deployments = await githubJson(`${repo}/deployments?sha=${commit}&per_page=20`, freshness);
    const latest = new Map();
    for (const deployment of deployments) {
      if (deployment.sha !== commit || deployment.production_environment ||
          !/^Preview(?:$| [–-] )/i.test(deployment.environment ?? '')) continue;
      if (!latest.has(deployment.environment)) latest.set(deployment.environment, deployment);
    }
    const previews = await Promise.all([...latest.values()].slice(0, 4).map(async deployment => {
      const [status] = await githubJson(`${repo}/deployments/${deployment.id}/statuses?per_page=1`, freshness);
      const url = previewUrl(status?.environment_url || status?.target_url);
      const state = status?.state === 'success' && url ? 'ready'
        : ['error', 'failure', 'inactive'].includes(status?.state) ? 'failed' : 'pending';
      return { project: deployment.environment.replace(/^Preview(?: [–-] )?/i, ''), state, url: state === 'ready' ? url : null };
    }));
    return { commit, previews };
  } catch {
    return { unavailable: true };
  }
}
