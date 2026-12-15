import {CROPS, cropFor} from './greenhouse.js';

const STARTER = 'westwood-pennant';
const ITEMS = [
  {id:STARTER,name:'Westwood pennant',color:'#eebe55'},
  ...CROPS.map(crop=>({id:crop.id,name:crop.name+' clipping',color:crop.color}))
];

export const SHELVES = ['Top shelf','Bottom shelf'];

export function displayItem(id) {
  return ITEMS.find(item=>item.id===id);
}

export function initLockerDisplay(saved) {
  const savedItems = Array.isArray(saved?.owned) ? saved.owned : [];
  const owned = ITEMS.filter(item=>item.id===STARTER||savedItems.includes(item.id)).map(item=>item.id);
  const savedShelves = Array.isArray(saved?.shelves) ? saved.shelves : [];
  const shelves = SHELVES.map((_,index)=>owned.includes(savedShelves[index]) ? savedShelves[index] : null);
  if(shelves[0]&&shelves[0]===shelves[1])shelves[1]=null;
  return {owned,shelves};
}

export function takeClipping(state) {
  const crop=cropFor(state.planter);
  if(!crop||!state.planter.grown||state.lockerDisplay.owned.includes(crop.id))return state;
  const lockerDisplay={...state.lockerDisplay,owned:[...state.lockerDisplay.owned,crop.id]};
  return {...state,lockerDisplay};
}

export function placeOnShelf(state,index,id) {
  const {lockerDisplay}=state;
  if(!Number.isInteger(index)||index<0||index>=SHELVES.length)return state;
  if(id!==null&&!lockerDisplay.owned.includes(id))return state;
  const shelves=[...lockerDisplay.shelves];
  if(shelves[index]===id)return state;
  const previous=id===null?-1:shelves.indexOf(id);
  if(previous!==-1)shelves[previous]=shelves[index];
  shelves[index]=id;
  return {...state,lockerDisplay:{...lockerDisplay,shelves}};
}

export function renderLockerDisplay(body,state,place) {
  const heading=document.createElement('h3');
  heading.textContent='Display shelves';
  const interior=document.createElement('div');
  interior.className='locker-display';
  const controls=document.createElement('div');
  controls.className='locker-shelf-controls';
  for(const [index,shelf] of SHELVES.entries()){
    const item=displayItem(state.lockerDisplay.shelves[index]);
    const display=document.createElement('div');
    display.className='locker-shelf';
    if(item){
      const decoration=document.createElement('span');
      decoration.className='locker-decoration';
      decoration.dataset.item=item.id;
      decoration.style.setProperty('--decoration-color',item.color);
      decoration.setAttribute('aria-hidden','true');
      display.append(decoration);
    }
    const caption=document.createElement('span');
    caption.className='locker-shelf-caption';
    caption.textContent=item?.name??'Empty';
    display.setAttribute('aria-label',shelf+' · '+caption.textContent);
    display.append(caption);
    interior.append(display);
    const label=document.createElement('label');
    label.textContent=shelf;
    const select=document.createElement('select');
    select.dataset.shelf=String(index);
    select.add(new Option('Empty',''));
    for(const id of state.lockerDisplay.owned)select.add(new Option(displayItem(id).name,id));
    select.value=item?.id??'';
    select.onchange=()=>place(index,select.value||null);
    label.append(select);
    controls.append(label);
  }
  body.append(heading,interior,controls);
}
