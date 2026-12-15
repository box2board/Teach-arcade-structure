import assert from 'node:assert/strict';
import { shouldSkip, run } from '../scripts/vercel-ignore-build.mjs';
const wheel=['public/assets/scripts/wheel.js','public/tools/wheel.html'];
const group=['public/assets/scripts/group-maker.v2.js','public/assets/scripts/nav.js','public/tools/group-maker.html'];
const hq=['development-hq/app/app/styles.css'];
const shared=['development-hq/app/lib/availability-catalog.json','public/assets/scripts/availability-catalog.js'];
for (const paths of [wheel,group]) {assert.equal(shouldSkip('hq',paths),true);assert.equal(shouldSkip('public',paths),false);}
assert.equal(shouldSkip('public',hq),true);
assert.equal(shouldSkip('hq',hq),false);
for(const paths of [shared,[...wheel,...hq],['package.json'],['scripts/build-availability-catalog.mjs'],['public/new-game.html'],[],['vercel.json']]) {
  for(const project of ['public','hq']) assert.equal(shouldSkip(project,paths),false);
}
assert.equal(shouldSkip('unknown',wheel),false);
assert.equal(await run('hq',{VERCEL_ENV:'production'}),false);
assert.equal(await run('hq',{VERCEL_ENV:'preview'}),false);
console.log('Build filter policy tests passed');

const head = 'a'.repeat(40), base = 'b'.repeat(40);
const repo = {full_name:'box2board/Teach-arcade-structure'};
const env = {VERCEL_ENV:'preview',VERCEL_GIT_PULL_REQUEST_ID:'123',VERCEL_GIT_REPO_OWNER:'box2board',VERCEL_GIT_REPO_SLUG:'Teach-arcade-structure',VERCEL_GIT_COMMIT_SHA:head};
async function check(project, paths, expected, reason, options={}) {
  const logs=[];
  const pr={state:'open',head:{sha:head,repo},base:{sha:base,repo,ref:project==='hq'?'main':'prototype/development-hq-two-mode-foundation'},...options.pr};
  const result=await run(project,{...env,...options.env},{
    log:line=>logs.push(line),
    fetch:async()=>({ok:!options.apiFailure,json:async()=>pr}),
    git:args=>{
      if(args[0]==='rev-parse') return args[1]==='HEAD'?head:'/repo';
      if(args[0]==='merge-base'){if(options.noAncestry)throw Error('shallow');return '';}
      if(args[0]==='diff')return paths.join('\0');
      throw Error('unexpected git operation');
    }
  });
  assert.equal(result,expected);
  assert.deepEqual(logs,['Build filter reason: '+reason]);
}
await check('hq',wheel,true,'isolated-allowlisted-changes');
await check('public',hq,true,'isolated-allowlisted-changes');
await check('public',shared,false,'changes-not-exclusively-allowlisted');
await check('hq',[...wheel,...hq],false,'changes-not-exclusively-allowlisted');
await check('public',hq,false,'missing-pr-id',{env:{VERCEL_GIT_PULL_REQUEST_ID:''}});
await check('public',hq,false,'pr-head-mismatch',{pr:{head:{sha:base,repo}}});
await check('public',hq,false,'unexpected-pr-base',{pr:{base:{sha:base,repo,ref:'test/unapproved'}}});
await check('public',hq,false,'base-ancestry-unavailable',{noAncestry:true});
await check('public',hq,false,'pr-api-unavailable',{apiFailure:true});
await check('public',hq,false,'not-preview',{env:{VERCEL_ENV:'production'}});
await check('public',[],false,'empty-diff');
await check('public',hq,false,'checkout-commit-mismatch',{env:{VERCEL_GIT_COMMIT_SHA:base}});
console.log('Build filter diagnostic tests passed');
