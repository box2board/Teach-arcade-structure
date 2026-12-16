'use server';
import {requireAdmin} from '../../lib/neon';
import {gunzipSync} from 'node:zlib';
import encoded from '../../lib/image-inventory';
import {prepareRelease,stage} from '../../lib/image-release';

export async function submitImage(form){
  await requireAdmin();
  const token=process.env.HQ_IMAGE_GITHUB_TOKEN;
  if(!token||process.env.HQ_IMAGE_STAGING!=='enabled')return {message:'GitHub staging is disabled. Export the proposal for review.'};
  try{
    const plan=JSON.parse(form.get('plan'));
    const file=form.get('file');
    const {rows}=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')));
    const release=await prepareRelease(plan,rows,file?Buffer.from(await file.arrayBuffer()):null);
    return await stage(release,encoded,async(path,body)=>{
      const result=await fetch('https://api.github.com/repos/box2board/Teach-arcade-structure'+path,{
        headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
        method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!result.ok)throw Error('GitHub staging failed ('+result.status+'). Check repository access or an existing draft.');
      return result.json();
    });
  }catch(error){
    return {message:error.message.slice(0,180)};
  }
}
