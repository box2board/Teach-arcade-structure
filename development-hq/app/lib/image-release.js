import {seal,reverse} from './image-approval.js';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

export const digest=value=>createHash('sha256').update(value).digest('hex');
function check(ok,reason){if(!ok)throw Error(reason)}
function field(value){
  check(typeof value==='string'&&value.trim()&&value.length<=250&&!/[<>\x00-\x1f]/.test(value),'Provide valid credit and title fields.');
  return value.trim();
}
function link(value){
  const url=new URL(field(value));
  check(url.protocol==='https:'&&!url.username&&!url.password,'Use a public HTTPS source.');
  return url.href;
}
export async function prepareRelease(plan,rows,bytes){
  check(plan?.version===1&&Array.isArray(plan.targets)&&plan.targets.length<=30,'Choose up to 30 placements.');
  const original=rows.find(r=>r.key===plan.original);
  check(!plan.original||original,'The original image is no longer available.');
  if(original)check(JSON.stringify(plan.fingerprints)===JSON.stringify(original.variants.map(v=>v[2])),'Original changed since review.');
  const valid=new Set([...(original?.cards||[]),...(original?.tiles||[])]);
  check(plan.targets.every(k=>valid.has(k))&&new Set(plan.targets).size===plan.targets.length,'Invalid or repeated placement.');
  check(!original||plan.targets.length,'Choose at least one placement.');
  const release={targets:plan.targets,original:original?.key||'',id:plan.id};
  if(!bytes){
    const next=rows.find(r=>r.id&&r.id===plan.id&&r.status==='approved');
    check(next&&next!==original&&plan.targets.length,'Choose a different approved image and at least one placement.');
    return release;
  }
  check(bytes.length>0&&bytes.length<=3500000,'Use an image under 3.5 MB.');
  const info=await sharp(bytes,{limitInputPixels:24000000,failOn:'warning'}).metadata();
  check(['png','jpeg','webp'].includes(info.format)&&!((info.pages||1)>1),'Choose a single still JPEG, PNG or WebP.');
  const {width,height}=info.autoOrient||info;
  check(width>=640&&height>=360,'The original must be at least 640 × 360.');
  const output=await sharp(bytes,{limitInputPixels:24000000,failOn:'warning'}).rotate()
    .resize(640,360,{position:'centre'}).webp({quality:82}).toBuffer();
  const hash=digest(output);
  check(!rows.some(r=>r.variants.some(v=>v[2]===hash.slice(0,16))),'Identical artwork already exists. Select it from the library.');
  const a=plan.credit;
  check(a?.confirmed===true&&['CC0','Public domain'].includes(a.license),'Confirm CC0 or public domain rights.');
  const id='hq-'+hash.slice(0,24);
  const record={id,path:'/assets/images/library/'+id+'.webp',title:field(a.title),creator:field(a.creator),
    source:new URL(link(a.url)).hostname,url:link(a.url),license:a.license,licenseUrl:link(a.licenseUrl),
    attribution:field(a.attribution),accessed:new Date().toISOString().slice(0,10),
    changes:'Centered 640 × 360 WebP crop, metadata removed',reviewedBy:'Teach Arcade administrator'};
  return {...release,id,record,output};
}
export function changes(release,files){
  const result={};
  const set=(name,value)=>{result['data/images/'+name+'.json']=JSON.stringify(value,null,2)+'\n'};
  if(release.record){
    check(!files.additions.some(r=>r.id===release.id),'Upload already registered.');
    set('additions',[...files.additions,release.record]);
    result['public'+release.record.path]=release.output;
  }
  for(const name of ['placements','tiles']){
    const targets=release.targets.filter(k=>k.startsWith('/')===(name==='tiles'));
    if(targets.length){
      const updated={...files[name]};
      for(const k of targets){
        if(release.restore?.[k]===null)delete updated[k];
        else updated[k]=release.restore?.[k]??release.id;
      }
      set(name,updated);
    }
  }
  return result;
}
export async function stage(release,encoded,request,key,rollback){
  const base=(await request('/commits/main')).sha;
  async function file(path){
    const remote=await request('/contents/'+path+'?ref='+base);
    return Buffer.from(remote.content,'base64').toString('utf8');
  }
  const inventory=await file('development-hq/app/lib/image-inventory.js');
  check(inventory.split('"')[1]===encoded,'The inventory changed. Refresh HQ before continuing.');
  const names=['additions','placements','tiles'];
  const files=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await file('data/images/'+n+'.json'))])));
  if(rollback)release=reverse(rollback.data,files,rollback.rows);
  const updates=changes(release,files);
  const before=release.targets.map(k=>[k,files[k.startsWith('/')?'tiles':'placements'][k]??null]);
  const after=Object.fromEntries(release.targets.map(k=>[k,release.restore?release.restore[k]:release.id]));
  const tree=await Promise.all(Object.entries(updates).map(async ([path,value])=>{
    const blob=await request('/git/blobs',{encoding:'base64',content:Buffer.from(value).toString('base64')});
    return {path,mode:'100644',type:'blob',sha:blob.sha};
  }));
  const branch='hq-images/'+digest(base+JSON.stringify(tree)+crypto.randomUUID()).slice(0,24);
  const root=await request('/git/trees',{base_tree:base,tree});
  const commit=await request('/git/commits',{message:'Stage reviewed artwork '+release.id,tree:root.sha,parents:[base]});
  check((await request('/commits/main')).sha===base,'Website changed during review. Retry with current data.');
  await request('/git/refs',{ref:'refs/heads/'+branch,sha:commit.sha});
  try{
    const pr=await request('/pulls',{head:branch,base:'main',draft:true,title:'Image review • '+release.id,
      body:['<!-- image-receipt:'+seal({branch,base,source:commit.sha,before,after,id:release.id},key)+' -->','Review the generated image build and website preview before approving.','Previous image: '+(release.original||'none'),'Assignments: '+(release.targets.join(', ')||'library only'),'Source revision: '+base].join('\n\n')});
    return {number:pr.number,url:pr.html_url,message:'Draft created. Wait for the generated files and review the preview before merging.'};
  }catch{
    return {url:'https://github.com/box2board/Teach-arcade-structure/compare/main...'+branch,message:'Branch created. Open the comparison to finish creating the draft.'};
  }
}
