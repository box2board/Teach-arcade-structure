import {createHmac,timingSafeEqual} from 'node:crypto';

const repository='box2board/Teach-arcade-structure';
function requireState(ok,message){if(!ok)throw Error(message)}
export function seal(data,key){
  const content=Buffer.from(JSON.stringify(data)).toString('base64url');
  const mac=createHmac('sha256',key).update('teacharcade:image:v1:'+content).digest('hex');
  return content+'.'+mac;
}
export function receipt(body,key){
  const match=body.match(/<!-- image-receipt:([\w-]+)\.([\da-f]{64}) -->/);
  requireState(match,'This change does not have an HQ receipt.');
  const data=JSON.parse(Buffer.from(match[1],'base64url').toString());
  const signed=seal(data,key).split('.')[1];
  requireState(timingSafeEqual(Buffer.from(signed),Buffer.from(match[2])),'Image receipt is invalid.');
  return data;
}
export async function inspect(number,key,request){
  requireState(Number.isSafeInteger(number)&&number>0,'Enter a valid review number.');
  const pr=await request('/pulls/'+number);
  const data=receipt(pr.body||'',key);
  requireState(pr.base.ref==='main'&&pr.head.ref===data.branch&&pr.head.repo?.full_name.toLowerCase()===repository.toLowerCase(),'Unexpected repository or branch.');
  if(pr.merged){
    requireState(pr.merge_commit_sha,'Merge is still being recorded.');
    const merged=await request('/commits/'+pr.merge_commit_sha);
    requireState(merged.parents.length===2&&merged.parents[0].sha===data.base&&merged.parents[1].sha===pr.head.sha,'This merge needs manual review.');
    const head=await request('/commits/'+pr.head.sha);
    requireState(head.parents.length===1&&head.parents[0].sha===data.source,'Unexpected release ancestry.');
    return {merged:true,data,pr};
  }
  requireState(pr.state==='open'&&(await request('/commits/main')).sha===data.base,'The draft closed or main changed. Prepare a fresh preview.');
  const runs=await request('/actions/workflows/hq-images.yml/runs?event=push&head_sha='+data.source);
  const run=runs.workflow_runs.find(r=>r.head_branch===data.branch&&r.head_sha===data.source);
  requireState(run?.conclusion==='success','The image workflow has not passed yet. Check its progress on GitHub.');
  const jobs=await request('/actions/runs/'+run.id+'/jobs');
  requireState(jobs.jobs.some(j=>j.name==='Verified image build '+pr.head.sha&&j.conclusion==='success'),'The preview commit does not match the tested build.');
  const status=await request('/commits/'+pr.head.sha+'/status');
  const web=status.statuses.find(s=>s.context==='Vercel – teach-arcade-structure');
  requireState(status.state==='success'&&web?.state==='success','Waiting for successful website checks.');
  const deployments=await request('/deployments?sha='+pr.head.sha+'&per_page=30');
  for(const deployment of deployments.filter(d=>d.sha===pr.head.sha&&d.environment.toLowerCase().includes('preview'))){
    const [latest]=await request('/deployments/'+deployment.id+'/statuses');
    if(latest?.state!=='success'||!latest.environment_url)continue;
    const url=new URL(latest.environment_url);
    if(url.protocol==='https:'&&/^teach-arcade-structure-[a-z0-9-]+\.vercel\.app$/.test(url.hostname))
      return {data,pr,preview:url.origin,sha:pr.head.sha};
  }
  throw Error('No verified public website preview is available yet.');
}
export async function publish(number,sha,key,request){
  const state=await inspect(number,key,request);
  requireState(!state.merged&&state.sha===sha,'This preview is no longer current.');
  if(state.pr.draft){
    const response=await request('graphql',{query:'mutation Ready($id:ID!){markPullRequestReadyForReview(input:{pullRequestId:$id}){pullRequest{id}}}',variables:{id:state.pr.node_id}});
    requireState(response.data?.markPullRequestReadyForReview?.pullRequest,'Could not mark this image review ready.');
  }
  requireState((await request('/commits/main')).sha===state.data.base,'Main changed. Prepare another preview.');
  const result=await request('/pulls/'+number+'/merge',{sha,merge_method:'merge'},'PUT');
  requireState(result.merged,'GitHub did not merge the reviewed commit.');
  return result.sha;
}
export function reverse(data,files,rows){
  requireState(data.before.length,'A library-only addition has no placements to restore.');
  for(const [k,id] of data.before){
    const mapping=k.startsWith('/')?files.tiles:files.placements;
    requireState((mapping[k]??null)===data.after[k],'A subsequent edit changed this placement. Restore cancelled.');
    if(id!==null)requireState(rows.some(r=>r.id===id&&r.status==='approved'),'Previous artwork is no longer approved.');
  }
  return {id:'restore',original:data.id,targets:data.before.map(([k])=>k),restore:Object.fromEntries(data.before)};
}
