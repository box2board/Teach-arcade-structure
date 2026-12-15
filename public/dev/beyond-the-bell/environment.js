import {GYM_YARD_DOOR,YARD_GYM_DOOR,paintGymPassage} from './campus-links.js';
import {doorwayFor,DOOR_HALF_WIDTH} from './room-view.js';
import {dressCampus,finishRooms} from './westwood.js';
// Westwood environment art kit. Deterministic, original pixel assets, rendered into static zone canvases.
const tileCache=new Map(),propCache=new Map();
const colors={hall:['#aebeb5','#bac8bc','#8c9e98'],wood:['#d99455','#edaf6a','#987b60'],library:['#c67847','#de9053','#87654e'],lab:['#b0c7c5','#c5d4cc','#879e9d'],art:['#c4b2a0','#d8c5ab','#a28f80'],stone:['#d5c4a3','#ecd7b2','#8f9a87'],grass:['#70ac55','#8ac35e','#52774f'],archive:['#9f805f','#b3946d','#795e48'],theater:['#aa887e','#b99a87','#82665e']};
const seed=(x,y,n=0)=>((Math.imul(x+19,73856093)^Math.imul(y+37,19349663)^Math.imul(n+11,83492791))>>>0);
function canvas(w,h){const a=document.createElement('canvas');a.width=w;a.height=h;return a;}
function pen(c){const r=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};const p=(points,f)=>{c.fillStyle=f;c.beginPath();c.moveTo(...points[0]);for(const point of points.slice(1))c.lineTo(...point);c.closePath();c.fill();};const e=(x,y,rx,ry,f)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};const l=(x,y,X,Y,f,width=1)=>{c.strokeStyle=f;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};const t=(s,x,y,size=13,f='#f4e7c9')=>{c.fillStyle=f;c.font='bold '+size+'px system-ui';c.textAlign='center';c.fillText(s,x,y);};return {r,p,e,l,t};}
function tile(kind,variant){const key=kind+':'+variant;if(tileCache.has(key))return tileCache.get(key);const a=canvas(40,40),{r,l}=pen(a.getContext('2d')),q=colors[kind]||colors.stone;r(0,0,40,40,q[variant%2]);if(['wood','library','archive','theater'].includes(kind)){for(let y=0;y<40;y+=10){r(0,y+9,40,1,q[2]);r((variant*13+y*7)%32,y+2,8,1,'#ffffff20');r((variant*17+y*3)%30,y+5,9,1,'#473c3020');if((y/10+variant)%2===0)r(variant%2?12:28,y,1,10,q[2]);}}else if(kind==='grass'){for(let i=0;i<12;i++){const s=seed(i,variant),x=s%37,y=(s>>>9)%37;r(x,y,2,1,q[2]);r(x+1,y-1,2,1,'#b4c98977');}}else{r(0,39,40,1,q[2]);r(39,0,1,40,q[2]);r(1,1,38,1,'#ffffff44');for(let i=0;i<5;i++){const s=seed(i,variant);r(3+s%33,3+(s>>>9)%33,2,1,'#65766a25');}}tileCache.set(key,a);return a;}
function floor(c,kind,x,y,w,h){c.save();c.beginPath();c.rect(x,y,w,h);c.clip();for(let yy=y;yy<y+h;yy+=40)for(let xx=x;xx<x+w;xx+=40)c.drawImage(tile(kind,seed(xx,yy)%4),xx,yy);c.restore();}
const THEMES={classroom:'wood',library:'library',office:'stone',gym:'wood',cafeteria:'stone',courtyard:'grass',computer:'lab',science:'lab',art:'art',auditorium:'theater',clubs:'wood',archive:'archive'};
function trim(c,room){const {r,p,t}=pen(c),{x,y,w,h,id}=room;if(id==='courtyard')return;const wall=({library:'#455c53',art:'#765e57',auditorium:'#674e58',archive:'#645243',science:'#48696a',computer:'#425a70'})[id]||'#45605f';r(x+14,y+14,w-28,54,wall);r(x+14,y+14,w-28,5,'#b8b7a0');r(x+14,y+61,w-28,7,'#34494a');r(x+14,y+68,w-28,8,'#253e4228');for(let xx=x+20;xx<x+w-20;xx+=68)r(xx,y+22,1,37,'#ffffff12');t(room.name.toUpperCase(),x+w/2,y+43,17);r(x+w/2-34,y+48,68,2,'#d1b674');}
function window(c,x,y,w=64){const {r,p}=pen(c);r(x-3,y-3,w+6,34,'#2e4248');r(x,y,w,26,'#98bec0');r(x+3,y+3,w-6,8,'#d2e3cd');p([[x+3,y+20],[x+w*.32,y+7],[x+w*.52,y+22],[x+w*.75,y+12],[x+w-3,y+20],[x+w-3,y+25],[x+3,y+25]],'#78a18f');r(x+w/2-2,y,4,26,'#526e73');r(x-5,y+26,w+10,5,'#ddc9a4');}
function wallArt(c,room){const {r,p,t}=pen(c),{x,y,w,h,id}=room;if(id==='courtyard')return;window(c,x+30,y+25,62);window(c,x+w-92,y+25,62);
if(id==='classroom'){r(x+w/2-95,y+19,190,39,'#c59c69');r(x+w/2-90,y+23,180,29,'#385c50');t('WELCOME TO 101',x+w/2,y+42,14);r(x+w/2+65,y+49,16,3,'#e7d9ae');}
if(id==='art'){for(let i=0;i<3;i++){const xx=x+w/2-65+i*48;r(xx,y+24,36,29,'#d9bf91');r(xx+3,y+27,30,23,['#8fb2bd','#ad897e','#90a37a'][i]);p([[xx+3,y+47],[xx+15,y+32],[xx+32,y+47]],'#526e64');}}
if(id==='auditorium'){r(x+105,y+21,w-210,34,'#733e4b');for(let i=0;i<8;i++)r(x+107+i*(w-214)/8,y+21,3,34,'#b66d70');t('WESTWOOD THEATRE',x+w/2,y+44,15);}
if(id==='science'){r(x+w/2-90,y+21,180,33,'#d3d5b8');for(let i=0;i<12;i++)r(x+w/2-83+i*13,y+28,10,17,['#83a3a0','#c2aa77','#b38a95'][i%3]);}
if(id==='library'){r(x+w/2-95,y+22,190,33,'#3c4e45');t('READ • DISCOVER • IMAGINE',x+w/2,y+43,12);}
}
function furnitureAsset(type,w,h,v){const key=[type,w,h,v].join(':');if(propCache.has(key))return propCache.get(key);const a=canvas(w+8,h+8),c=a.getContext('2d'),{r,p,e,l,t}=pen(c);const X=2,Y=2,W=w,H=h;const box=(top,front='#745b48')=>{r(X+4,Y+5,W,H,'#213b3f38');r(X,Y,W,H,'#3b4948');r(X+2,Y+2,W-4,H-8,top);r(X+2,Y+H-6,W-4,4,front);r(X+3,Y+3,W-6,2,'#ffffff42');r(X+3,Y+5,2,H-12,'#ffffff24');};
if(type==='tree'||type==='plant'){const cx=W/2+2,cy=H*.38+2;e(cx,Y+H-5,W*.44,8,'#25443b45');r(cx-5,Y+H*.55,10,H*.4,'#765c43');if(type==='plant'){r(cx-11,Y+H*.66,22,H*.3,'#9c6548');r(cx-13,Y+H*.64,26,5,'#d3a16f');}for(let i=0;i<13;i++){const angle=i*2.399,rad=(i%4+1)/5;const xx=cx+Math.cos(angle)*W*.31*rad,yy=cy+Math.sin(angle)*H*.30*rad;e(xx,yy,W*.24,H*.22,['#3d684c','#56875a','#729d66','#92b578'][i%4]);}for(let i=0;i<9;i++){const s=seed(i,v);r(cx-W*.24+s%(Math.max(1,Math.floor(W*.48))),cy-H*.17+(s>>>8)%Math.max(1,Math.floor(H*.28)),4,2,'#c8d49a90');}}
else if(type==='books'||type==='shelf'){box('#9e7754','#684e3f');for(let j=0;j<3;j++){const yy=Y+5+j*(H-10)/3;r(X+5,yy,W-10,(H-12)/3-2,'#503f36');for(let i=0;i<Math.floor((W-12)/8);i++){const bh=12+seed(i,j,v)%8;r(X+7+i*8,yy+23-bh,6,bh,['#77909a','#b96f57','#d1b376','#75946f','#9b80a2'][seed(i,j,v)%5]);r(X+8+i*8,yy+25-bh,4,2,'#f1e0b578');}r(X+4,yy+(H-10)/3-3,W-8,4,'#c29a6b');}}
else if(type==='potting-bench'){
box('#c39161','#75503b');
for(const xx of [16,W-35]){
  r(xx,7,20,19,'#78564a');r(xx-2,8,24,6,'#b67860');r(xx+4,4,12,7,'#745042');
}
r(46,11,14,18,'#678879');r(48,4,8,10,'#94b29a');r(50,13,12,4,'#bdd7ab');
r(W-60,12,12,16,'#c5ae74');r(W-57,7,6,9,'#e9ce90');
}
else if(type==='garden'){box('#876b4b','#604d3f');for(let yy=15;yy<H-5;yy+=26){r(6,yy,W-12,2,'#664d3c');for(let xx=15;xx<W-8;xx+=28){e(xx,yy-5,8,6,'#4e784c');e(xx-3,yy-7,5,4,'#8eac65');r(xx,yy-10,3,3,['#dfbc75','#d58a91','#e6d9a3'][seed(xx,yy)%3]);}}}
else{box(type==='seat'?'#a45c58':type==='stage'?'#a9805f':type==='computer'?'#94aaa9':type==='science'?'#b4c6be':type==='counter'?'#a3b3a9':type==='table'?'#d9bf8c':'#ba9169');
if(type==='desk'||type==='club'){r(10,10,22,15,'#eee1b9');for(let i=0;i<3;i++)r(13,13+i*3,15-i*2,1,'#959a85');r(35,9,3,15,'#a56c49');if(W>85){r(W-25,10,13,11,'#72929b');r(W-22,12,7,2,'#d2ddd1');}}
if(type==='computer'){r(14,7,W-28,23,'#344c55');r(18,10,W-36,16,'#51838a');r(20,12,W-42,3,'#a7cdc1');r(20,18,W-48,2,'#8cb5ad');r(W/2-3,28,6,4,'#344c55');r(15,34,W-30,5,'#d6d7c4');for(let i=0;i<8;i++)r(18+i*5,35,3,2,'#60777a');}
if(type==='science'){for(let i=0;i<3;i++){const xx=18+i*28;r(xx,8,5,10,'#e0e6ce');p([[xx,16],[xx+5,16],[xx+10,29],[xx-5,29]],'#e2e7d4');r(xx-3,23,11,5,['#7fa9b1','#b38da9','#cfab68'][i]);r(xx-2,20,2,4,'#f2f2dc');}}
if(type==='easel'){r(9,6,W-18,H-22,'#ede0bc');p([[13,H-20],[W*.4,12],[W-13,H-20]],'#82a2a6');p([[13,H-20],[W*.65,H*.35],[W-13,H-20]],'#78976c');r(15,H-14,W-30,3,'#775a43');}
if(type==='table'){for(let i=0;i<4;i++){const xx=17+i*(W-26)/4;e(xx,16,8,6,'#ede2bf');e(xx,16,5,4,['#cda56c','#85976d'][i%2]);r(xx+10,10,3,9,'#9daca3');}}
if(type==='counter'){for(let i=0;i<5;i++){const xx=10+i*(W-20)/5;r(xx,8,(W-20)/5-6,21,'#657d77');r(xx+3,11,(W-20)/5-12,15,['#d8bc77','#b67f62','#8fa570'][i%3]);}}
if(type==='seat'){r(5,5,W-6,6,'#d08a79');r(5,13,W-6,H-19,'#864a4c');}if(type==='stage'){for(let xx=10;xx<W-4;xx+=32)r(xx,4,1,H-10,'#75563f55');t('WESTWOOD THEATRE',W/2,H/2+4,20);}if(type==='bench'){for(let yy=6;yy<H-5;yy+=6)r(6,yy,W-8,1,'#715640');}if(type==='cabinet'){for(let xx=8;xx<W-4;xx+=28){r(xx,7,22,H-14,'#a58160');r(xx+15,H/2,3,5,'#e1ca9b');}}}
propCache.set(key,a);return a;}
function court(c){const {r,l,t}=pen(c);floor(c,'wood',86,655,515,250);c.strokeStyle='#f8e9c9';c.lineWidth=3;c.strokeRect(86,655,515,250);l(343,655,343,905,'#f8e9c9',3);c.beginPath();c.arc(343,780,54,0,Math.PI*2);c.stroke();for(const x of [86,501])c.strokeRect(x,722,100,116);for(const x of [92,594]){r(x-3,761,6,38,'#537280');c.beginPath();c.arc(x,780,9,0,Math.PI*2);c.strokeStyle='#af633e';c.stroke();}t('W',343,799,52,'#a47a5b80');}
function grounds(c){const {r,e,l,t}=pen(c);floor(c,'grass',60,60,1480,880);floor(c,'stone',750,110,100,780);floor(c,'stone',100,510,1400,85);r(100,235,600,260,'#996b59');r(112,247,576,236,'#bb8268');floor(c,'grass',125,260,550,210);for(let yy=265;yy<470;yy+=35)r(125,yy,550,16,'#b4ca8d24');c.strokeStyle='#e8e7c8';c.lineWidth=3;c.strokeRect(140,275,520,180);l(400,275,400,455,'#e8e7c8',3);c.beginPath();c.arc(400,365,45,0,Math.PI*2);c.stroke();t('WILDCATS',400,374,25,'#e9e7bb');for(let i=0;i<3;i++)c.strokeRect(105+i*5,240+i*5,590-i*10,250-i*10);r(770,235,60,40,'#596e65');r(775,240,50,30,'#c4bda4');t('1958',800,260,14,'#4d5e53');}
function greenhouseShell(c,room){
  const {r,p,t}=pen(c);
  const {x,y,w,h}=room;
  const door=doorwayFor(room);
  // The path leads from the community garden across the campus walkway.
  floor(c,'stone',door.x-33,y+h-4,66,184);
  r(door.x-35,y+h+16,2,155,'#547b56');
  r(door.x+33,y+h+16,2,155,'#547b56');
  r(x+9,y+10,w,h,'#23494045');
  floor(c,'stone',x,y,w,h);
  r(x+11,y+12,w-22,67,'#40766b');
  r(x+16,y+14,w-32,56,'#a9d5c2');
  for(let dx=19;dx<w-25;dx+=52){
    r(x+dx,y+17,3,51,'#4e847a');
    p([[x+dx+5,y+19],[x+dx+13,y+19],[x+dx+29,y+67],[x+dx+22,y+67]],'#efffe67a');
  }
  r(x+15,y+45,w-30,3,'#5f9688');
  r(x+12,y+70,w-24,6,'#639b7c');
  const frame=(a,b,width,height)=>{
    r(a,b,width,height,'#30584f');r(a+2,b+2,width-4,height-4,'#84b39b');
    for(let xx=a+12;xx<a+width-3;xx+=22)r(xx,b+2,2,height-4,'#537b6a');
    for(let yy=b+12;yy<b+height-3;yy+=25)r(a+2,yy,width-4,2,'#537b6a');
  };
  frame(x,y,w,14);
  frame(x,y,14,h);frame(x+w-14,y,14,h);
  frame(x,y+h-14,door.x-DOOR_HALF_WIDTH-x,14);
  frame(door.x+DOOR_HALF_WIDTH,y+h-14,x+w-door.x-DOOR_HALF_WIDTH,14);
  for (const dx of [-124,124]) {
    const xx=door.x+dx, yy=y+67;
    r(xx-23,yy+8,46,3,'#496c56');
    for (const i of [-1,0,1]) {
      const plantX=xx+i*14;
      r(plantX-4,yy-1,8,9,'#ac6c51');
      r(plantX-5,yy-2,10,3,'#dc9972');
      r(plantX-1,yy-10,2,10,'#6a9a62');
      r(plantX-6,yy-10,6,4,'#497d56');
      r(plantX,yy-13,6,4,'#a6c782');
    }
  }
  r(door.x-70,y+20,140,26,'#30584f');
  t('WESTWOOD GREENHOUSE',door.x,y+37,11,'#f1edcd');
  r(door.x-54,y+h+16,108,21,'#315d4e');
  t('GREENHOUSE',door.x,y+h+31,12,'#f9efbf');
  r(door.x-58,548,116,20,'#315d4e');
  t('↑ GREENHOUSE',door.x,562,11,'#f9efbf');
}
export function paintEnvironment(zone,w,h,rooms,walls,props){const a=canvas(w,h),c=a.getContext('2d'),{r,l,t,e}=pen(c);c.imageSmoothingEnabled=false;r(0,0,w,h,'#263b43');
if(zone==='ground'||zone==='upper'){for(const room of rooms){const {x,y,w,h,id}=room;floor(c,THEMES[id]||'stone',x,y,w,h);trim(c,room);wallArt(c,room);if(id==='courtyard'){floor(c,'stone',1160,735,370,85);floor(c,'stone',1314,680,40,55);e(1340,680,26,22,'#536f63');e(1338,677,19,15,'#85b3a8');for(let i=0;i<10;i++){const xx=x+25+seed(i,2)%Math.floor(w-50),yy=y+25+seed(i,4)%Math.floor(h-50);r(xx,yy,3,2,'#ecd3a0');}}if(id==='gym')court(c);if(id==='library'||id==='office'){const rx=id==='library'?710:1240,ry=id==='library'?228:240,rw=id==='library'?200:160,rh=id==='library'?92:100;r(rx,ry,rw,rh,'#805f55');r(rx+6,ry+6,rw-12,rh-12,'#bd9a79');r(rx+11,ry+11,rw-22,rh-22,'#a07b68');}if(id==='auditorium'){for(let xx=x+25;xx<x+w-25;xx+=32)r(xx,y+h-22,16,3,'#ceae8c');}}
for(const wall of walls){r(wall.x,wall.y,wall.w,wall.h,'#232d45');r(wall.x,wall.y,wall.w,Math.min(4,wall.h),'#bb8355');if(wall.w===14)r(wall.x+10,wall.y+4,3,wall.h-4,'#263c42');}
for(const room of rooms){const y=room.side==='top'?room.y:room.y+room.h-14;r(room.door-48,y,96,14,'#d5b37b');r(room.door-48,y+5,96,3,'#aa895e');r(room.door-48,y-2,5,18,'#526b6c');r(room.door+43,y-2,5,18,'#526b6c');t(room.name.toUpperCase(),room.door,room.side==='top'?y-9:y+24,11,'#2e494b');}
}
else if(zone==='outside'){
  grounds(c);
  // A short walk from the athletic grounds to the existing east-west path.
  floor(c,'stone',YARD_GYM_DOOR.x-31,588,62,120);
  r(YARD_GYM_DOOR.x-35,595,4,112,'#4f795b');
  r(YARD_GYM_DOOR.x+31,595,4,112,'#4f795b');
  r(YARD_GYM_DOOR.x-50,681,100,18,'#294c46');
  t('WESTWOOD GYM',YARD_GYM_DOOR.x,694,11,'#fff0c9');
for(const room of rooms){if(room.id==='greenhouse')greenhouseShell(c,room);}}else{r(395,195,810,490,'#6d5d4e');floor(c,'archive',410,210,780,460);r(620,240,360,310,'#8b6d60');r(632,252,336,286,'#a7866c');t('WESTWOOD ARCHIVE',800,230,19);}
const schoolRooms=rooms.filter(room=>room.id!=='greenhouse');
dressCampus(c,zone,schoolRooms,props);for(const prop of props){const v=seed(prop.x,prop.y)%4;c.drawImage(furnitureAsset(prop.type,prop.w,prop.h,v),prop.x-2,prop.y-2);}finishRooms(c,zone,schoolRooms,props);
if(zone==='ground')paintGymPassage(c,GYM_YARD_DOOR,false);
if(zone==='outside')paintGymPassage(c,YARD_GYM_DOOR,true);
return a;}
export function environmentStats(){return {tiles:tileCache.size,props:propCache.size};}
