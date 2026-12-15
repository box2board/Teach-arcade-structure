import index from './index.js';

const keys=Object.keys(index.assets);
const lookup=(table,key)=>Object.hasOwn(table,key)?keys[table[key]]:undefined;
const normalize=value=>String(value??'').trim().toLowerCase();
const fallback=lookup(index.subjects,'other');
const aliases=new Map([['ela','english language arts'],['english','english language arts'],['history','social studies'],['mathematics','math']]);

export function resolveCover(set={}){
  // Only allow registered assets, never URLs or filenames supplied by a teacher.
  const explicit=set.coverId;
  if(typeof explicit==='string'&&Object.hasOwn(index.assets,explicit))return explicit;
  const subject=normalize(set.subject);
  return lookup(index.sets,set.id) || lookup(index.sets,set.sourceSetId) ||
    lookup(index.topics,normalize(set.title).replace(/ \(my copy\)$/,'')) ||
    lookup(index.topics,normalize(set.topic)) || lookup(index.topics,normalize(set.category)) ||
    lookup(index.subjects,aliases.get(subject)||subject) || fallback;
}

function path(id){
  return index.assets[id]?'/multiplayer/covers/'+id+'.webp':'/assets/images/topics/'+id+'-flat-384.webp';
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
  const id=resolveCover(set);
  const defer=canObserve&&!priority;
  const image='<img alt="" width="640" height="360" class="set-cover '+(index.assets[id]?'photo':'tile')+
    '" decoding="async" '+(priority?'loading="eager" fetchpriority="high"':'loading="lazy"')+
    (defer?' data-src="':' src="')+path(id)+'">';
  return defer?'<ta-set-art>'+image+'</ta-set-art>':image;
}

if(typeof document!=='undefined')document.addEventListener('error',event=>{
  const image=event.target;
  if(!image.classList?.contains('set-cover'))return;
  image.classList.replace('photo','tile');
  if(image.getAttribute('src')===path(fallback)){
    image.removeAttribute('src');
    image.style.opacity='0';
  }else image.src=path(fallback);
},true);
