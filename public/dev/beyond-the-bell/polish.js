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
if(s.stage<4){label=['Principal Rivera','Jordan','Library checkout slip','Principal Rivera'][s.stage];target=s.zone==='ground'?(s.stage===2?{x:790,y:307}:npc(s.stage===1?'jordan':'principal')):portalTo(s.zone==='archive'?'upper':'ground');}
else if(s.chapter<4){label=['','Archive door upstairs','Founders journal','Principal Rivera'][s.chapter];if(s.chapter===1)target=s.zone==='upper'?{x:1340,y:865}:portalTo(s.zone==='archive'?'upper':s.zone==='outside'?'ground':'upper');if(s.chapter===2)target=s.zone==='archive'?{x:800,y:350}:portalTo(s.zone==='upper'?'archive':s.zone==='ground'?'upper':'ground');if(s.chapter===3)target=s.zone==='ground'?npc('principal'):portalTo(s.zone==='archive'?'upper':'ground');}
if(!target)return null;const roomAt=p=>rooms.find(r=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h),r=roomAt(target),from=roomAt(s);
const marker=from&&from!==r?{x:from.door,y:from.side==='top'?from.y-35:from.y+from.h+35}:r&&from!==r?{x:r.door,y:r.side==='top'?r.y+35:r.y+r.h-35}:target;
return {target,marker,label};}
let vignette;
export function drawAtmosphere(c,w,h,zone,minute){c.fillStyle=zone==='archive'?'#503d3033':minute>=900?'#d58b4730':zone==='outside'?'#ffe6a010':'#d9e5d108';c.fillRect(0,0,w,h);if(!vignette){vignette=c.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.25,w*.5,h*.48,w*.65);vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#13272d50');}c.fillStyle=vignette;c.fillRect(0,0,w,h);}
export function setupJournal(){const tabs=[...document.querySelectorAll('[data-tab]')],panes=[...document.querySelectorAll('[data-pane]')];function show(id){for(const t of tabs){const yes=t.dataset.tab===id;t.setAttribute('aria-selected',String(yes));t.tabIndex=yes?0:-1;}for(const p of panes)p.hidden=p.dataset.pane!==id;}for(const t of tabs){t.addEventListener('click',()=>show(t.dataset.tab));t.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();const i=tabs.indexOf(t),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;show(tabs[next].dataset.tab);tabs[next].focus();});}show('quests');}
