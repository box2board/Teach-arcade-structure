'use client';
import React,{useState,useRef} from 'react';
import {draftStore} from './drafts';
import ReleaseControls from './ReleaseControls';
import {submitImage} from './actions';

const url=r=>r?'https://www.teacharcade.com'+r.variants.at(-1)[0]:'';
const label=r=>r.title+' · '+r.section;
const placements=r=>[...r.cards,...(r.tiles||[])];
function read(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('File could not be read.'));
    reader.readAsDataURL(file);
  });
}
export default function Publisher({rows,enabled=false,initial=null,allowPublish=false}){
  const [current,setCurrent]=useState(initial?.key||'');
  const [mode,setMode]=useState(initial?'library':'upload');
  const [target,setTarget]=useState([]);
  const [search,setSearch]=useState('');
  const [id,setId]=useState('');
  const [file,setFile]=useState(null),[preview,setPreview]=useState('');
  const [busy,setBusy]=useState(false),[result,setResult]=useState(null);
  const sequence=useRef(0),formRef=useRef(null);
  const [number,setNumber]=useState(null),[loaded,setLoaded]=useState(null);
  async function draft(action){
    setBusy(true);
    try{
      if(action==='clear'){
        await draftStore(null);setResult({message:'Saved draft removed from this device.'});return;
      }
      if(action==='save'){
        const fields=Object.fromEntries(new FormData(formRef.current));
        await draftStore({current,mode,target,id,file,fields,hashes:original?.variants.map(v=>v[2])});
        setResult({message:'Draft saved on this device. Saving again replaces it.'});return;
      }
      const saved=await draftStore();
      if(!saved){setResult({message:'No draft saved on this device.'});return}
      const existing=rows.find(r=>r.key===saved.current);
      if(saved.current&&(!existing||JSON.stringify(existing.variants.map(v=>v[2]))!==JSON.stringify(saved.hashes)||saved.target.some(k=>!placements(existing).includes(k)))){
        setResult({message:'The original changed. Select the current placements again.'});return;
      }
      const picture=saved.file?await read(saved.file):'';
      sequence.current++;setCurrent(saved.current);setMode(saved.mode);setTarget(saved.target);
      setSearch('');setId(saved.id);setFile(saved.file);setPreview(picture);setLoaded({...saved.fields});
      setResult({message:'Draft opened. Check credits and confirm rights again before submission.'});
    }catch{setResult({message:'Draft storage unavailable. Export a proposal to save a copy.'})}
    finally{setBusy(false)}
  }
  const original=rows.find(r=>r.key===current);
  const choices=rows.filter(r=>r.id&&r.status==='approved'&&r.key!==current);
  const next=choices.find(r=>r.id===id);
  const available=choices.filter(r=>r.id===id||[r.title,r.id,r.creator,...r.tags,...r.sets.flat()].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  React.useEffect(()=>{
    if(!loaded)return;
    for(const input of formRef.current.elements){
      if(input.type==='checkbox'&&input.name==='confirmed')input.checked=false;
      else if(input.name&&input.name in loaded)input.value=loaded[input.name];
      if(input.type==='file')input.value='';
    }
  },[loaded]);
  const upload=mode==='upload';
  const after=upload?preview:url(next);
  async function load(e){
    const chosen=e.target.files[0],request=++sequence.current;
    setFile(null);setPreview('');setResult(null);
    if(!chosen)return;
    try{
      if(!['image/webp','image/png','image/jpeg'].includes(chosen.type)||chosen.size>3500000)throw Error('Choose a JPEG, WebP or PNG up to 3.5 MB.');
      const data=await read(chosen);
      const img=new Image();img.src=data;await img.decode();
      if(img.width<640||img.height<360||img.width*img.height>24000000)throw Error('Choose an image at least 640 × 360, up to 24 megapixels.');
      if(request===sequence.current){setFile(chosen);setPreview(data)}
    }catch(err){if(request===sequence.current)setResult({message:err.message})}
  }
  async function submit(e){
    e.preventDefault();
    const stage=e.nativeEvent.submitter?.value==='stage';
    const fields=new FormData(e.currentTarget);
    const plan={version:1,fingerprints:original?.variants.map(v=>v[2])||[],original:current,targets:target,id:upload?'':id,
      credit:upload?{...Object.fromEntries(fields),confirmed:fields.has('confirmed')}:null};
    if(stage&&!window.confirm('Create a review draft in GitHub? Uploaded artwork and credits will be included in the repository. The public site stays unchanged until merge.'))return;
    setBusy(true);
    try{
      if(stage){
        const payload=new FormData();payload.set('plan',JSON.stringify(plan));
        if(upload)payload.set('file',file);
        const response=await submitImage(payload);setResult(response);if(response.number)setNumber(response.number);
      }else{
        const blob=new Blob([JSON.stringify({...plan,image:upload?preview:null})],{type:'application/json'});
        const link=document.createElement('a');link.href=URL.createObjectURL(blob);
        link.download='image-proposal.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
        setResult({message:'Proposal exported. No changes have been published.'});
      }
    }catch{setResult({message:'Request interrupted. Check open drafts before retrying.'})}
    finally{setBusy(false)}
  }
  return <><div className="drafttools">
    <button disabled={busy} type="button" onClick={()=>draft('save')}>Save draft</button>
    <button disabled={busy} type="button" onClick={()=>draft('open')}>Open draft</button>
    <button disabled={busy} type="button" onClick={()=>{if(window.confirm('Remove the saved draft from this device?'))draft('clear')}}>Clear saved draft</button>
    <small>One private draft per browser, including any selected file.</small>
    {result?.message&&<p role="status">{result.message}</p>}
  </div><form ref={formRef} className="imagepublish" onSubmit={submit} onChange={()=>setResult(null)}>
    <fieldset disabled={busy}>
      <legend>1. Choose where the image belongs</legend>
      <label>Current artwork<select value={current} onChange={e=>{setCurrent(e.target.value);setId('');setTarget([]);if(!e.target.value)setMode('upload')}}>
        <option value="">Library only · no existing card changes</option>
        {rows.filter(r=>placements(r).length).sort((a,b)=>a.title.localeCompare(b.title)).map(r=><option value={r.key} key={r.key}>{label(r)} · {placements(r).length}</option>)}
      </select></label>
      {original&&<><p>Select individual placements. A card ID includes all pages rendering that card, including homepage variants. Question sets and game artwork stay unchanged.</p>
      {placements(original).map(k=><label className="pick" key={k}><input type="checkbox" checked={target.includes(k)} onChange={e=>setTarget(e.target.checked?[...target,k]:target.filter(x=>x!==k))}/>{k}</label>)}</>}
    </fieldset>
    <fieldset disabled={busy}><legend>2. Select artwork</legend>
      <div className="pubtabs"><button type="button" aria-pressed={upload} onClick={()=>{setMode('upload');setResult(null)}}>Upload new</button>
      <button type="button" disabled={!current} aria-pressed={!upload} onClick={()=>{setMode('library');setResult(null);setPreview('');setFile(null);sequence.current++}}>Use approved image</button></div>
      {upload?<><label>JPEG, PNG or WebP · up to 3.5 MB<input type="file" accept="image/png,image/jpeg,image/webp" onChange={load}/></label>{file&&<small>Selected file · {file.name}</small>}
        <div className="pubpair">{[['title','Image title'],['creator','Creator'],['url','Source page'],['licenseUrl','Rights statement'],['attribution','Credit line']].map(([k,l])=>
          <label key={k}>{l}<input name={k} required maxLength={250} type={['url','licenseUrl'].includes(k)?'url':'text'} placeholder={['url','licenseUrl'].includes(k)?'https://':''} pattern={['url','licenseUrl'].includes(k)?'https://.+':undefined}/></label>)}
        <label>License<select required name="license" defaultValue=""><option value="">Choose license</option><option>CC0</option><option>Public domain</option></select></label></div>
        <label className="pick"><input type="checkbox" required name="confirmed"/>I verified this image’s rights and public credits.</label></>:
        <><label>Find approved artwork<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setId('')}} placeholder="Search titles, creators and set names"/></label><label>Replacement<select required value={id} onChange={e=>setId(e.target.value)}><option value="">Choose artwork</option>{available.map(r=><option key={r.id} value={r.id}>{r.title} · {r.id}</option>)}</select></label></>}
    </fieldset>
    <fieldset disabled={busy}><legend>3. Review and publish</legend>
      <div className="pubpair">{[['Current image',url(original)],['Proposed image',after]].map(([title,src])=><div key={title}><b>{title}</b>{src?<img src={src} alt={title}/>:<div className="placeholder">{title==='Current image'?'No placement selected':'Choose a replacement'}</div>}</div>)}</div>
      <p>{target.length} placements selected · {upload?'Centered 640 × 360 crop':'Approved library artwork'}. Confirm the final layout in the website preview.</p>
      {!enabled&&<p>Review mode · export a proposal. GitHub publishing is disabled here.</p>}
      <button disabled={busy||!after||!!current&&!target.length||target.length>30} value="export">Export proposal</button>
      <button disabled={!enabled||!after||!!current&&!target.length||target.length>30||!!result?.url} value="stage">{busy?'Preparing…':'Preview changes'}</button>
      {enabled&&<p>Publishing requires a verified website preview. <a href="https://github.com/box2board/Teach-arcade-structure/pulls?q=is%3Apr+%22Image+review%22+in%3Atitle" target="_blank" rel="noreferrer">Review publishing history ↗</a></p>}
      <p role="status">{result?.message} {result?.url&&<a href={result.url} target="_blank" rel="noreferrer">Review in GitHub ↗</a>}</p>
    </fieldset>
  </form>{enabled&&<ReleaseControls number={number} allowPublish={allowPublish}/>}</>;
}
