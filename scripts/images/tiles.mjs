// Update art on existing catalog pages without touching game scenes or engine files.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {approved,decisions} from './library.mjs';

export const pages=['brain-arcade','arcade-review-games','tools','tools/graphic-organizers','print-play-games','escape','career-arcade','review-lab'];
export const family=path=>path.replace(/-(128|224|256|384|512|768|1024|1536)\.webp$/,'.webp');
export const tileRules=JSON.parse(readFileSync(new URL('../../data/images/tiles.json',import.meta.url)));
export function renderTiles(html,rules,seen=new Set()){
  // Restore from a retained original tag on each pass, including rollback.
  const restored=html.replace(/<!-- library-tile ([\w+/=]+) --><img\b[^>]*>/g,(_,source)=>Buffer.from(source,'base64').toString());
  return restored.replace(/<img\b[^>]*>/gi,tag=>{
    const path=tag.match(/\ssrc=["'](\/assets\/images\/[^"']+)["']/i)?.[1];
    if(!path)return tag;
    const key=family(path);
    seen.add(key);
    if(!Object.hasOwn(rules,key))return tag;
    const r=approved.get(rules[key]);
    assert(r&&decisions[r.path]?.status!=='reject','Verify replacement for '+key);
    const newTag=tag.replace(path,r.path).replace(/\s(?:srcset|sizes)=("[^"]*"|'[^']*')/gi,'');
    return '<!-- library-tile '+Buffer.from(tag).toString('base64')+' -->'+newTag;
  });
}
export function updateTiles(check=false){
  const seen=new Set(),changes=[];
  for(const page of pages){
    const file='public/'+page+'/index.html';
    const html=readFileSync(file,'utf8');
    const next=renderTiles(html,tileRules,seen);
    if(next!==html)changes.push([file,next]);
  }
  for(const key of Object.keys(tileRules))assert(seen.has(key),'Unknown catalog tile '+key);
  assert(!check||!changes.length,'Run npm run images:refresh');
  for(const [file,next] of changes)writeFileSync(file,next);
}
if(process.argv[1]===fileURLToPath(import.meta.url))updateTiles(process.argv.includes('--check'));
