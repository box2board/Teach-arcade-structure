import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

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
export async function run(project, env = process.env, deps = {}) {
  const log = deps.log ?? console.log;
  const build = reason => { log('Build filter reason: ' + reason); return false; };
  // Never infer a production baseline from the previous attempted deployment.
  if (env.VERCEL_ENV !== 'preview') return build('not-preview');
  const number = env.VERCEL_GIT_PULL_REQUEST_ID;
  if (!/^[1-9][0-9]*$/.test(number || '')) return build('missing-pr-id');
  if (env.VERCEL_GIT_REPO_OWNER !== 'box2board' ||
      env.VERCEL_GIT_REPO_SLUG !== 'Teach-arcade-structure') return build('repository-mismatch');
  const git = deps.git ?? ((args, cwd) => execFileSync('git', args, {cwd, encoding:'utf8', timeout:10000}).trimEnd());
  const root = git(['rev-parse','--show-toplevel']);
  const head = git(['rev-parse','HEAD'], root);
  if (!sha(head) || head !== env.VERCEL_GIT_COMMIT_SHA) return build('checkout-commit-mismatch');
  const response = await (deps.fetch ?? fetch)('https://api.github.com/repos/box2board/Teach-arcade-structure/pulls/' + number, {
    headers: {Accept:'application/vnd.github+json'}, signal:AbortSignal.timeout(5000)
  });
  if (!response.ok) return build('pr-api-unavailable');
  const pr = await response.json();
  const expectedBase = project === 'hq' ? 'main' : 'prototype/development-hq-two-mode-foundation';
  if (pr.state !== 'open') return build('pr-not-open');
  if (pr.head?.sha !== head) return build('pr-head-mismatch');
  if (pr.head?.repo?.full_name !== 'box2board/Teach-arcade-structure' ||
      pr.base?.repo?.full_name !== 'box2board/Teach-arcade-structure') return build('pr-repository-mismatch');
  if (pr.base?.ref !== expectedBase) return build('unexpected-pr-base');
  if (!sha(pr.base?.sha)) return build('invalid-base-sha');
  // Require local ancestry; shallow clones or moving bases fail open.
  try { git(['merge-base','--is-ancestor',pr.base.sha,head],root); }
  catch { return build('base-ancestry-unavailable'); }
  const paths = git(['diff','--no-renames','--name-only','-z',pr.base.sha,head,'--'],root).split('\0').filter(Boolean);
  if (!paths.length) return build('empty-diff');
  if (!shouldSkip(project,paths)) return build('changes-not-exclusively-allowlisted');
  log('Build filter reason: isolated-allowlisted-changes');
  return true;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let skip = false;
  try { skip = await run(process.argv[2]); }
  catch { console.log('Build filter: comparison unavailable; building'); }
  console.log('Build filter: ' + (skip ? 'isolated changes; skipping' : 'building'));
  process.exitCode = skip ? 0 : 1;
}
