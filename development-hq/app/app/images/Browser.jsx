'use client';
import {useEffect,useState,useRef,useMemo} from 'react';

import Publisher from './Publisher';
const website='https://www.teacharcade.com';
const storage='devhq-image-review-v1';
const size=b=>b>=1e6?(b/1e6).toFixed(1)+' MB':(b/1000).toFixed(1)+' KB';
const count=24;
const statuses={approved:'Approved',review:'Needs review',keep:'Keep existing',reject:'Reject',hold:'On hold'};
const summary=r=>r.uses.length+' references · '+r.sets.length+' sets · '+(r.cards.length+(r.tiles?.length||0))+' cards · '+r.defaults.length+' defaults';
function Photo({row,large=false}){
  const [broken,setBroken]=useState(false);
  if(!row.key.startsWith('/')||broken)return <div className="placeholder">Preview unavailable</div>;
  const path=(large?row.variants.at(-1):row.variants[0])[0];
  return <img alt="" src={website+path} onError={()=>setBroken(true)} referrerPolicy="no-referrer" loading="lazy" decoding="async"/>;
}
export default function Browser({report,rows,matches,enabled=false,allowPublish=false}){
  const [start,setStart]=useState(null);
  const panel=useRef(null);
  const [sort,setSort]=useState('title');
  const similar=useMemo(()=>{
    const byHash=new Map(rows.map(r=>[r.variants.at(-1)[2],r]));
    const links=new Map();
    for(const [a,b] of matches?.pairs||[]){
      for(const [first,second] of [[a,b],[b,a]]){
        const key=byHash.get(first).key;
        links.set(key,[...links.get(key)||[],byHash.get(second)]);
      }
    }
    return links;
  },[matches,rows]);
  const usage=r=>r.uses.length+r.cards.length+r.sets.length+r.defaults.length+(r.tiles?.length||0);
  const checks={
    failed:['Failed to open',r=>matches?.failures.includes(r.variants.at(-1)[0])],
    unknown:['Source unverified',r=>r.origin==='Unverified'],
    large:['Files ≥ 500 KB',r=>r.variants.some(v=>v[1]>=500000)],
    similar:['Similar artwork',r=>similar.has(r.key)],
    legacy:['Unlinked subjects & topics',r=>r.unlinked&&['Topics','Subjects'].includes(r.section)],
    other:['Other unlinked',r=>r.unlinked&&!['Topics','Subjects'].includes(r.section)],
    shared:['Multiple assignments',r=>r.cards.length+r.sets.length+(r.tiles?.length||0)>1],
    used:['Detected use',r=>!r.unlinked]
  };
  const [query,setQuery]=useState(''),[section,setSection]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(0);
  const [edits,setEdits]=useState({}),[message,setMessage]=useState(''),[item,setItem]=useState(null);
  const dialog=useRef(null);
  useEffect(()=>{try{const raw=localStorage.getItem(storage);if(raw)setEdits(JSON.parse(raw))}catch{setMessage('Local drafts unavailable. Export before leaving.')}},[]);
  const choices=useMemo(()=>rows.filter(r=>r.id).sort((a,b)=>a.title.localeCompare(b.title)),[rows]);
  const sections=useMemo(()=>[...new Set(rows.map(r=>r.section))].sort(),[rows]);
  const selected=rows.filter(r=>{
    if(section&&section!==r.section)return false;
    const status=edits[r.key]?.status||r.status;
    if(checks[filter] ? !checks[filter][1](r) : filter==='AI' ? r.origin!=='AI artwork':filter==='unlinked' ? !r.unlinked:filter==='draft' ? !edits[r.key]:filter&&status!==filter)return false;
    return !query||[r.title,r.key,r.id,r.section,...r.variants.map(v=>v[0]),...(r.tiles||[]),r.creator,r.source,r.origin,...r.uses,...r.cards,...r.sets.flat(),...r.defaults,...r.tags,edits[r.key]?.tags].join(' ').toLowerCase().includes(query.toLowerCase().trim());
  }).sort((a,b)=>(sort==='bytes'?b.bytes-a.bytes:sort==='usage'?usage(b)-usage(a):0)||a.title.localeCompare(b.title));
  function download(){
    const data=selected.map(r=>({...r,similar:(similar.get(r.key)||[]).map(x=>x.key)}));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download='image-audit.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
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
  return <section className="artdesk">
    <a href="/">← Development HQ</a>
    <div className="artbar"><div><div className="eyebrow">Teach Arcade / Asset review</div><h1>Image library</h1><p>Private inventory · {report.files.toLocaleString()} files · {size(report.bytes)}</p></div>
    <button disabled={!Object.keys(edits).length} onClick={exportPlan}>Export review ({Object.keys(edits).length})</button></div>
    <details className="pubpanel" ref={panel}><summary>Upload or replace artwork</summary>
      <Publisher allowPublish={allowPublish} key={start?.key||'new'} initial={start} rows={rows} enabled={enabled}/>
    </details>
    <div className="artmetrics">{[['Images',report.images,''],['Approved',rows.filter(r=>(edits[r.key]?.status||r.status)==='approved').length,'approved'],...['unknown','large','similar'].map(k=>[checks[k][0],rows.filter(checks[k][1]).length,k]),['No detected use',report.unlinked,'unlinked']].map(([label,n,value])=>
    <button key={label} aria-pressed={filter===value} onClick={()=>{setFilter(value);setSection('');setQuery('');setPage(0)}}><strong>{n.toLocaleString()}</strong>{label}</button>)}</div>
    <aside className="auditnote"><strong>{report.duplicates.length} exact duplicate groups · {report.missing.length} unresolved paths</strong>
    <p>{matches?matches.compared.toLocaleString()+' images compared visually · '+matches.pairs.length+' candidate pairs · '+matches.skipped+' skipped · '+matches.failures.length+' failed.':'Visual scan needs a refresh.'} {matches?.failures.length>0&&<button onClick={()=>{setFilter('failed');setQuery('');setSection('');setPage(0)}}>Review failed images</button>} Review candidates before changing files. Older subject and topic images may be needed for rollback.</p></aside>
    <details><summary>Audit · {report.duplicates.length} duplicate groups · {report.missing.length} unresolved paths</summary>
    <p>Static references and catalog assignments only. Dynamically constructed URLs can be missed. Verify each flagged file before removal. Previews use the live website.</p>
    {[...report.missing,...report.duplicates].map(x=><p key={x[0]}>{x.join(' → ')}</p>)}</details>
    <section className="artfilters">
      <input type="search" aria-label="Search images" placeholder="Search images, tags, set names or paths" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/>
      <select aria-label="Section" value={section} onChange={e=>{setSection(e.target.value);setPage(0)}}><option value="">All sections</option>{sections.map(x=><option key={x}>{x}</option>)}</select>
      <select aria-label="Review status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}><option value="">All records</option>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}{Object.entries(checks).map(([k,[label]])=><option value={k} key={k}>{label}</option>)}<option value="AI">AI artwork</option><option value="unlinked">No detected use</option><option value="draft">My drafts</option></select>
      <select aria-label="Sort images" value={sort} onChange={e=>{setSort(e.target.value);setPage(0)}}>
        <option value="title">Title A–Z</option><option value="bytes">Largest groups</option><option value="usage">Most references</option>
      </select>
    </section>
    {message&&<p role="status">{message}</p>}
    <div className="artbar"><strong role="status">{selected.length} results · {size(selected.reduce((n,r)=>n+r.bytes,0))}</strong>
    <button onClick={download} disabled={!selected.length}>Export filtered inventory</button><div><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button> {page+1} / {Math.max(1,Math.ceil(selected.length/count))} <button disabled={(page+1)*count>=selected.length} onClick={()=>setPage(page+1)}>Next</button></div></div>
    <section className="artgrid">{selected.slice(page*count,page*count+count).map(r=>
      <button key={r.key} onClick={()=>{setItem(r);dialog.current.showModal()}}><Photo row={r}/><span>{r.section} · {r.origin}</span><b>{r.title}</b><small>{summary(r)}</small><span>{edits[r.key]?'Draft · ':''}{statuses[edits[r.key]?.status||r.status]} · {size(r.bytes)}</span></button>)}</section>
    <dialog ref={dialog} aria-label="Image review" onClose={()=>setItem(null)}>{item&&<>
      <button onClick={()=>dialog.current.close()}>Close</button>
      {!!(item.cards.length||item.tiles?.length)&&<button onClick={()=>{setStart(item);dialog.current.close();panel.current.open=true;panel.current.scrollIntoView()}}>Replace on selected cards</button>}
      <h2>{item.title}</h2><Photo key={item.key} row={item} large/>
      {similar.has(item.key)&&<section className="comparisons"><h3>Possible visual matches</h3>{similar.get(item.key).map(r=><button key={r.key} onClick={()=>{setItem(r);dialog.current.scrollTop=0}}><Photo row={r}/>{r.title} · {size(r.bytes)}</button>)}<p>Save any edits before opening another image.</p></section>}
      <p>{item.origin} · {item.creator||'Creator unverified'} · {item.accessed}</p>
      {item.source.startsWith('https://')?<a href={item.source} target="_blank" rel="noreferrer">Source record ↗</a>:<code>{item.source||'No verified source'}</code>}
      {item.licenseUrl&&<> · <a href={item.licenseUrl} target="_blank" rel="noreferrer">Rights record ↗</a></>}
      <p>{item.changes} {item.credit&&'Attribution: '+item.credit}</p>
      <details><summary>Files and usage · {summary(item)}</summary>
      {item.variants.map(([path,bytes])=><p key={path}>{path} · {size(bytes)}</p>)}
      {item.uses.map(path=><p key={path}>{path.endsWith('.html')?<a href={website+path} target="_blank" rel="noreferrer">{path} ↗</a>:path}</p>)}
      {item.sets.map(([id,title])=><p key={id}>{title} · {id}</p>)}
      {[...item.defaults,...item.cards,...item.tiles||[]].map(k=><p key={k}>{k}</p>)}</details>
      <form key={item.key} onSubmit={record}>
        <label>Editorial decision<select name="status" defaultValue={edit?.status||item.status}>{Object.entries(statuses).filter(([v])=>item.id?v==='approved'||v==='hold':v!=='approved').map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label>Tags<input name="tags" defaultValue={edit?.tags??item.tags.join(', ')} maxLength={300}/></label>
        <label>Local notes (included in export only)<textarea name="note" defaultValue={edit?.note??item.note} maxLength={1000}/></label>
        {!!(item.cards.length||item.tiles?.length)&&<label>Propose artwork for these resource cards<select name="replacement" defaultValue={edit?.replacement||''}><option value="">Keep current assignments</option>{choices.filter(r=>r.key!==item.key).map(r=><option key={r.key} value={r.id}>{r.title} · {r.id}</option>)}</select></label>}
        <p>Drafts stay in this browser. Only verified artwork can be assigned. Changes require a reviewed repository update.</p>
        <button>Save draft</button>{edit&&<button type="button" onClick={()=>{const next={...edits};delete next[item.key];save(next);dialog.current.close()}}>Discard draft</button>}
      </form>
    </>}</dialog>
  </section>;
}
