import assert from 'node:assert/strict';
import { decide, shouldSkip } from '../scripts/vercel-ignore-build.mjs';
const head='a'.repeat(40), base='b'.repeat(40), repo='box2board/Teach-arcade-structure';
const env={VERCEL_ENV:'preview',VERCEL_GIT_PULL_REQUEST_ID:'123',VERCEL_GIT_REPO_OWNER:'box2board',VERCEL_GIT_REPO_SLUG:'Teach-arcade-structure',VERCEL_GIT_COMMIT_SHA:head,VERCEL_GIT_COMMIT_REF:'test/vercel-diagnostics-hq'};
const hq='development-hq/app/app/styles.css', pub='public/tools/wheel.html';
let count=0;
async function check(expected, {project='public', patch={}, prPatch={}, paths=[hq], failGit='', responseStatus=200, rejectFetch=false}={}) {
  const pr={state:'open',head:{sha:head,repo:{full_name:repo}},base:{ref:'test/vercel-diagnostics-base',sha:base,repo:{full_name:repo}},...prPatch};
  const result=await decide(project,{...env,...patch},{
    git(args){ const c=args[0]; if(c===failGit) throw Error('hidden'); if(c==='rev-parse') return args[1]==='HEAD'?head:'/tmp/repo'; if(c==='merge-base') return ''; if(c==='diff') return paths.join('\0')+'\0'; throw Error('unexpected command'); },
    async fetchPR(){if(rejectFetch) throw Error('hidden');return {ok:responseStatus===200,status:responseStatus,json:async()=>pr};}
  });
  assert.equal(result.reason,expected,JSON.stringify(result));
  assert.equal(result.skip,expected==='isolated-allowlist');
  count++;
}
await check('isolated-allowlist');
await check('isolated-allowlist',{project:'hq',paths:[pub]});
await check('mixed-or-unclassified',{project:'hq'});
await check('mixed-or-unclassified',{paths:[pub]});
await check('mixed-or-unclassified',{paths:[pub,hq]});
await check('mixed-or-unclassified',{paths:['package.json']});
await check('empty-diff',{paths:[]});
await check('not-preview',{patch:{VERCEL_ENV:'production'}});
await check('unknown-project',{project:'bogus'});
await check('missing-pr-id',{patch:{VERCEL_GIT_PULL_REQUEST_ID:''}});
await check('repo-metadata-mismatch',{patch:{VERCEL_GIT_REPO_OWNER:'other'}});
await check('git-head-unavailable',{failGit:'rev-parse'});
await check('checkout-sha-mismatch',{patch:{VERCEL_GIT_COMMIT_SHA:base}});
await check('github-http-404',{responseStatus:404});
await check('github-http-403',{responseStatus:403});
await check('github-request-or-json-failed',{rejectFetch:true});
await check('pr-not-open',{prPatch:{state:'closed'}});
await check('pr-head-advanced',{prPatch:{head:{sha:base}}});
await check('pr-repo-mismatch',{prPatch:{head:{sha:head,repo:{full_name:'other/repo'}}}});
await check('unexpected-pr-base',{prPatch:{base:{ref:'main',sha:base,repo:{full_name:repo}}}});
await check('invalid-base-sha',{prPatch:{base:{ref:'test/vercel-diagnostics-base',sha:'bad',repo:{full_name:repo}}}});
await check('base-ancestry-unavailable',{failGit:'merge-base'});
await check('diff-unavailable',{failGit:'diff'});
assert.equal(shouldSkip('public',['development-hq/app/app/new.jsx']),false);
assert.equal(shouldSkip('hq',['public/new-game.html']),false);
console.log(count + ' diagnostic decision cases passed, plus 2 conservative allowlist assertions');
