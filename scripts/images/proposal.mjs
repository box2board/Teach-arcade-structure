// Import a local HQ proposal on a clean review branch. Dry run by default.
import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFileSync as run} from 'node:child_process';
import assert from 'node:assert/strict';
import encoded from '../../development-hq/app/lib/image-inventory.js';
import {prepareRelease,changes} from '../../development-hq/app/lib/image-release.js';

const plan=JSON.parse(read(process.argv[2]));
const {rows}=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')));
const file=plan.image?Buffer.from(plan.image.split(',')[1],'base64'):null;
const release=await prepareRelease(plan,rows,file);
const files=Object.fromEntries(['additions','placements','tiles'].map(k=>[k,JSON.parse(read('data/images/'+k+'.json'))]));
const updates=changes(release,files);
console.log(release.id,release.targets,Object.keys(updates));
if(!process.argv.includes('--apply'))console.log('Dry run only.');
else{
  const branch=run('git',['branch','--show-current'],{encoding:'utf8'}).trim();
  assert(branch&&!['main','master'].includes(branch),'Use a feature branch');
  assert(!run('git',['status','--porcelain']).length,'Use a clean checkout.');
  run('npm',['run','images:check'],{stdio:'inherit'});
  if(release.record)assert(!existsSync('public'+release.record.path));
  for(const [path,content] of Object.entries(updates))write(path,content);
  run('npm',['run','images:refresh'],{stdio:'inherit'});
  run('python3',['scripts/images/compare.py'],{stdio:'inherit'});
  run('npm',['run','images:check'],{stdio:'inherit'});
}
