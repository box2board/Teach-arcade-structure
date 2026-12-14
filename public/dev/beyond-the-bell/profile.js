import {studentLook} from './looks.js';
// Character ownership and progression. Pure functions, no DOM or network.
export const SKINS=['#dfa77e','#edc5a6','#bd865f','#925f43','#674538'];
export const HAIR=['#48343b','#2b292c','#8f5736','#c5a05e','#68513c'];
export const CATALOG=[
{id:'club-athletics',name:'Athletics club jacket',kind:'shirt',color:'#a74a43',price:0,level:1},
{id:'club-academic',name:'Academic club jacket',kind:'shirt',color:'#397aa4',price:0,level:1},
{id:'club-theater',name:'Theater club jacket',kind:'shirt',color:'#8f619d',price:0,level:1},
{id:'club-detective',name:'Detective club jacket',kind:'shirt',color:'#565b69',price:0,level:1},
{id:'club-art',name:'Art club jacket',kind:'shirt',color:'#d08e56',price:0,level:1},
{id:'club-garden',name:'Garden club jacket',kind:'shirt',color:'#5c8b55',price:0,level:1},
{id:'blue',name:'Classic blue',kind:'shirt',color:'#367ca5',price:0,level:1},
{id:'green',name:'Forest hoodie',kind:'shirt',color:'#507b59',price:15,level:1},
{id:'red',name:'Varsity red',kind:'shirt',color:'#b24e49',price:25,level:1},
{id:'gold',name:'Wildcat gold',kind:'shirt',color:'#d4a54c',price:35,level:2},
{id:'tan',name:'Canvas backpack',kind:'bag',color:'#e2bc78',price:0,level:1},
{id:'purple',name:'Plum backpack',kind:'bag',color:'#9b77b6',price:20,level:1},
{id:'teal',name:'Teal backpack',kind:'bag',color:'#479c98',price:30,level:2},
{id:'plain',name:'Classic locker',kind:'locker',color:'#729eaa',price:0,level:1},
{id:'stars',name:'Star locker',kind:'locker',color:'#c8a255',price:15,level:1},
{id:'violet',name:'Violet locker',kind:'locker',color:'#9577ad',price:25,level:2}
];
export const STATIONS=[{id:'personal-locker',name:'Locker 108',x:696,y:482,station:'locker'},{id:'school-store',name:'School store',x:1038,y:846,station:'shop'}];
export const FRIENDS=['jordan','maya','sam','avery','nora','eli','riley'];
export const itemById=id=>CATALOG.find(i=>i.id===id);
export const levelFor=xp=>1+Math.floor(Math.sqrt(Math.max(0,xp)/50));
export const nextLevelXP=xp=>50*levelFor(xp)**2;
export function initProfile(s){const p=s.profile||{},owned=[...new Set(['blue','tan','plain',...(Array.isArray(p.owned)?p.owned.filter(id=>itemById(id)):[])])];const equip=(kind,fallback)=>owned.includes(p[kind])&&itemById(p[kind])?.kind===kind?p[kind]:fallback;const bonds={};for(const id of FRIENDS){const b=p.bonds?.[id];if(b&&Number.isInteger(b.points)&&Number.isInteger(b.day))bonds[id]={points:Math.min(5,Math.max(0,b.points)),day:Math.max(0,b.day)};}return {...s,profile:{...studentLook({outfit:p.shirt==="red"||p.shirt==="club-athletics"?"Varsity":"Hoodie",...p}),style:[0,1,2,3,4].includes(p.style)?p.style:0,name:typeof p.name==='string'?p.name.slice(0,24):'New student',skin:SKINS.includes(p.skin)?p.skin:SKINS[0],hair:HAIR.includes(p.hair)?p.hair:HAIR[0],shirt:equip('shirt','blue'),bag:equip('bag','tan'),locker:equip('locker','plain'),owned,bonds,created:p.created===true}};}
export function editProfile(s,changes){const p={...s.profile};if(typeof changes.name==='string')p.name=changes.name.trim().slice(0,24)||'New student';if(SKINS.includes(changes.skin))p.skin=changes.skin;if(HAIR.includes(changes.hair))p.hair=changes.hair;if([0,1,2,3,4].includes(changes.style))p.style=changes.style;Object.assign(p,studentLook({...p,...changes}));p.created=true;return {...s,profile:p};}
export function buy(s,id){const i=itemById(id),p=s.profile;if(!i)return {state:s,message:'Unknown item.'};if(p.owned.includes(id))return {state:s,message:'Already owned.'};if(levelFor(s.xp)<i.level)return {state:s,message:'Requires level '+i.level+'.'};if(s.credits<i.price)return {state:s,message:'Not enough credits.'};return {state:{...s,credits:s.credits-i.price,profile:{...p,owned:[...p.owned,id]}},message:'Purchased '+i.name+'! Equip it at your locker.'};}
export function equip(s,id){const i=itemById(id);if(!i||!s.profile.owned.includes(id))return s;return {...s,profile:{...s.profile,[i.kind]:id}};}
export function socialize(s,id){if(!FRIENDS.includes(id))return s;const prev=s.profile.bonds[id];if(prev?.day===s.day||prev?.points>=5)return s;return {...s,profile:{...s.profile,bonds:{...s.profile.bonds,[id]:{points:Math.min(5,(prev?.points||0)+1),day:s.day}}}};}
export function achievements(s){return [{name:'First Mystery',done:s.stage===4},{name:'Helping Hand',done:s.side===3},{name:'Curious Wildcat',done:(s.discovered||[]).length>=5},{name:'Campus Regular',done:levelFor(s.xp)>=2},{name:'Personal Style',done:s.profile.owned.length>3},{name:'Friendly Face',done:Object.values(s.profile.bonds).some(b=>b.points>=3)},{name:'Gym Rookie',done:(s.activities?.hoops?.best||0)>=10},{name:'Memory Master',done:(s.activities?.memory?.best||0)>=12},{name:'Honor Roll',done:(s.activities?.quiz?.best||0)>=5},{name:'Archive Explorer',done:s.chapter===4},{name:'Campus Adventurer',done:(s.zoneDiscoveries||[]).length>=8},{name:'Club Member',done:Object.keys(s.clubs||{}).length>0},{name:'Club President',done:Object.values(s.clubs||{}).some(r=>r.points>=14)},{name:'School Spirit',done:Object.values(s.events||{}).some(r=>r.entries>0)},{name:'Competition Champion',done:Object.entries(s.events||{}).some(([id,r])=>id!=='club-day'&&r.wins>0)}];}
export function attributes(s){return [{name:'Investigation',value:s.stage*5},{name:'Exploration',value:(s.discovered||[]).length*4},{name:'Community',value:(s.side===3?10:0)+Object.values(s.profile.bonds).reduce((n,b)=>n+b.points,0)},{name:'Athletics',value:s.activities?.hoops?.skill||0},{name:'Focus',value:s.activities?.memory?.skill||0},{name:'Academics',value:s.activities?.quiz?.skill||0}];}
export function appearance(s){const p=s.profile;return {...studentLook(p),style:p.style,skin:p.skin,hair:p.hair,shirt:itemById(p.shirt).color,bag:itemById(p.bag).color};}
