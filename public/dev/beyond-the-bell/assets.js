// Original pixel-art assets for Westwood. Direct actor rendering; cached dialogue portraits.
// No external images, fonts or network dependencies.
const portraitCache=new Map();
const hash=s=>[...String(s)].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,7);
function shade(hex,f){const n=parseInt(hex.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0')).join('');}
function surface(w,h){const a=document.createElement('canvas');a.width=w;a.height=h;const c=a.getContext('2d');c.imageSmoothingEnabled=false;return {a,c};}
function painter(c){return {r:(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);},p:(pts,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.closePath();c.fill();},e:(x,y,rx,ry,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}};}
function palette(p){return {skin:p.skin||'#dfa77e',hair:p.hair||'#48343b',shirt:p.shirt||'#367ca5',bag:p.bag||'#e2bc78',style:hash(p.id||'player')%4};}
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
// rounded pixel silhouette with ears, layered hair, highlights, eyes, collars.
poly([[7+X,2+Y],[16+X,2+Y],[19+X,5+Y],[19+X,11+Y],[16+X,14+Y],[8+X,14+Y],[5+X,11+Y],[5+X,5+Y]],outline);
r(7+X,5+Y,10,7,skin);r(8+X,12+Y,8,1,skinShadow);r(6+X,8+Y,2,3,skinShadow);r(17+X,8+Y,2,3,skin);
if(back){r(7+X,3+Y,10,10,hair);r(8+X,4+Y,7,2,shade(hair,1.35));r(15+X,7+Y,2,5,shade(hair,.72));}
else{r(7+X,3+Y,10,4,hair);r(6+X,5+Y,3,4,hair);r(16+X,5+Y,2,3,hair);if(q.style===1){r(8+X,6+Y,5,2,hair);r(8+X,2+Y,5,1,shade(hair,1.35));}if(q.style===2){r(6+X,7+Y,2,5,hair);r(16+X,8+Y,2,5,hair);}if(q.style===3){r(9+X,2+Y,6,2,hair);r(10+X,4+Y,5,1,shade(hair,1.4));}r(8+X,4+Y,5,1,shade(hair,1.3));if(side){r(15+X,8+Y,1,2,outline);r(17+X,10+Y,2,1,skinShadow);}else{r(9+X,8+Y,1,2,outline);r(15+X,8+Y,1,2,outline);r(8+X,11+Y,2,1,skinShadow);r(15+X,11+Y,2,1,skinShadow);r(11+X,11+Y,2,1,shade(skin,.65));}}
}
function playerHalo(c,x,y){c.fillStyle='#17323ed0';c.beginPath();c.ellipse(x,y+5,20,8,0,0,Math.PI*2);c.fill();c.strokeStyle='#fff5cb';c.lineWidth=2.5;c.stroke();c.strokeStyle='#e3b557';c.lineWidth=1.5;c.beginPath();c.ellipse(x,y+5,16,5,0,0,Math.PI*2);c.stroke();}
export function drawStudent(c,p,{player=false,dir='down',walk=0,quest=false}={}){const x=Math.round(p.x),y=Math.round(p.y);if(!Number.isFinite(x)||!Number.isFinite(y))return;const frame=poseFrame(Number.isFinite(walk)?Math.max(0,walk):0);c.save();try{c.globalAlpha=1;c.globalCompositeOperation='source-over';if(player)playerHalo(c,x,y);else{c.fillStyle='#182c3055';c.beginPath();c.ellipse(x,y+4,16,6,0,0,Math.PI*2);c.fill();}
c.save();try{c.translate(x-24,y-58);c.scale(2,2);paintStudentPixels(c,p,dir||'down',frame,player);}finally{c.restore();}
if(quest&&!player){const {p:poly,r}=painter(c);poly([[x,y-79],[x+9,y-70],[x,y-61],[x-9,y-70]],'#624c33');poly([[x,y-77],[x+7,y-70],[x,y-63],[x-7,y-70]],'#f6d58a');r(x-1,y-74,2,5,'#725634');r(x-1,y-67,2,2,'#725634');}
}finally{c.restore();}}
export function drawPlayerLabel(c,p){const x=Math.round(p.x),y=Math.round(p.y);c.save();try{c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle='#152f3a';c.fillRect(x-20,y-78,40,15);c.strokeStyle='#ffe5a2';c.lineWidth=1;c.strokeRect(x-20,y-78,40,15);c.fillStyle='#fff3cb';c.font='bold 11px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('YOU',x,y-70.5);c.beginPath();c.moveTo(x-4,y-63);c.lineTo(x+4,y-63);c.lineTo(x,y-59);c.closePath();c.fill();}finally{c.restore();}}
export function paintPortrait(canvas,p){const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);if(!p?.skin){canvas.hidden=true;return;}canvas.hidden=false;const q=palette(p),key=[q.skin,q.hair,q.shirt,q.style].join(':');let image=portraitCache.get(key);if(!image){const {a,c:pc}=surface(48,48),{r,p:poly}=painter(pc),s=q.skin,h=q.hair,ink='#29383d';r(0,0,48,48,'#446260');r(3,3,42,42,'#63827a');poly([[4,48],[7,35],[16,30],[32,30],[41,35],[44,48]],ink);poly([[7,48],[10,37],[19,31],[29,31],[38,37],[41,48]],q.shirt);r(19,27,10,8,shade(s,.75));poly([[12,8],[35,8],[39,16],[37,29],[30,34],[18,34],[11,28],[9,16]],ink);poly([[13,12],[34,12],[36,18],[34,28],[29,31],[19,31],[13,27]],s);r(10,19,4,6,shade(s,.85));r(34,19,4,6,s);r(15,26,4,2,shade(s,.84));r(30,26,4,2,shade(s,.84));poly([[10,9],[14,5],[31,5],[37,9],[40,16],[35,21],[34,12],[19,14],[13,20],[10,17]],h);r(15,7,13,2,shade(h,1.35));if(q.style===2){r(11,19,3,10,h);r(34,19,3,10,h);}r(17,19,5,1,shade(h,.8));r(28,19,5,1,shade(h,.8));r(18,21,3,4,ink);r(29,21,3,4,ink);r(18,21,1,1,'#f5ead5');r(29,21,1,1,'#f5ead5');r(24,24,2,3,shade(s,.84));r(21,28,7,1,shade(s,.62));r(23,29,3,1,shade(s,1.12));poly([[16,33],[24,39],[32,33],[29,40],[24,42],[19,40]],shade(q.shirt,1.3));image=a;portraitCache.set(key,a);}c.imageSmoothingEnabled=false;c.drawImage(image,0,0,canvas.width,canvas.height);}
export function assetStats(){return {sprites:0,portraits:portraitCache.size};}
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
