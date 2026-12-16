import local from './index.js';

const base='/multiplayer/covers/';
const website='https://www.teacharcade.com'+base;
const normalize=value=>String(value??'').trim().toLowerCase();
const aliases=new Map([['ela','english language arts'],['english','english language arts'],['history','social studies'],['mathematics','math']]);
const fallback=local.assets[local.subjects.other];
const localHashes=new Map(local.assets.map((id,i)=>[id,local.hashes?.[i]]));
let current=local;

function resolve(set,index){
  const lookup=(table,key)=>Object.hasOwn(table,key)?index.assets[table[key]]:undefined;
  const explicit=set.coverId;
  if(typeof explicit==='string'&&index.assets.includes(explicit))return explicit;
  const subject=normalize(set.subject);
  return lookup(index.sets,set.id) || lookup(index.sets,set.sourceSetId) ||
    lookup(index.topics,normalize(set.title).replace(/ \(my copy\)$/,'')) ||
    lookup(index.topics,normalize(set.topic)) || lookup(index.topics,normalize(set.category)) ||
    lookup(index.subjects,aliases.get(subject)||subject) || index.assets[index.subjects.other];
}

export function resolveCover(set={}){
  return resolve(set,current);
}

function path(set){
  const id=resolveCover(set);
  if(current===local)return base+id+".webp";
  const hash=current.hashes[current.assets.indexOf(id)];
  return localHashes.get(id)===hash?base+id+'.webp':website+id+'.webp?v='+hash;
}

// Only data can cross origins. Reject partial releases, invalid offsets and
// arbitrary URLs. Studio can be ahead of the website during a rollout.
function usable(data){
  if(data?.version!==1 || !Array.isArray(data.assets) || !Array.isArray(data.hashes))return false;
  const n=data.assets.length;
  if(!n || n!==data.hashes.length || new Set(data.assets).size!==n)return false;
  if(!data.assets.every(id=>typeof id==='string'&&/^[a-z0-9-]{1,150}$/.test(id)))return false;
  if(!data.hashes.every(h=>typeof h==='string'&&/^[a-f0-9]{16}$/.test(h)))return false;
  for(const field of ['sets','topics','subjects']){
    const table=data[field];
    if(!table || typeof table!=='object' || Array.isArray(table))return false;
    if(!Object.values(table).every(i=>Number.isInteger(i)&&i>=0&&i<n))return false;
  }
  return Object.keys(local.subjects).every(k=>Object.hasOwn(data.subjects,k)) &&
    Object.keys(local.sets).every(k=>Object.hasOwn(data.sets,k));
}

// Called once per Studio page. Keep controls, focus and lazy loading intact.
export async function refreshClassroomCovers(findSet){
  if(location.hostname!=='play.teacharcade.com')return false;
  // No UI awaits this fetch. Allow a cold connection to finish behind local artwork.
  try{
    const response=await fetch(website+'library-v1.json',{
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(20000)
    });
    if(!response.ok)return false;
    const data=await response.json();
    if(!usable(data))return false;
    current=data;
  }catch{return false}
  for(const image of document.querySelectorAll('img.set-cover')){
    const set=findSet(image);
    if(!set)continue;
    const attr=image.hasAttribute('data-src')?'data-src':'src';
    const url=path(set);
    if(image.getAttribute(attr)!==url){
      image.style.opacity='';
      image.setAttribute(attr,url);
    }
  }
  return true;
}

// Limit speculative downloads on short screens. Native lazy loading alone can
// fetch the entire first page, including rows far below the fold.
const canObserve=typeof IntersectionObserver!=='undefined' && typeof customElements!=='undefined';
if(canObserve&&!customElements.get('ta-set-art')){
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!target.isConnected)continue;
      const img=target.querySelector('img[data-src]');
      if(!img)continue;
      img.src=img.dataset.src;
      img.removeAttribute('data-src');
      observer.unobserve(target);
    }
  },{rootMargin:'220px 0px'});
  customElements.define('ta-set-art',class extends HTMLElement{
    connectedCallback(){observer.observe(this)}
    disconnectedCallback(){observer.unobserve(this)}
  });
}

export function coverHTML(set,priority=false){
  const backup=base+resolve(set,local)+'.webp';
  const defer=canObserve&&!priority;
  const image='<img data-backup="'+backup+'" alt="" width="640" height="360" class="set-cover" decoding="async" '+(priority?'loading="eager" fetchpriority="high"':'loading="lazy"')+
    (defer?' data-src="':' src="')+path(set)+'">';
  return defer?'<ta-set-art>'+image+'</ta-set-art>':image;
}

if(typeof document!=='undefined')document.addEventListener('error',event=>{
  const image=event.target;
  if(!image.classList?.contains('set-cover'))return;
  const src=image.getAttribute('src');
  const last=base+fallback+'.webp';
  if(src?.startsWith(website))image.src=image.dataset.backup;
  else if(src!==last)image.src=last;
  else{
    image.removeAttribute('src');
    image.style.opacity='0';
  }
},true);
