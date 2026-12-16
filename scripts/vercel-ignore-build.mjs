import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const repo = 'box2board/Teach-arcade-structure';
const publicOnly = new Set([
  'public/assets/scripts/wheel.js', 'public/tools/wheel.html',
  'public/assets/scripts/group-maker.v2.js', 'public/tools/group-maker.html',
  'public/assets/scripts/nav.js',
]);
const hqOnly = new Set([
  'development-hq/app/app/styles.css',
  'development-hq/app/app/CopyTask.jsx',
]);
export function shouldSkip(project, paths) {
  if (!paths.length) return false;
  const allowed = project === 'hq' ? publicOnly : project === 'public' ? hqOnly : null;
  return Boolean(allowed && paths.every(path => allowed.has(path)));
}
const sha = value => /^[a-f0-9]{40}$/i.test(value || '');
const defaultGit = (args, cwd) => execFileSync('git', args, {
  cwd, encoding:'utf8', timeout:10000, stdio:['ignore','pipe','pipe']
}).trimEnd();
export async function decide(project, env = process.env, {git = defaultGit, fetchPR = globalThis.fetch} = {}) {
  const build = reason => ({skip:false, reason});
  if (env.VERCEL_ENV !== 'preview') return build('not-preview');
  if (!['hq','public'].includes(project)) return build('unknown-project');
  const number = env.VERCEL_GIT_PULL_REQUEST_ID;
  if (!/^[1-9][0-9]*$/.test(number || '')) return build('missing-pr-id');
  if (env.VERCEL_GIT_REPO_OWNER !== 'box2board' ||
      env.VERCEL_GIT_REPO_SLUG !== 'Teach-arcade-structure') return build('repo-metadata-mismatch');
  let root, head;
  try {
    root = git(['rev-parse','--show-toplevel']);
    head = git(['rev-parse','HEAD'],root);
  } catch { return build('git-head-unavailable'); }
  if (!sha(head) || head !== env.VERCEL_GIT_COMMIT_SHA) return build('checkout-sha-mismatch');
  let response, pr;
  try {
    response = await fetchPR('https://api.github.com/repos/' + repo + '/pulls/' + number, {
      headers:{Accept:'application/vnd.github+json'}, signal:AbortSignal.timeout(5000)
    });
    if (!response.ok) return build('github-http-' + (Number.isInteger(response.status) ? response.status : 'unknown'));
    pr = await response.json();
  } catch { return build('github-request-or-json-failed'); }
  if (pr?.state !== 'open') return build('pr-not-open');
  if (pr.head?.sha !== head) return build('pr-head-advanced');
  if (pr.head?.repo?.full_name !== repo || pr.base?.repo?.full_name !== repo) return build('pr-repo-mismatch');
  const expectedBase = ['test/vercel-diagnostics-public','test/vercel-diagnostics-hq','test/vercel-diagnostics-mixed','test/vercel-diagnostics-shared'].includes(env.VERCEL_GIT_COMMIT_REF)
    ? 'test/vercel-diagnostics-base'
    : project === 'hq' ? 'main' : 'prototype/development-hq-two-mode-foundation';
  if (pr.base?.ref !== expectedBase) return build('unexpected-pr-base');
  if (!sha(pr.base?.sha)) return build('invalid-base-sha');
  try { git(['merge-base','--is-ancestor',pr.base.sha,head],root); }
  catch { return build('base-ancestry-unavailable'); }
  let paths;
  try { paths = git(['diff','--no-renames','--name-only','-z',pr.base.sha,head,'--'],root).split('\0').filter(Boolean); }
  catch { return build('diff-unavailable'); }
  return {skip:shouldSkip(project,paths), reason:!paths.length ? 'empty-diff' : shouldSkip(project,paths) ? 'isolated-allowlist' : 'mixed-or-unclassified', pathCount:paths.length};
}
export async function run(project, env = process.env, deps) { return (await decide(project,env,deps)).skip; }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result;
  try { result = await decide(process.argv[2]); }
  catch { result = {skip:false,reason:'unexpected-error'}; }
  // Deliberately never log environment values, credentials, response bodies, or file names.
  console.log('Build filter: ' + (result.skip ? 'isolated changes; skipping' : 'building') +
    ' [reason=' + result.reason + (result.pathCount === undefined ? '' : '; paths=' + result.pathCount) + ']');
  process.exitCode = result.skip ? 0 : 1;
}

// Isolated shared-build-script Vercel test; no behavior change.

// Retest after diagnostic PR is open.
