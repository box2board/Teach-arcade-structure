import {look,proportions} from './looks.js';
import {hasArt,dress,stride} from './student-art.js';
import {head,styles} from './character.js';
// Original pixel-art assets for Westwood. Direct actor rendering; cached dialogue portraits.
// No external images, fonts or network dependencies.
const portraitCache=new Map(),poses=new Map();
const hash=s=>[...String(s)].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,7);
function shade(hex,f){const n=parseInt(hex.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0')).join('');}
function surface(w,h){const a=document.createElement('canvas');a.width=w;a.height=h;const c=a.getContext('2d');c.imageSmoothingEnabled=false;return {a,c};}
function painter(c){return {r:(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);},p:(pts,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.closePath();c.fill();},e:(x,y,rx,ry,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}};}
function palette(p){return {...look(p),skin:p.skin||'#dfa77e',hair:p.hair||'#48343b',shirt:p.shirt||'#367ca5',bag:p.bag||'#e2bc78',style:p.style??({jordan:4,nora:2,maya:3,principal:5,lee:5,avery:1,riley:3,eli:0,sam:1,chen:2,patel:5,coach:4,quinn:0,morgan:1,gardener:3,"ms-ortiz":2}[p.id]??hash(p.id)%styles.length)};}
export function poseFrame(walk){return walk===0?0:1+Math.floor(walk/Math.PI*2)%4;}
// Draw the original sprite pixels directly into the destination context.
// This avoids an intermediate canvas upload and makes actors independent of the map cache.
function paintStudentPixels(c,p,dir,frame,player){const q=palette(p),{r,p:poly}=painter(c),outline='#29343c',skin=q.skin,skinShadow=shade(skin,.78),hair=q.hair,shirt=q.shirt,shirtDark=shade(shirt,.68),shirtLight=shade(shirt,1.26);
const step=[0,1,0,-1,0][frame],bob=frame===1||frame===3?1:0,side=dir==='left'||dir==='right',back=dir==='up',flip=dir==='left';
if(flip){c.translate(24,0);c.scale(-1,1);}
const X=side?1:0,Y=-bob;
// feet and legs: silhouette, fabric seams and soles; independent opposing stride.
r(7+X,22,5,7+step,outline);r(13+X,22,5,7-step,outline);r(8+X,22,3,5+step,'#46535e');r(14+X,22,3,5-step,'#3b4856');r(7+X,28+step,5,2,'#26343d');r(13+X,28-step,5,2,'#26343d');r(8+X,29+step,3,1,'#9da49b');r(14+X,29-step,3,1,'#9da49b');
poly([[7+X,13+Y],[17+X,13+Y],[20+X,17+Y],[18+X,24+Y],[6+X,24+Y],[4+X,17+Y]],outline);
r(7+X,15+Y,10,8,shirt);r(7+X,15+Y,2,7,shirtLight);r(15+X,16+Y,2,7,shirtDark);r(9+X,22+Y,6,1,shirtDark);
r(4+X,17+Y+step,3,5,shirtDark);r(4+X,21+Y+step,3,2,skinShadow);r(17+X,17+Y-step,3,5,shirt);r(17+X,21+Y-step,3,2,skin);
if(player){if(back){poly([[8+X,14+Y],[16+X,14+Y],[18+X,17+Y],[17+X,23+Y],[7+X,23+Y],[6+X,17+Y]],outline);r(8+X,15+Y,8,7,q.bag);r(9+X,19+Y,6,3,shade(q.bag,.8));r(10+X,19+Y,4,1,'#e7d8b1');}else {r(8+X,15+Y,1,7,q.bag);if(!side)r(15+X,15+Y,1,7,q.bag);}}else if(!back){r(10+X,15+Y,4,2,'#e2d9be');r(11+X,17+Y,2,2,shirtDark);}
r(10+X,12+Y,4,3,skinShadow);
// Varsity trim, sleeve cuffs, shoes and hair.
r(7+X,22+Y,10,1,shirtLight);
r(4+X,20+Y+step,3,1,'#ffe8af');r(17+X,20+Y-step,3,1,'#ffe8af');
r(7+X,29+step,5,1,'#fff3d3');r(13+X,29-step,5,1,'#fff3d3');
if(player&&!side&&!back){r(11,17+Y,2,5,'#fbf0cc');r(13,18+Y,2,2,'#ffbc47');}
c.translate(X,Y);head(c,q,dir,shade);
}
function playerHalo(c,x,y){c.fillStyle='#17323ed0';c.beginPath();c.ellipse(x,y+5,20,8,0,0,Math.PI*2);c.fill();c.strokeStyle='#fff5cb';c.lineWidth=2.5;c.stroke();c.strokeStyle='#e3b557';c.lineWidth=1.5;c.beginPath();c.ellipse(x,y+5,16,5,0,0,Math.PI*2);c.stroke();}
export function drawStudent(c,p,{player=false,dir='down',walk=0,quest=false}={}){const x=Math.round(p.x),y=Math.round(p.y);if(!Number.isFinite(x)||!Number.isFinite(y))return;const modern=hasArt(),frame=modern?stride(walk):poseFrame(Number.isFinite(walk)?Math.max(0,walk):0);c.save();try{c.globalAlpha=1;c.globalCompositeOperation='source-over';if(player)playerHalo(c,x,y);else{c.fillStyle='#182c3055';c.beginPath();c.ellipse(x,y+4,16,6,0,0,Math.PI*2);c.fill();}
// Cache only the costume. The halo, labels and quest markers stay live.
const q=palette(p);const pose=[modern,q.build,q.outfit,q.expression,p.id,p.style,p.hair,p.skin,p.shirt,p.bag,dir,frame,player].join('/');
let sprite=poses.get(pose);
if(!sprite){
  const {a,c:ctx}=modern?surface(96,144):surface(24,33);
  if(modern)dress(ctx,p.id,q,dir,frame,shade);
  else {
  ctx.translate(0,1);
  paintStudentPixels(ctx,p,dir||'down',frame,player);}
  if(poses.size>=384)poses.delete(poses.keys().next().value);
  poses.set(pose,a);sprite=a;
}
if(modern){c.imageSmoothingEnabled=true;const h=proportions[q.build][1]; c.drawImage(sprite,x-25,y-h+4,50,h);}
else{c.imageSmoothingEnabled=false;c.drawImage(sprite,x-24,y-60,48,66);}
if(modern)c.translate(0,-12);
if(quest&&!player){const {p:poly,r}=painter(c);poly([[x,y-79],[x+9,y-70],[x,y-61],[x-9,y-70]],'#624c33');poly([[x,y-77],[x+7,y-70],[x,y-63],[x-7,y-70]],'#f6d58a');r(x-1,y-74,2,5,'#725634');r(x-1,y-67,2,2,'#725634');}
}finally{c.restore();}}
export function drawPlayerLabel(c,p){const x=Math.round(p.x),y=Math.round(p.y);c.save();try{c.globalAlpha=1;c.globalCompositeOperation='source-over';if(hasArt())c.translate(0,-12);c.fillStyle='#152f3a';c.fillRect(x-20,y-78,40,15);c.strokeStyle='#ffe5a2';c.lineWidth=1;c.strokeRect(x-20,y-78,40,15);c.fillStyle='#fff3cb';c.font='bold 11px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('YOU',x,y-70.5);c.beginPath();c.moveTo(x-4,y-63);c.lineTo(x+4,y-63);c.lineTo(x,y-59);c.closePath();c.fill();}finally{c.restore();}}
export function previewStudent(canvas,p){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.scale(1.55,1.55);
  drawStudent(c,{...p,id:'player',x:30,y:79});
  c.restore();
}
export function paintPortrait(canvas,p){
  const c=canvas.getContext('2d');
  canvas.hidden=!p?.skin;
  if(canvas.hidden)return;
  const q=palette(p),key=[hasArt(),q.build,q.outfit,q.expression,p.id,q.bag,q.skin,q.hair,q.shirt,q.style].join(':');
  if(!portraitCache.has(key)){
    const {a,c:pc}=hasArt()?surface(96,96):surface(24,24);
    if(hasArt()){
      pc.fillStyle="#9ac6db";pc.fillRect(0,0,96,96);
      pc.fillStyle="#40749d";pc.fillRect(0,62,96,34);
      pc.fillStyle="#ffcf72";pc.fillRect(0,66,96,4);
      pc.translate(-5,2);pc.scale(1.1,1.1);dress(pc,p.id||"player",q,"down",0,shade);
    }else{
    pc.fillStyle='#397780';pc.fillRect(0,0,24,24);
    pc.fillStyle='#60a597';pc.fillRect(0,3,24,16);
    pc.fillStyle='#ffcf72';pc.fillRect(0,18,24,2);
    paintStudentPixels(pc,p,'down',0,false);}
    if(portraitCache.size>=40)portraitCache.clear();
    portraitCache.set(key,a);
  }
  c.imageSmoothingEnabled=false;c.drawImage(portraitCache.get(key),0,0,canvas.width,canvas.height);
}
export function assetStats(){return {sprites:poses.size,portraits:portraitCache.size};}
// Extra detail is baked into the same static scene cache. No collision geometry changes.
export function dressRoom(c,room){const {x,y,w,h,id}=room,{r,p,e}=painter(c);
for(let i=0;i<Math.floor(w/110);i++){const xx=x+28+i*110;if(id==='courtyard')continue;r(xx,y+72,66,25,'#263c44');r(xx+3,y+75,60,18,'#8fb5b4');r(xx+6,y+78,54,4,'#dce8ce');r(xx+31,y+75,3,18,'#577477');r(xx-2,y+95,70,3,'#ccb99a');}
if(['classroom','computer','science','art','library','office'].includes(id)){for(let i=0;i<3;i++){const xx=x+26+i*112;r(xx,y+h-34,78,3,'#6c625044');}}
if(id==='gym'||id==='auditorium'){const cx=x+w/2;r(cx-47,y+72,94,26,'#253d44');r(cx-43,y+75,86,19,'#a7a27a');for(let i=0;i<5;i++)r(cx-35+i*15,y+80,9,8,'#614d3d');}
if(id==='courtyard'){for(let i=0;i<12;i++){const xx=x+25+(i*79)%(w-50),yy=y+24+(i*43)%(h-48);r(xx,yy,2,3,'#426b47');r(xx-2,yy-1,5,2,['#e8b576','#f0d9a4','#c9919a'][i%3]);}}
}
export function dressProp(c,f){const {x,y,w,h,type}=f,{r,p,e}=painter(c);if(['desk','computer','science','club','table','counter','bench','cabinet','easel','stage','seat'].includes(type)){r(x+3,y+h-6,w-6,3,'#342d3038');r(x+4,y+3,w-8,1,'#fff6da60');}
if(type==='desk'){r(x+11,y+10,18,10,'#e9d4a5');r(x+13,y+12,12,1,'#7c897a');r(x+13,y+15,9,1,'#7c897a');r(x+35,y+9,3,12,'#ad7650');}
if(type==='computer'){r(x+22,y+7,w-44,14,'#2d515a');r(x+25,y+10,w-50,3,'#8ec5c0');r(x+25,y+15,Math.max(2,w-57),2,'#6caca6');for(let i=0;i<5;i++)r(x+21+i*6,y+29,4,3,'#4b5e62');}
if(type==='science'){for(let i=0;i<3;i++){const xx=x+16+i*26;r(xx,y+6,5,7,'#e8e2ca');r(xx-3,y+12,11,15,'#cee2d0');r(xx-1,y+19,7,6,['#83a9b6','#a58ab7','#d5aa67'][i]);}}
if(type==='garden'){for(let i=0;i<14;i++){const xx=x+12+(i*41)%(w-24),yy=y+12+(i*37)%(h-24);r(xx,yy,3,5,'#446741');r(xx-2,yy,7,2,'#a0b969');r(xx,yy-2,3,3,['#e0bd75','#c58890','#ede0ab'][i%3]);}}
if(type==='tree'){for(let i=0;i<10;i++){const xx=x+w*.5+Math.cos(i*2.4)*w*.3,yy=y+h*.35+Math.sin(i*2.4)*h*.23;r(Math.round(xx),Math.round(yy),6,3,'#adc28b80');}}
}
export function drawWorldMotion(c,zone,ts){const {r,e}=painter(c),t=ts/1000;if(zone==='ground'){for(let i=0;i<3;i++){const phase=(t*.65+i/3)%1;c.strokeStyle='rgba(210,240,216,'+(.3*(1-phase))+')';c.lineWidth=1.5;c.beginPath();c.ellipse(1338,677,4+phase*12,2+phase*8,0,0,Math.PI*2);c.stroke();}}else if(zone==='outside'){for(let i=0;i<8;i++){const x=110+(i*193+t*8)%1370,y=155+(i*73)%640+Math.sin(t+i)*6;r(Math.round(x),Math.round(y),3,2,'#dce6a98c');}}else if(zone==='archive'){for(let i=0;i<6;i++){const x=450+i*111+Math.sin(t*.4+i)*16,y=270+(i*47+t*3)%280;r(Math.round(x),Math.round(y),2,2,'#eed7a16a');}}}
