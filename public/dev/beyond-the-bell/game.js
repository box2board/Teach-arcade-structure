import {WORLD,rooms,people,items,QUEST,initialState,advance,dialogueFor} from './campus.js';
import {makeCampusArt,drawAvatar} from './art.js';
import {discoveries,discover} from './exploration.js';
import {PERIODS,schoolTime,periodAt,tickClock,createSchoolLife,initialDay,notebook,SIDE_STEPS,sideInteraction} from './school-life.js';
const $=id=>document.getElementById(id), canvas=$('world'),c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,KEY='ta.beyond-bell.v1';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.v===1&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=4&&Array.isArray(s.inventory)&&['xp','credits','rep'].every(k=>Number.isFinite(s[k])))return {...s,x:clamp(s.x,20,WORLD.w-20),y:clamp(s.y,20,WORLD.h-20)};}catch{}return initialState();}
let state=initialDay(load()),dialog=false,last=0,saveAt=0,cam={x:0,y:0},facing='down',walk=0,firstFrame=true,lastRoom='',lastHint='';
state.discovered=Array.isArray(state.discovered)?state.discovered.filter(id=>discoveries.some(d=>d.id===id)):[];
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
const obstacles=[...walls,...furniture];
const onCampus=(x,y)=>(x>=25&&x<=1575&&y>=410&&y<=610)||rooms.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);
const collides=(x,y)=>!onCampus(x,y)||obstacles.some(r=>x+11>r.x&&x-11<r.x+r.w&&y+9>r.y&&y-9<r.y+r.h);
if(collides(state.x,state.y)){state.x=WORLD.spawn.x;state.y=WORLD.spawn.y;}
const art=makeCampusArt(WORLD,rooms,walls,furniture);
let life=createSchoolLife(people,collides,WORLD.w,WORLD.h),lastPeriod=-1,lastClock='',bellUntil=0,bellAudio=null,soundEnabled=false;
function ring(){if(!soundEnabled||!bellAudio)return;try{const t=bellAudio.currentTime;for(let i=0;i<3;i++){const o=bellAudio.createOscillator(),v=bellAudio.createGain();o.type='sine';o.frequency.value=[660,880,660][i];v.gain.setValueAtTime(.05,t+i*.19);v.gain.exponentialRampToValueAtTime(.001,t+i*.19+.3);o.connect(v);v.connect(bellAudio.destination);o.start(t+i*.19);o.stop(t+i*.19+.31);}}catch{}}
$('sound').onclick=()=>{soundEnabled=!soundEnabled;if(soundEnabled){try{bellAudio??=new (window.AudioContext||window.webkitAudioContext)();bellAudio.resume().catch(()=>{});}catch{soundEnabled=false;}}$('sound').textContent=soundEnabled?'Bell sound: on':'Bell sound: off';$('sound').setAttribute('aria-pressed',String(soundEnabled));};
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}}
function hud(){ $('xp').textContent=state.xp;$('credits').textContent=state.credits;$('rep').textContent=state.rep;$('objective').textContent=QUEST.steps[state.stage];$('inventory').textContent=state.inventory.join(' · ')||'Empty';$('discoveries').textContent=(state.discovered||[]).length+' / '+discoveries.length+' discoveries';$('found').textContent=discoveries.filter(d=>state.discovered?.includes(d.id)).map(d=>d.name).join(' · ')||'Explore objects around the school.';$('sidequest').textContent=SIDE_STEPS[state.side];$('steps').replaceChildren(...QUEST.steps.slice(0,4).map((s,i)=>{const el=document.createElement('div');el.className=i<state.stage?'done':i===state.stage?'current':'';el.textContent=(i<state.stage?'✓ ':i===state.stage?'▶ ':'○ ')+s;return el;}));}
function nearby(){return [...life.actors,...items.filter(i=>state.stage<3),...discoveries,...(state.side===1?[notebook]:[])].map(o=>({o,d:dist(state,o)})).filter(v=>v.d<=70).sort((a,b)=>{const active=o=>((state.stage===0||state.stage===3)&&o.id==='principal')||(state.stage===1&&o.id==='jordan')||(state.stage===2&&o.id==='slip')||((state.side===0||state.side===2)&&o.id==='riley')||(state.side===1&&o.id==='notebook');return Number(active(b.o))-Number(active(a.o))||a.d-b.d;})[0]?.o;}
function interact(){if(dialog){close();return;}const o=nearby();if(!o)return;const side=sideInteraction(state,o.id);const line=side.message||o.description||dialogueFor(state.stage,o.id)||o.lines?.[0]||'See you around!';state=side.message?side.state:o.description?discover(state,o.id):advance(state,o.id);hud();save();dialog=true;held.clear();touch.clear();$('speaker').textContent=o.name;$('speech').textContent=line;$('dialogue').hidden=false;}
function close(){dialog=false;$('dialogue').hidden=true;}
const keys={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(keys[k]){e.preventDefault();if(!dialog)held.add(keys[k]);}if((k==='e'||k==='Enter'||k===' ')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();interact();}});
window.addEventListener('keyup',e=>{held.delete(keys[e.key.length===1?e.key.toLowerCase():e.key]);});
window.addEventListener('blur',()=>{held.clear();touch.clear();save();});document.addEventListener('visibilitychange',()=>{if(document.hidden){held.clear();touch.clear();save();}});
for(const b of document.querySelectorAll('[data-dir]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(!dialog)touch.set(e.pointerId,b.dataset.dir);});for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,e=>touch.delete(e.pointerId));}
$('interact').onclick=interact;$('continue').onclick=close;$('reset').onclick=()=>{if(confirm('Start a new game and erase your saved progress?')){state=initialDay(initialState());state.discovered=[];life=createSchoolLife(people,collides,WORLD.w,WORLD.h);lastPeriod=-1;lastClock='';bellUntil=0;firstFrame=true;held.clear();touch.clear();close();hud();save();}};
canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect(),p={x:(e.clientX-r.left)*W/r.width+cam.x,y:(e.clientY-r.top)*H/r.height+cam.y},o=nearby();if(o&&dist(o,p)<55)interact();});
function draw(){
c.setTransform(1,0,0,1,0,0);rect(0,0,W,H,'#283d43');c.translate(-Math.round(cam.x),-Math.round(cam.y));c.drawImage(art,0,0);
for(const i of items){if(state.stage>=3)continue;rect(i.x-9,i.y-7,18,14,'#574f3c');rect(i.x-8,i.y-9,16,14,i.color);line(i.x-5,i.y-4,i.x+5,i.y-4,'#988668',1);if(state.stage===2)text('!',i.x,i.y-17,17,'#946120','center');}
if(state.side===1){rect(notebook.x-10,notebook.y-8,20,15,'#875a76');rect(notebook.x-7,notebook.y-6,15,11,'#bd8da8');text('!',notebook.x,notebook.y-15,16,'#805c29','center');}
for(const p of [...life.actors,{...state,id:'player'}].sort((a,b)=>a.y-b.y)){
const player=p.id==='player';if(p.x<cam.x-80||p.x>cam.x+W+80||p.y<cam.y-80||p.y>cam.y+H+80)continue;
const quest=p.id==='principal'&&(state.stage===0||state.stage===3)||p.id==='jordan'&&state.stage===1||p.id==='riley'&&(state.side===0||state.side===2);
drawAvatar(c,p,{player,dir:player?facing:p.dir,walk:player?walk:p.walk,quest});
if(!player&&dist(state,p)<155){c.font='bold 12px system-ui';const width=c.measureText(p.name).width+12;rect(p.x-width/2,p.y-48,width,16,'#243a40dd');text(p.name,p.x,p.y-36,12,'#fff4d8','center');}}
const o=nearby();if(o){c.strokeStyle='#ffdd8f';c.lineWidth=2;c.beginPath();c.ellipse(o.x,o.y+8,19,7,0,Math.PI*2);c.stroke();}
c.setTransform(1,0,0,1,0,0);
const room=rooms.find(r=>state.x>r.x&&state.x<r.x+r.w&&state.y>r.y&&state.y<r.y+r.h), name=room?.name||'Main Hall', hint=o?'E / Interact: '+o.name:'Explore Westwood High';if(name!==lastRoom){$('location').textContent=name;lastRoom=name;}if(hint!==lastHint){$('hint').textContent=hint;lastHint=hint;}
const m=$('minimap'),mc=m.getContext('2d'),sx=m.width/WORLD.w,sy=m.height/WORLD.h;mc.fillStyle='#273e45';mc.fillRect(0,0,m.width,m.height);mc.fillStyle='#9caea8';mc.fillRect(25*sx,410*sy,1550*sx,200*sy);for(const r of rooms){mc.fillStyle=r.id===room?.id?'#e1bd77':'#75938b';mc.fillRect(r.x*sx,r.y*sy,r.w*sx,r.h*sy);}mc.strokeStyle='#f2dfab';mc.strokeRect(cam.x*sx,cam.y*sy,W*sx,H*sy);mc.fillStyle='#fff';mc.beginPath();mc.arc(state.x*sx,state.y*sy,3,0,Math.PI*2);mc.fill();
}
function loop(ts){const dt=Math.min((ts-last)/1000||0,.05);last=ts;if(!dialog&&!document.hidden){state=tickClock(state,dt);life.update(periodAt(state.minute),state.stage,dt);}const period=periodAt(state.minute),clock='Day '+state.day+' • '+schoolTime(state.minute);if(clock!==lastClock){$('clock').textContent=clock;lastClock=clock;}if(period!==lastPeriod){$('period').textContent=PERIODS[period].name;$('activity').textContent=PERIODS[period].activity;if(lastPeriod!==-1){bellUntil=ts+3500;ring();}$('bell').textContent='Bell • '+PERIODS[period].name;lastPeriod=period;}$('bell').hidden=ts>=bellUntil||dialog;const d=new Set([...held,...touch.values()]);let dx=Number(d.has('right'))-Number(d.has('left')),dy=Number(d.has('down'))-Number(d.has('up'));if(!dialog&&(dx||dy)){const n=Math.hypot(dx,dy),speed=220;dx=dx/n*speed*dt;dy=dy/n*speed*dt;facing=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');if(!collides(state.x+dx,state.y))state.x+=dx;if(!collides(state.x,state.y+dy))state.y+=dy;walk+=dt*16;}else walk=0;const tx=clamp(state.x-W/2,0,WORLD.w-W),ty=clamp(state.y-H/2,0,WORLD.h-H),k=firstFrame?1:1-Math.exp(-dt*13);cam.x+=(tx-cam.x)*k;cam.y+=(ty-cam.y)*k;firstFrame=false;draw();if(ts-saveAt>5000){save();saveAt=ts;}requestAnimationFrame(loop);}
hud();requestAnimationFrame(loop);
