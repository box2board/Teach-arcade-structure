'use client';
import {useEffect,useState,useRef,useMemo} from 'react';

const website='https://www.teacharcade.com';
const storage='devhq-image-review-v1';
const size=b=>b>=1e6?(b/1e6).toFixed(1)+' MB':(b/1000).toFixed(1)+' KB';
const count=24;
const statuses={approved:'Approved',review:'Needs review',keep:'Keep existing',reject:'Reject',hold:'On hold'};
const summary=r=>r.uses.length+' files · '+r.sets.length+' sets · '+r.cards.length+' cards';
function Photo({row,large=false}){
  const [broken,setBroken]=useState(false);
  if(!row.key.startsWith('/')||broken)return <div className="placeholder">Preview unavailable</div>;
  const path=(large?row.variants.at(-1):row.variants[0])[0];
  return <img alt="" src={website+path} onError={()=>setBroken(true)} referrerPolicy="no-referrer" loading="lazy" decoding="async"/>;
}
export default function Browser({report,rows}){
  const [query,setQuery]=useState(''),[section,setSection]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(0);
  const [edits,setEdits]=useState({}),[message,setMessage]=useState(''),[item,setItem]=useState(null);
  const dialog=useRef(null);
  useEffect(()=>{try{const raw=localStorage.getItem(storage);if(raw)setEdits(JSON.parse(raw))}catch{setMessage('Local drafts unavailable. Export before leaving.')}},[]);
  const choices=useMemo(()=>rows.filter(r=>r.id).sort((a,b)=>a.title.localeCompare(b.title)),[rows]);
  const sections=useMemo(()=>[...new Set(rows.map(r=>r.section))].sort(),[rows]);
  const selected=rows.filter(r=>{
    if(section&&section!==r.section)return false;
    const status=edits[r.key]?.status||r.status;
    if(filter==='AI' ? r.origin!=='AI artwork':filter==='unlinked' ? !r.unlinked:filter==='draft' ? !edits[r.key]:filter&&status!==filter)return false;
    return !query||[r.title,r.key,r.creator,r.source,r.origin,...r.uses,...r.cards,...r.sets.flat(),...r.defaults,...r.tags,edits[r.key]?.tags].join(' ').toLowerCase().includes(query.toLowerCase().trim());
  });
  function save(next){
    setEdits(next);
    try{localStorage.setItem(storage,JSON.stringify(next));setMessage('Draft saved in this browser. Export to send for review.')}
    catch{setMessage('Export this draft before leaving. Browser storage is unavailable.')}
  }
  function exportPlan(){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,edits},null,2)],{type:'application/json'}));
    link.download='image-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  function record(event){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const entry={status:form.get('status'),note:form.get('note'),tags:form.get('tags'),replacement:form.get('replacement')||'',files:item.variants.map(v=>v[2]),cards:item.cards,tiles:item.tiles||[]};
    save({...edits,[item.key]:entry});dialog.current.close();
  }
  const edit=item&&edits[item.key];
  return <main className="artdesk">
    <a href="/">← Development HQ</a>
    <div className="artbar"><div><h1>Image library</h1><p>Private inventory · {report.files.toLocaleString()} files · {size(report.bytes)}</p></div>
    <button disabled={!Object.keys(edits).length} onClick={exportPlan}>Export review ({Object.keys(edits).length})</button></div>
    <div className="artmetrics">{[['Images',report.images,''],['Approved',report.approved,'approved'],['AI artwork',report.ai,'AI'],['No detected use',report.unlinked,'unlinked']].map(([label,n,value])=>
    <button key={label} aria-pressed={filter===value} onClick={()=>{setFilter(value);setSection('');setQuery('');setPage(0)}}><strong>{n.toLocaleString()}</strong>{label}</button>)}</div>
    <details><summary>Audit · {report.duplicates.length} duplicate groups · {report.missing.length} unresolved paths</summary>
    <p>Static references and catalog assignments only. Dynamically constructed URLs can be missed. Verify each flagged file before removal. Previews use the live website.</p>
    {[...report.missing,...report.duplicates].map(x=><p key={x[0]}>{x.join(' → ')}</p>)}</details>
    <section className="artfilters">
      <input type="search" aria-label="Search images" placeholder="Search images, tags, set names or paths" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/>
      <select aria-label="Section" value={section} onChange={e=>{setSection(e.target.value);setPage(0)}}><option value="">All sections</option>{sections.map(x=><option key={x}>{x}</option>)}</select>
      <select aria-label="Review status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}><option value="">All records</option>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}<option value="AI">AI artwork</option><option value="unlinked">No detected use</option><option value="draft">My drafts</option></select>
    </section>
    <p role="status">{message}</p>
    <div className="artbar"><strong>{selected.length} results</strong><div><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button> {page+1} / {Math.max(1,Math.ceil(selected.length/count))} <button disabled={(page+1)*count>=selected.length} onClick={()=>setPage(page+1)}>Next</button></div></div>
    <section className="artgrid">{selected.slice(page*count,page*count+count).map(r=>
      <button key={r.key} onClick={()=>{setItem(r);dialog.current.showModal()}}><Photo row={r}/><span>{r.section} · {r.origin}</span><b>{r.title}</b><small>{summary(r)}</small><span>{edits[r.key]?'Draft · ':''}{statuses[edits[r.key]?.status||r.status]} · {size(r.bytes)}</span></button>)}</section>
    <dialog ref={dialog} aria-label="Image review" onClose={()=>setItem(null)}>{item&&<>
      <button onClick={()=>dialog.current.close()}>Close</button>
      <h2>{item.title}</h2><Photo key={item.key} row={item} large/>
      <p>{item.origin} · {item.creator||'Creator unverified'} · {item.accessed}</p>
      {item.source.startsWith('https://')?<a href={item.source} target="_blank" rel="noreferrer">Source record ↗</a>:<code>{item.source||'No verified source'}</code>}
      {item.licenseUrl&&<> · <a href={item.licenseUrl} target="_blank" rel="noreferrer">Rights record ↗</a></>}
      <p>{item.changes} {item.credit&&'Attribution: '+item.credit}</p>
      <details><summary>Files and usage · {summary(item)}</summary>
      {item.variants.map(([path,bytes])=><p key={path}>{path} · {size(bytes)}</p>)}
      {item.uses.map(path=><p key={path}>{path}</p>)}
      {item.sets.map(([id,title])=><p key={id}>{title} · {id}</p>)}
      {[...item.defaults,...item.cards,...item.tiles||[]].map(k=><p key={k}>{k}</p>)}</details>
      <form onSubmit={record}>
        <label>Editorial decision<select name="status" defaultValue={edit?.status||item.status}>{Object.entries(statuses).filter(([v])=>item.id?v==='approved'||v==='hold':v!=='approved').map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label>Tags<input name="tags" defaultValue={edit?.tags??item.tags.join(', ')} maxLength={300}/></label>
        <label>Local notes (included in export only)<textarea name="note" defaultValue={edit?.note??item.note} maxLength={1000}/></label>
        {!!(item.cards.length||item.tiles?.length)&&<label>Propose artwork for these resource cards<select name="replacement" defaultValue={edit?.replacement||''}><option value="">Keep current assignments</option>{choices.filter(r=>r.key!==item.key).map(r=><option key={r.key} value={r.id}>{r.title} · {r.id}</option>)}</select></label>}
        <p>Drafts stay in this browser. Only verified artwork can be assigned. Changes require a reviewed repository update.</p>
        <button>Save draft</button>{edit&&<button type="button" onClick={()=>{const next={...edits};delete next[item.key];save(next);dialog.current.close()}}>Discard draft</button>}
      </form>
    </>}</dialog>
  </main>;
}
