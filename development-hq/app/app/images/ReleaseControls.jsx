'use client';
import {useState,useEffect} from 'react';
import {releaseAction} from './actions';
export default function ReleaseControls({number,allowPublish}){
  const [ref,setRef]=useState(''),[review,setReview]=useState(null),[busy,setBusy]=useState(false),[visited,setVisited]=useState(false);
  useEffect(()=>{try{setRef(number?String(number):localStorage.getItem('hq-image-number')||'');if(number)localStorage.setItem('hq-image-number',String(number))}catch{}setReview(null);setVisited(false)},[number]);
  async function run(action){
    if(action==='publish'&&!window.confirm('Publish review #'+ref+' to Teach Arcade? This merges the reviewed changes and triggers a live deployment.'))return;
    if(action==='restore'&&!window.confirm('Create a preview of the previous image assignments? This does not change the live site.'))return;
    setBusy(true);
    try{
      const result=await releaseAction(action,Number(ref),review?.sha);
      setReview(result);setVisited(false);
      if(result.number){setRef(String(result.number));try{localStorage.setItem('hq-image-number',String(result.number))}catch{}}
    }catch{setReview({message:'Connection interrupted. Check GitHub before retrying.'})}
    finally{setBusy(false)}
  }
  return <section className="releasebox"><h3>Review a website change</h3>
    <label>Image review number<input type="number" min="1" value={ref} disabled={busy} onChange={e=>{setRef(e.target.value);setReview(null);setVisited(false)}}/></label>
    <button type="button" disabled={busy||!ref} onClick={()=>run('inspect')}>Check preview</button>
    {review?.url&&<a href={review.url} target="_blank" rel="noreferrer">View review #{ref} ↗</a>}
    <p role="status">{busy?'Checking GitHub…':review?.message}</p>
    {review?.targets?.map(k=><div key={k}>{k}</div>)}
    {review?.preview&&<p><a href={review.preview} target="_blank" rel="noreferrer" onClick={()=>setVisited(true)}>Open verified website preview ↗</a></p>}
    <button type="button" disabled={busy||!allowPublish||!visited||!review?.sha} onClick={()=>run('publish')}>Publish changes</button>
    <button type="button" disabled={busy||!review?.canRestore} onClick={()=>run('restore')}>Restore previous version</button>
    {!allowPublish&&<p>Live publishing is disabled for this environment.</p>}
  </section>
}
