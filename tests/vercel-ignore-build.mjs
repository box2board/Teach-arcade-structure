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
