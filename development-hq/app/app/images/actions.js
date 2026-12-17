'use server';
import {requireAdmin} from '../../lib/neon';
import {gunzipSync} from 'node:zlib';
import {latest} from '../../lib/image-source';
import {prepareRelease,stage} from '../../lib/image-release';
import {inspect,publish} from '../../lib/image-approval';

function connection(){
  const token=process.env.HQ_IMAGE_GITHUB_TOKEN;
  if(!token||process.env.HQ_IMAGE_STAGING!=='enabled')throw Error('GitHub staging is disabled. Export a proposal for review.');
  return async(path,body,method)=>{
    const url=path==='graphql'?'https://api.github.com/graphql':'https://api.github.com/repos/box2board/Teach-arcade-structure'+path;
    const response=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
      method:method||(body?'POST':'GET'),body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('GitHub request failed ('+response.status+'). Check the draft, repository access and review rules.');
    return response.json();
  };
}
function inventory(encoded){return JSON.parse(gunzipSync(Buffer.from(encoded,'base64'))).rows}
export async function submitImage(form){
  await requireAdmin();
  try{
    const request=connection(),plan=JSON.parse(form.get('plan')),file=form.get('file');
    const {encoded}=await latest();
    const release=await prepareRelease(plan,inventory(encoded),file?Buffer.from(await file.arrayBuffer()):null);
    return await stage(release,encoded,request,process.env.NEON_AUTH_COOKIE_SECRET);
  }catch(error){return {message:error.message.slice(0,180)}}
}
export async function releaseAction(action,number,sha){
  await requireAdmin();
  try{
    const request=connection(),key=process.env.NEON_AUTH_COOKIE_SECRET;
    if(action==='publish'){
      if(process.env.HQ_IMAGE_PUBLISH!=='enabled'||process.env.VERCEL_ENV!=='production')throw Error('Publishing is disabled in this environment.');
      const merged=await publish(number,sha,key,request);
      return {number,message:'Merged '+merged.slice(0,7)+'. Check the production deployment before confirming it is live.'};
    }
    const result=await inspect(number,key,request);
    if(action==='restore'&&result.merged){
      const {encoded}=await latest();
      return await stage(null,encoded,request,key,{data:result.data,rows:inventory(encoded)});
    }
    return {number,merged:!!result.merged,canRestore:result.merged&&result.data.before.length>0,
      preview:result.preview,sha:result.sha,url:result.pr.html_url,targets:result.data.before.map(([k])=>k),
      message:result.merged?'Merged. Restoring creates a separate draft.':'Preview ready. Open the verified website and review the affected placements.'};
  }catch(error){return {number,message:error.message.slice(0,180)}}
}
