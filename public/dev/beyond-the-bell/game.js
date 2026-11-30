import {WORLD,rooms,people,items,QUEST,initialState,advance,dialogueFor} from './campus.js';
const $=id=>document.getElementById(id), canvas=$('world'),c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,KEY='ta.beyond-bell.v1';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.v===1&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=4&&Array.isArray(s.inventory)&&['xp','credits','rep'].every(k=>Number.isFinite(s[k])))return {...s,x:clamp(s.x,20,WORLD.w-20),y:clamp(s.y,20,WORLD.h-20)};}catch{}return initialState();}
let state=load(),dialog=false,last=0,saveAt=0,cam={x:0,y:0},facing=1,walk=0;
const held=new Set(),touch=new Map(),walls=[], furniture=[];
const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
const line=(x1,y1,x2,y2,color,width=2)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
const text=(t,x,y,size=14,color='#223a40',align='left')=>{c.font='700 '+size+'px system-ui';c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y);};
const addWall=(x,y,w,h)=>{if(w>0&&h>0)walls.push({x,y,w,h});};
for(const r of rooms){const {x,y,w,h,door,side}=r;const t=14;addWall(x,y,t,h);addWall(x+w-t,y,t,h);for(const [s,yy] of [['top',y],['bottom',y+h-t]]){if(s===side){addWall(x,yy,door-48-x,t);addWall(door+48,yy,x+w-door-48,t);}else addWall(x,yy,w,t);}}
const put=(type,x,y,w,h)=>furniture.push({type,x,y,w,h});
for(let a=0;a<3;a++)for(let b=0;b<2;b++)put('desk',115+a*105,132+b*65,70,40);
for(let a=0;a<4;a++)put('books',550+a*120,106,80,105);
put('desk',745,270,90,30);
put('desk',1180,140,140,55);put('plant',1480,85,35,35);put('cabinet',1405,145,88,42);
for(let a=0;a<2;a++)put('table',705+a*185,670,145,52);
put('counter',720,879,340,35);
put('plant',1190,655,55,55);put('plant',1450,655,55,55);put('bench',1180,873,115,34);put('bench',1400,873,115,34);
const collides=(x,y)=>x<18||y<18||x>WORLD.w-18||y>WORLD.h-18||[...walls,...furniture].some(r=>x+11>r.x&&x-11<r.x+r.w&&y+9>r.y&&y-9<r.y+r.h);
if(collides(state.x,state.y)){state.x=WORLD.spawn.x;state.y=WORLD.spawn.y;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}}
function hud(){ $('xp').textContent=state.xp;$('credits').textContent=state.credits;$('rep').textContent=state.rep;$('objective').textContent=QUEST.steps[state.stage];$('inventory').textContent=state.inventory.join(' · ')||'Empty';$('steps').replaceChildren(...QUEST.steps.slice(0,4).map((s,i)=>{const el=document.createElement('div');el.className=i<state.stage?'done':i===state.stage?'current':'';el.textContent=(i<state.stage?'✓ ':i===state.stage?'▶ ':'○ ')+s;return el;}));}
function nearby(){return [...people,...items.filter(i=>state.stage<3)].map(o=>({o,d:dist(state,o)})).filter(v=>v.d<=70).sort((a,b)=>a.d-b.d)[0]?.o;}
function interact(){if(dialog){close();return;}const o=nearby();if(!o)return;const line=dialogueFor(state.stage,o.id);state=advance(state,o.id);hud();save();dialog=true;held.clear();touch.clear();$('speaker').textContent=o.name;$('speech').textContent=line;$('dialogue').hidden=false;}
function close(){dialog=false;$('dialogue').hidden=true;}
const keys={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(keys[k]){e.preventDefault();if(!dialog)held.add(keys[k]);}if((k==='e'||k==='Enter'||k===' ')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();interact();}});
window.addEventListener('keyup',e=>{held.delete(keys[e.key.length===1?e.key.toLowerCase():e.key]);});
window.addEventListener('blur',()=>{held.clear();touch.clear();save();});document.addEventListener('visibilitychange',()=>{if(document.hidden){held.clear();touch.clear();save();}});
for(const b of document.querySelectorAll('[data-dir]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(!dialog)touch.set(e.pointerId,b.dataset.dir);});for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,e=>touch.delete(e.pointerId));}
$('interact').onclick=interact;$('continue').onclick=close;$('reset').onclick=()=>{if(confirm('Start a new game and erase your saved progress?')){state=initialState();held.clear();touch.clear();close();hud();save();}};
canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect(),p={x:(e.clientX-r.left)*W/r.width+cam.x,y:(e.clientY-r.top)*H/r.height+cam.y},o=nearby();if(o&&dist(o,p)<55)interact();});
function shadow(x,y,w=36){c.fillStyle='#152b3540';c.beginPath();c.ellipse(x,y,w/2,7,0,0,Math.PI*2);c.fill();}
function person(p,player=false){const x=Math.round(p.x),y=Math.round(p.y),shirt=player?'#397daf':p.shirt,skin=player?'#e0aa7d':p.skin,hair=player?'#403136':p.hair;shadow(x,y+8);const step=player?Math.round(Math.sin(walk)*3):0;rect(x-9,y-5+step,7,14,'#253746');rect(x+2,y-5-step,7,14,'#253746');rect(x-13,y-23,26,22,'#243b44');rect(x-11,y-22,22,20,shirt);rect(x-5,y-21,10,18,'#ffffff16');rect(x-15,y-20,4,15,skin);rect(x+11,y-20,4,15,skin);rect(x-10,y-40,20,19,'#25343e');rect(x-8,y-37,16,15,skin);rect(x-10,y-40,20,7,hair);rect(x-9,y-35,4,6,hair);rect(x+5,y-35,4,6,hair);rect(x-5,y-31,2,2,'#283039');rect(x+4,y-31,2,2,'#283039');if(player){rect(x+7*facing-4,y-21,8,14,'#e8be70');}else{text(p.name,x,y-49,12,'#172c35','center');if((p.id==='principal'&&(state.stage===0||state.stage===3))||(p.id==='jordan'&&state.stage===1)){rect(x-8,y-69,16,17,'#f9d06f');text('!',x,y-56,14,'#4b3927','center');}}}
function drawFurniture(f){const{x,y,w,h,type}=f;rect(x+4,y+5,w,h,'#25343a38');if(type==='plant'){rect(x+w*.25,y+h*.65,w*.5,h*.35,'#a87055');c.fillStyle='#387c5c';c.beginPath();c.arc(x+w/2,y+h*.36,w*.42,0,7);c.fill();c.fillStyle='#6da67a';c.beginPath();c.arc(x+w*.4,y+h*.25,w*.24,0,7);c.fill();return;}if(type==='books'){rect(x,y,w,h,'#75543f');rect(x+5,y+5,w-10,h-10,'#b38a62');for(let row=0;row<3;row++){let yy=y+8+row*30;for(let i=0;i<8;i++)rect(x+7+i*8,yy,6,22,['#657f93','#bd775c','#d7b46e','#6c927a'][i%4]);rect(x+4,yy+22,w-8,5,'#73543f');}return;}rect(x,y,w,h,type==='counter'?'#7e9c9c':'#745641');rect(x+3,y+3,w-6,h-9,type==='table'?'#e4d3af':'#b88c61');if(type==='desk'){rect(x+8,y+8,19,13,'#e7e1cc');rect(x+10,y+10,14,2,'#8c9da0');}if(type==='table'){for(let i=0;i<4;i++){rect(x+8+i*34,y-8,22,8,'#709098');rect(x+8+i*34,y+h,22,8,'#709098');}}}
function draw(){c.setTransform(1,0,0,1,0,0);rect(0,0,W,H,'#202f39');c.translate(-Math.round(cam.x),-Math.round(cam.y));rect(0,0,WORLD.w,WORLD.h,'#50646a');rect(25,410,1550,200,'#a7b6b2');for(let y=420;y<610;y+=34)for(let x=30;x<1570;x+=34)rect(x,y,33,33,((x+y)%68===0)?'#b4c2bd':'#acbcb6');
for(const r of rooms){rect(r.x,r.y,r.w,r.h,r.color);for(let y=r.y+18;y<r.y+r.h-14;y+=28)line(r.x+14,y,r.x+r.w-14,y,'#ffffff16',1);text(r.name,r.x+r.w/2,r.y+36,21,'#374a45','center');}
for(let x=75;x<1550;x+=32){if((x>210&&x<310)||(x>740&&x<840)||(x>1270&&x<1370))continue;rect(x,425,27,29,'#547c89');rect(x+2,427,23,25,'#7298a3');rect(x+19,436,3,7,'#e3c67d');}
for(const a of walls){rect(a.x,a.y,a.w,a.h,'#344952');rect(a.x,a.y,a.w,Math.min(4,a.h),'#63777a');}
for(const r of rooms){const y=r.side==='top'?r.y:r.y+r.h-14;rect(r.door-48,y,96,14,'#e0c38d');line(r.door-48,y,r.door-48,y+14,'#76614a',3);line(r.door+48,y,r.door+48,y+14,'#76614a',3);}
c.strokeStyle='#f4e5c5';c.lineWidth=3;c.strokeRect(86,655,515,250);line(343,655,343,905,'#f4e5c5',3);c.beginPath();c.arc(343,780,54,0,7);c.stroke();c.strokeRect(86,722,100,116);c.strokeRect(501,722,100,116);rect(89,765,10,30,'#a95b40');rect(589,765,10,30,'#a95b40');
for(const f of furniture)drawFurniture(f);rect(1160,730,370,90,'#a9b8a0');for(let x=1170;x<1520;x+=30)line(x,730,x,820,'#8caa92',1);
for(const i of items){if(state.stage>=3)continue;rect(i.x-9,i.y-7,18,14,'#574f3c');rect(i.x-8,i.y-9,16,14,i.color);line(i.x-5,i.y-4,i.x+5,i.y-4,'#988668',1);if(state.stage===2)text('!',i.x,i.y-17,17,'#946120','center');}
[...people,{...state,id:'player'}].sort((a,b)=>a.y-b.y).forEach(p=>person(p,p.id==='player'));
const o=nearby();if(o){c.strokeStyle='#ffe1a1';c.lineWidth=2;c.beginPath();c.ellipse(o.x,o.y+10,23,9,0,0,7);c.stroke();}
c.setTransform(1,0,0,1,0,0);const room=rooms.find(r=>state.x>r.x&&state.x<r.x+r.w&&state.y>r.y&&state.y<r.y+r.h);$('location').textContent=room?.name||'Main Hall';$('hint').textContent=o?'E / Interact: '+o.name:'Explore Westwood High';}
function loop(ts){const dt=Math.min((ts-last)/1000||0,.05);last=ts;const d=new Set([...held,...touch.values()]);let dx=Number(d.has('right'))-Number(d.has('left')),dy=Number(d.has('down'))-Number(d.has('up'));if(!dialog&&(dx||dy)){const n=Math.hypot(dx,dy),speed=220;dx=dx/n*speed*dt;dy=dy/n*speed*dt;if(dx)facing=Math.sign(dx);if(!collides(state.x+dx,state.y))state.x+=dx;if(!collides(state.x,state.y+dy))state.y+=dy;walk+=dt*16;}else walk=0;cam.x=clamp(state.x-W/2,0,WORLD.w-W);cam.y=clamp(state.y-H/2,0,WORLD.h-H);draw();if(ts-saveAt>5000){save();saveAt=ts;}requestAnimationFrame(loop);}
hud();requestAnimationFrame(loop);
