// Studio consumes website releases. Its checked-in fallback is never authored here.
import {readFileSync, writeFileSync, copyFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const directory='public/multiplayer/covers';
const lock='scripts/classroom-covers.sha256';
const digest=data=>createHash('sha256').update(data).digest('hex');

function snapshot(root){
  const read=file=>readFileSync(join(root,file));
  const registry=read('registry.json');
  const module=read('index.js');
  const index=JSON.parse(module.toString().split('export default ')[1].trim().replace(/;$/,''));
  assert.equal(index.version,1);
  const {images}=JSON.parse(registry);
  assert.deepEqual(images.map(r=>r.id),index.assets);
  const files=['registry.json','index.js'];
  for(const [i,row] of images.entries()){
    assert(/^[a-z0-9-]+$/.test(row.id));
    const file=row.id+'.webp';
    assert.equal(row.path,'/multiplayer/covers/'+file);
    assert.equal(digest(read(file)).slice(0,16),index.hashes[i],file);
    for(const id of row.sets)assert.equal(index.sets[id],i,id);
    files.push(file);
  }
  return {files,signature:digest(Buffer.concat([registry,module]))+'\n'};
}

if(process.argv[2]==='--from'){
  const cwd=resolve(process.argv[3]);
  assert.notEqual(cwd,process.cwd(),'Point --from at the reviewed website checkout');
  execFileSync(process.execPath,['scripts/question-covers.mjs'],{cwd,stdio:'inherit'});
  const source=join(cwd,directory);
  const update=snapshot(source);
  const previous=snapshot(directory);
  assert.equal(previous.signature,readFileSync(lock,'utf8'),'Local fallback edits detected');
  // Never remove retired files or replace unrelated work automatically.
  for(const file of update.files)copyFileSync(join(source,file),join(directory,file));
  writeFileSync(lock,update.signature);
}
const backup=snapshot(directory);
assert.equal(backup.signature,readFileSync(lock,'utf8'),'Refresh Studio from the website using --from');
const known=new Set(backup.files);
for(const file of readdirSync(directory)){
  if(file.endsWith('.webp')&&!known.has(file))console.warn('Retired backup, review for removal:',file);
}
console.log('Verified classroom cover backup:',backup.files.length-2,'images');
