import {mascotLead,mascotObjects} from './mascot.js';

// Shared presentation and interaction utilities.
export function selectTarget(player,objects,active,wallRects=[],radius=70){
let best=null,bestDist=Infinity,bestExact=false,bestActive=false;
for(const o of objects){const dx=o.x-player.x,dy=o.y-player.y,d=Math.hypot(dx,dy);if(d>radius)continue;
let blocked=false;for(let t=.1;t<.99;t+=.1){const x=player.x+dx*t,y=player.y+dy*t;if(wallRects.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)){blocked=true;break;}}if(blocked)continue;
const exact=d<=20,priority=!!active(o);if(!best||(exact&&!bestExact)||(exact===bestExact&&(priority&&!bestActive||priority===bestActive&&d<bestDist))){best=o;bestDist=d;bestExact=exact;bestActive=priority;}}
return best;
}
export function routeGuide(s,actors,rooms,portals){
const portalTo=z=>portals.find(p=>p.to===z),npc=id=>actors.find(a=>a.id===id);let target=null,label='';
if(s.stage<4){
  const lead=mascotLead(s);
  if(s.zone===lead.zone){
    const objects=mascotObjects(s,s.zone);
    target=lead.ids.map(id=>npc(id)||objects.find(o=>o.id===id)).filter(Boolean)
      .sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0];
  }else{
    const nextZone=s.zone==='archive'?'upper':s.zone==='outside'||s.zone==='upper'?'ground':'upper';
    target=portalTo(nextZone);
  }
  label=target?.name||'';
}
else if(s.chapter<4){label=['','Archive door upstairs','Founders journal','Principal Rivera'][s.chapter];if(s.chapter===1)target=s.zone==='upper'?{x:1340,y:865}:portalTo(s.zone==='archive'?'upper':s.zone==='outside'?'ground':'upper');if(s.chapter===2)target=s.zone==='archive'?{x:800,y:350}:portalTo(s.zone==='upper'?'archive':s.zone==='ground'?'upper':'ground');if(s.chapter===3)target=s.zone==='ground'?npc('principal'):portalTo(s.zone==='archive'?'upper':'ground');}
if(!target)return null;const roomAt=p=>rooms.find(r=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h),r=roomAt(target),from=roomAt(s);
const marker=from&&from!==r?{x:from.door,y:from.side==='top'?from.y-35:from.y+from.h+35}:r&&from!==r?{x:r.door,y:r.side==='top'?r.y+35:r.y+r.h-35}:target;
return {target,marker,label};}
let lightLayer,lightKey;
export function drawAtmosphere(c,w,h,zone,minute){
  const tint=zone==='archive'?'#503d3033':minute>=900?'#d58b4730':zone==='outside'?'#ffe6a010':'#d9e5d108';
  if(!lightLayer||lightKey!==tint||lightLayer.width!==w||lightLayer.height!==h){
    lightLayer=document.createElement('canvas');lightLayer.width=w;lightLayer.height=h;
    const ctx=lightLayer.getContext('2d');
    ctx.fillStyle=tint;ctx.fillRect(0,0,w,h);
    const edge=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.25,w*.5,h*.48,w*.65);
    edge.addColorStop(0,'#00000000');edge.addColorStop(1,'#13272d50');
    ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);lightKey=tint;
  }
  c.drawImage(lightLayer,0,0);
}
export function setupJournal(){const tabs=[...document.querySelectorAll('[data-tab]')],panes=[...document.querySelectorAll('[data-pane]')];function show(id){for(const t of tabs){const yes=t.dataset.tab===id;t.setAttribute('aria-selected',String(yes));t.tabIndex=yes?0:-1;}for(const p of panes)p.hidden=p.dataset.pane!==id;}for(const t of tabs){t.addEventListener('click',()=>show(t.dataset.tab));t.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();const i=tabs.indexOf(t),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;show(tabs[next].dataset.tab);tabs[next].focus();});}show('quests');}
