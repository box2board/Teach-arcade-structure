const $=id=>document.getElementById(id);
const dialog=document.querySelector('dialog');
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
function show(row){
  dialog.querySelector('img').src=row.path;
  $('heading').textContent=row.title;
  dialog.querySelector('p').textContent=row.creator+' · '+row.source;
  const detail=dialog.querySelector('.info div');
  detail.replaceChildren(node('p',row.rights+' · '+row.changes),node('p','Attribution: '+row.attribution));
  for(const [label,href] of [['Original source ↗',row.url],['Rights or source record ↗',row.licenseUrl]]){
    if(href===row.url&&label.startsWith('Rights'))continue;
    detail.append(Object.assign(node('a',label),{href,target:'_blank',rel:'noopener noreferrer'}));
  }
  dialog.showModal();
}
async function data(url){
  const r=await fetch(url);
  if(!r.ok)throw Error(url);
  return r.json();
}
let rows=[],matches=[],shown=0;
function more(){
  const batch=matches.slice(shown,shown+16);
  for(const row of batch){
    const card=node('button','');
    const image=Object.assign(new Image(640,360),{alt:'',loading:'lazy',decoding:'async'});
    image.onerror=()=>{image.onerror=null;image.removeAttribute('src');image.alt='Image unavailable. View credits.'};
    image.src=row.path;
    card.append(image,node('span',row.type+' · '+row.rights),node('strong',row.label));
    card.onclick=()=>show(row);
    $('grid').append(card);
  }
  shown+=batch.length;
  $('more').hidden=shown===matches.length;
  $('count').textContent=shown?'Showing '+shown+' of '+matches.length+' images':'No matches. Try another search or clear the filters.';
}
function update(){
  const q=$('query').value.trim().toLowerCase();
  matches=rows.filter(r=>(!$('type').value||r.type===$('type').value)&&(!$('rights').value||r.rights===$('rights').value)&&r.search.includes(q));
  shown=0;$('grid').replaceChildren();more();
}
try{
  const [{images,defaults},extra]=await Promise.all([data('/multiplayer/covers/registry.json'),data('./collection.json')]);
  rows=[...images,...extra.additions].map(x=>{
    const r={...defaults[x.license],...x};
    r.rights=['Diagram','Example'].includes(r.license)?'Teach Arcade':r.license;
    r.type=r.rights==='Teach Arcade'?'Diagrams and examples':r.id.startsWith('relief-')?'Maps':'Art and photography';
    r.label=extra.tags[r.id]?.[0]||r.title;
    r.search=[r.title,r.creator,r.source,...r.sets||[],...r.topics||[],...r.subjects||[],...extra.tags[r.id]||[]].join(' ').replace(/[-_:]+/g,' ').toLowerCase();
    return r;
  });
  $('more').onclick=more;
  for(const id of ['query','type','rights'])$(id).oninput=update;
  update();
}catch{$('count').textContent='The collection could not load. Refresh or open Question set credits.'}
