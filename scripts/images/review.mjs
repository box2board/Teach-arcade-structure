// Validate HQ's exported review plan against the current checkout before applying.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import encoded from '../../development-hq/app/lib/image-inventory.js';
import {approved,placements,decisions} from './library.mjs';
import {tileRules} from './tiles.mjs';

const plan=JSON.parse(readFileSync(process.argv[2]));
assert.equal(plan.version,1);
execFileSync(process.execPath,['scripts/images/inventory.mjs','--check'],{stdio:'inherit'});
const {rows}=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')));
const updates=new Map();
for(const [key,edit] of Object.entries(plan.edits)){
  const row=rows.find(x=>x.key===key);
  assert(row,'Unknown image '+key);
  assert.deepEqual(row.variants.map(x=>x[2]),edit.files,'Image changed since review');
  assert.deepEqual(row.cards,edit.cards,'Resource assignments changed');
  assert.deepEqual(row.tiles||[],edit.tiles,'Tile assignments changed');
  assert((row.id?['approved','hold']:['keep','hold','review','reject']).includes(edit.status),'Rights require separate item-level approval');
  assert(typeof edit.note==='string'&&edit.note.length<=1000&&typeof edit.tags==='string'&&edit.tags.length<=300);
  decisions[key]={status:edit.status,tags:edit.tags.split(',').map(x=>x.trim()).filter(Boolean)};
  if(!edit.replacement)continue;
  assert(approved.has(edit.replacement)&&edit.replacement!==row.id,'Only reviewed replacements are allowed');
  for(const id of [...edit.cards,...edit.tiles]){
    assert(!updates.has(id),'Conflicting assignments for '+id);
    updates.set(id,edit.replacement);
  }
}
for(const [key,id] of updates){
  assert(!['hold','reject'].includes(decisions[approved.get(id).path]?.status),'Artwork on hold');
  (key.startsWith('/')?tileRules:placements)[key]=id;
}
console.log(Object.keys(plan.edits).length,'decisions and',updates.size,'assignments');
if(process.argv.includes('--apply')){
  for(const [file,data] of Object.entries({placements,tiles:tileRules,reviews:decisions}))
    writeFileSync('data/images/'+file+'.json',JSON.stringify(data,null,2)+'\n');
  execFileSync('npm',['run','images:refresh'],{stdio:'inherit'});
}else console.log('Dry run. Review before using --apply on a branch.');
