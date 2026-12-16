import {QUESTION_SETS} from '../../public/review-lab/catalog.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {approved,placements,decisions} from './library.mjs';
import {loadCards} from '../resource-cards/catalog.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const cards=await loadCards();
const titles=new Map(QUESTION_SETS.map(s=>[s.id,s.title]));
const tags={};
for(const r of approved.values())tags[r.id]=(r.sets||[]).map(id=>titles.get(id)).filter(Boolean);
for(const [id,key] of Object.entries(placements)){
  (tags[key]??=[]).push(cards.get(id).title);
}
const hashes=new Map();
for(const r of approved.values()){
  const bytes=readFileSync('public'+r.path);
  const hash=createHash('sha256').update(bytes).digest('hex');
  assert(!hashes.has(hash),'Duplicate file '+r.path+' matches '+hashes.get(hash));
  hashes.set(hash,r.path);
  assert.equal(bytes.toString('ascii',8,12),'WEBP',r.path);
  if(decisions[r.path]?.status==='reject')throw Error('Withdraw rejected image from approved source: '+r.id);
}
const additions=JSON.parse(readFileSync('data/images/additions.json')).map(row=>{
  const {id,title,path,creator,source,url,license,licenseUrl,changes,attribution,accessed}=row;
  return {id,title,path,creator,source,url,license,licenseUrl,changes,attribution,accessed};
});
const output=JSON.stringify({additions,tags})+'\n';
const file='public/image-library/collection.json';
if(process.argv.includes('--write'))writeFileSync(file,output);
else assert.equal(readFileSync(file,'utf8'),output,'Run npm run images:refresh');
console.log(approved.size,'approved assets,',new Set(Object.values(placements)).size,'distinct images in',Object.keys(placements).length,'resource assignments');
