// Server/build use only. Public pages receive HTML and their own image URLs.
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=new URL('../../',import.meta.url);
const read=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
const {defaults,images}=read('public/multiplayer/covers/registry.json');
export const decisions=read('data/images/reviews.json');
export const placements=read('data/images/placements.json');
export const approved=new Map();
const coverCount=images.length;
for(const row of [...images,...read('data/images/additions.json')]){
  const r={...defaults[row.license],...row};
  assert(/^[a-z0-9-]+$/.test(r.id)&&!approved.has(r.id),r.id);
  assert(/^(?:\/multiplayer\/covers|\/assets\/images\/library)\/[a-z0-9-]+\.webp$/.test(r.path)&&r.path.endsWith('/'+r.id+'.webp'),r.path);
  for(const key of ['title','creator','source','url','license','licenseUrl','attribution','accessed','changes'])assert(r[key]?.trim(),r.id+' needs '+key);
  for(const key of ['url','licenseUrl'])assert.equal(new URL(r[key]).protocol,'https:');
  assert(existsSync(fileURLToPath(new URL('public'+r.path,root))),r.path);
  if(approved.size>=coverCount){
    assert(r.path.startsWith("/assets/images/library/"),r.id);
    assert(['CC0','Public domain'].includes(r.license)&&r.reviewedBy?.trim(),r.id+' needs a rights review');
    assert(!defaults[row.license]||Object.keys(defaults[row.license]).every(k=>row[k]),'Record item-level provenance for '+r.id);
  }
  approved.set(r.id,r);
}
export function assigned(id){
  if(!Object.hasOwn(placements,id))return null;
  const key=placements[id], r=approved.get(key);
  assert(r && decisions[r.path]?.status!=='reject','Unapproved image for '+id);
  return {image:r.path,imageSrcset:undefined,libraryId:r.id};
}
