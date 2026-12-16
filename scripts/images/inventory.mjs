import {pages,family,renderTiles,tileRules} from './tiles.mjs';
// Build-only audit. Keep gameplay files with their engines, even when no static use is found.
import {readFileSync as read,readdirSync,existsSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {basename,dirname,posix} from 'node:path';
import {approved,decisions,placements} from './library.mjs';
import {loadCards} from '../resource-cards/catalog.mjs';
import {QUESTION_SETS} from '../../public/review-lab/catalog.js';
import assert from 'node:assert/strict';

const inputs=['public','docs','data','lib','api','components','scripts','development-hq','tests','question-bank'];
function* walk(folder){
  if(!existsSync(folder))return;
  for(const f of readdirSync(folder,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
    if(f.name.startsWith('.')||f.name==='node_modules')continue;
    const path=folder+'/'+f.name;
    if(f.isDirectory())yield* walk(path);
    else if(f.isFile())yield path;
  }
}
const files=inputs.flatMap(folder=>[...walk(folder)]);
const paths=new Map(), groups=new Map(), fingerprints=new Map(),missing=new Map(), external=new Set();
const publicPath=f=>f.startsWith('public/')?f.slice(6):f;
const names=new Map(QUESTION_SETS.map(r=>[r.id,r.title]));
const rights=new Map([...approved.values()].map(r=>[r.path,r]));
const ai=new Map();
for(const [folder,source,style] of [
  ['topics','topic-tile-flat','flat'],['subjects','subject-tile-flat','flat'],['subjects','subject-tile','arcade'],
  ['brain-arcade','brain-arcade-flat','flat'],['arcade-games','arcade-game-box','box'],['arcade-games','arcade-game-flat','flat'],
  ['homepage','homepage-flat','flat'],['homepage','featured-original-cabinet','cabinet'],['tools','teacher-tool-flat','flat'],
  ['tools','teacher-tool-flat','banner'],['escape-rooms','escape-room-flat','flat'],['escape-rooms','escape-room-case-file','case-file'],
  ['career-arcade','career-arcade-soft','soft'],['review-lab','review-lab-pixel','pixel'],
  ['graphic-organizers','graphic-organizer-flat','flat'],['print-play','print-play-soft','soft']
]){
  const file='docs/design/'+source+'-prompts.json';
  for(const record of JSON.parse(read(file))){
    const key='/assets/images/'+folder+'/'+record.id+'-'+style+'.webp';
    ai.set(key,{file,title:record.title||record.name});
  }
}
const isImage=/\.(?:webp|png|jpe?g|svg|avif|gif|bmp|ico|tiff?|apng|jfif)$/i;
const label=s=>s.replace(/\.[a-z]+$/i,'').replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
for(const file of files.filter(f=>isImage.test(f))){
  const path=publicPath(file);
  const data=read(file);
  const sha=createHash('sha256').update(data).digest('hex');
  const group=path.startsWith('/assets/images/')?family(path):path;
  const record=rights.get(path), prompt=ai.get(group);
  const section=record?(path.startsWith('/multiplayer/')?'Question covers':'Library additions'):!path.startsWith('/')?'Documentation':path.startsWith('/assets/images/')?label(path.split('/')[3]):path.includes('/crosswords/')?'Crosswords':label(path.split('/')[1]);
  const item=groups.get(group)??{
    key:group,section,title:record?.title||prompt?.title||label((path.includes('/crosswords/')||path.includes('/movie-guides/')?basename(dirname(path))+' ':'')+basename(group)),
    origin:record?record.license:prompt?'AI artwork':'Unverified',
    source:record?.url||prompt?.file||'',credit:record?.attribution||'',creator:record?.creator||'',
    licenseUrl:record?.licenseUrl||'',changes:record?.changes||'',accessed:record?.accessed||'',
    id:record?.id||'',sets:(record?.sets||[]).map(id=>[id,names.get(id)]),
    defaults:[...record?.subjects||[],...record?.topics||[]],uses:new Set(),cards:[],variants:[],bytes:0
  };
  item.variants.push([path,data.length,sha.slice(0,16)]);
  item.bytes+=data.length;
  groups.set(group,item);paths.set(path,item);
  if(!fingerprints.has(sha))fingerprints.set(sha,[]);
  fingerprints.get(sha).push(path);
}
const redirects=new Map(JSON.parse(read('vercel.json')).rewrites.map(r=>[r.source,r.destination]));
function reference(value,file){
  if(value?.includes('|')){for(const path of value.split('|'))reference(path,file);return}
  if(!value||/^(?:data:|blob:|#)/i.test(value)||/[{}`$]/.test(value))return;
  let u;
  try{u=new URL(value,'https://www.teacharcade.com'+publicPath(file))}catch{return}
  if(!isImage.test(u.pathname))return;
  if(!['teacharcade.com','www.teacharcade.com'].includes(u.hostname)){
    external.add(u.hostname);return;
  }
  let key;
  try{key=decodeURIComponent(u.pathname)}catch{return}
  const row=paths.get(redirects.get(key)||key);
  if(row)row.uses.add(publicPath(file));
  else if(!missing.has(key))missing.set(key,publicPath(file));
}
for(const f of files.filter(f=>f.startsWith('public/')&&/\.(html|css|js|mjs|json)$/i.test(f))){
  if(f.startsWith('public/multiplayer/covers/')||f.startsWith('public/image-library/'))continue;
  const body=read(f,'utf8');
  if(f.endsWith('.html')){
    for(const [tag] of body.matchAll(/<(?:img|source|link|meta|video)\b[^>]*>/gi)){
      for(const [,attr,v] of tag.matchAll(/\s(src|href|poster|content|(?:image)?srcset)\s*=\s*["']([^"']+)["']/gi)){
        if(/srcset/i.test(attr))for(const part of v.split(','))reference(part.trim().split(/\s/)[0],f);
        else reference(v,f);
      }
    }
  }
  for(const [,v] of body.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi))reference(v,f);
  for(const [,v] of body.matchAll(/["'](\/(?!\/)[^"'\s<>]+\.(?:webp|svg|png|jpe?g|gif|avif))["']/gi))reference(v,f);
}
const cards=await loadCards();
for(const [id,card] of cards){
  for(const path of new Set([card.image,card.homeArt?.image].filter(Boolean))){
    const row=paths.get(path);
    if(row)row.cards.push(id);
  }
}
const tileKeys=new Set();
for(const page of pages)renderTiles(read('public/'+page+'/index.html','utf8'),tileRules,tileKeys);
for(const key of tileKeys){
  const row=tileRules[key]?paths.get(approved.get(tileRules[key]).path):groups.get(key);
  if(row)row.tiles=[...row.tiles||[],key];
}
const rows=[...groups.values()].map(row=>{
  row.uses=[...row.uses].sort();
  row.variants.sort((a,b)=>a[1]-b[1]);
  row.status=decisions[row.key]?.status||(row.id?'approved':'review');
  row.note=decisions[row.key]?.note||'';
  row.tags=decisions[row.key]?.tags||[];
  row.unlinked=!row.tiles?.length&&!row.uses.length&&!row.cards.length&&!row.sets.length&&!row.defaults.length;
  return row;
});
const duplicates=[...fingerprints.values()].filter(x=>x.length>1);
const report={files:paths.size,images:rows.length,bytes:rows.reduce((s,r)=>s+r.bytes,0),
  approved:approved.size,ai:rows.filter(r=>r.origin==='AI artwork').length,unlinked:rows.filter(r=>r.unlinked).length,
  cards:cards.size,bindings:Object.keys(placements).length,duplicates,missing:[...missing].sort(),external:[...external].sort()};
console.log(JSON.stringify({...report,missing:missing.size,external:external.size}));
const output='development-hq/app/lib/image-inventory.js';
const encoded=gzipSync(JSON.stringify({report,rows}),{level:9}).toString('base64');
const contents='// Generated by scripts/images/inventory.mjs. Private server data.\nexport default "'+encoded+'";\n';
if(process.argv.includes('--write'))writeFileSync(output,contents);
if(process.argv.includes('--check'))assert(read(output,'utf8')===contents,'Refresh the Development HQ image inventory');
if(process.argv.includes('--details'))console.log(JSON.stringify(report.missing,null,2));
