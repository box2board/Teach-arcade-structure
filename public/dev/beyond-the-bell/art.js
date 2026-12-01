// Westwood visual layer. Static artwork is painted once; game simulation remains independent.
export function makeCampusArt(WORLD,rooms,walls,furniture){
const layer=document.createElement('canvas');layer.width=WORLD.w;layer.height=WORLD.h;const c=layer.getContext('2d');
const R=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h);};
const L=(x,y,X,Y,f,w=1)=>{c.strokeStyle=f;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};
const T=(s,x,y,z=14,f='#26393d',a='center')=>{c.font='bold '+z+'px system-ui';c.fillStyle=f;c.textAlign=a;c.fillText(s,x,y);};
const E=(x,y,rx,ry,f)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
const B=(x,y,w,h,top,side='#645043')=>{R(x+4,y+5,w,h,'#20303730');R(x,y,w,h,side);R(x+2,y+2,w-4,h-8,top);R(x+3,y+3,w-6,2,'#ffffff30');};
function window(x,y,w=74){R(x-3,y-3,w+6,31,'#384f56');R(x,y,w,25,'#a2c8c9');R(x+3,y+3,w-6,9,'#d6e6d4');R(x+w/2-2,y,4,25,'#647f83');R(x-4,y+25,w+8,5,'#d5cbb2');}
function plant(x,y,w,h){E(x+w/2,y+h-4,w*.48,6,'#24352d38');R(x+w*.28,y+h*.65,w*.44,h*.34,'#a66c4c');R(x+w*.23,y+h*.64,w*.54,5,'#e2ac75');for(let i=0;i<7;i++){const a=i*2.399;E(x+w*.5+Math.cos(a)*w*.19,y+h*.34+Math.sin(a)*h*.17,w*.21,h*.19,['#3f7453','#579663','#84ac6f'][i%3]);}}
function board(x,y,w,label){B(x,y,w,43,'#345b50','#79634c');R(x+5,y+5,w-10,30,'#456f60');T(label,x+w/2,y+23,13,'#e4e4c2');R(x+w-22,y+33,12,3,'#e9d5a4');}
function poster(x,y,w,h,color,label){B(x,y,w,h,'#e7d9b7','#4d5652');R(x+4,y+4,w-8,10,color);T(label,x+w/2,y+13,8,'#fff');for(let i=0;i<3;i++)R(x+6,y+18+i*5,w-12-i*3,2,'#9d927c');}
R(0,0,WORLD.w,WORLD.h,'#283d43');R(25,410,1550,200,'#9eaaa5');
for(let y=410;y<610;y+=40)for(let x=25;x<1575;x+=40){R(x,y,39,39,((x-25)/40+(y-410)/40)%2?'#bac4b9':'#aab9b1');R(x,y,39,1,'#e6e4cd50');}
for(let x=50;x<1550;x+=100){R(x,464,62,3,'#e6e5ca50');R(x,578,62,2,'#647c7555');}R(25,475,1550,5,'#577a7c');R(25,570,1550,5,'#577a7c');
for(const r of rooms){const{x,y,w,h,id}=r;R(x,y,w,h,r.color);if(['classroom','library','gym'].includes(id)){for(let yy=y+14;yy<y+h-14;yy+=18){R(x+14,yy,w-28,17,((yy-y)%36===14)?'#c6a77b':'#d4b68b');L(x+14,yy+17,x+w-14,yy+17,'#9d795b55');for(let xx=x+14+((yy-y)%36===14?40:0);xx<x+w-14;xx+=92)L(xx,yy,xx,yy+16,'#9d795b55');}}else if(id==='courtyard'){R(x+14,y+14,w-28,h-28,'#789b68');for(let i=0;i<90;i++){let xx=x+22+(i*73)%(w-44),yy=y+23+(i*47)%(h-46);R(xx,yy,3,2,'#9bbb7a');}}else{for(let yy=y+14;yy<y+h-14;yy+=30)for(let xx=x+14;xx<x+w-14;xx+=30)R(xx,yy,29,29,((xx+yy)%60<30)?'#b8c5bb':'#ced1bd');}
for(let k=0;k<22;k++){const xx=x+20+(k*73)%(w-40),yy=y+75+(k*43)%(h-95);R(xx,yy,3,1,'#4e4a3820');}R(x+14,y+14,w-28,55,'#394c4b');R(x+14,y+14,w-28,4,'#65766c');R(x+14,y+66,w-28,3,'#203c3b40');}
for(const a of walls){R(a.x,a.y,a.w,a.h,'#283f46');R(a.x,a.y,a.w,Math.min(5,a.h),'#6a817d');}
for(const r of rooms){const y=r.side==='top'?r.y:r.y+r.h-14;R(r.door-48,y,96,14,'#d9bb83');R(r.door-48,y+5,96,3,'#a78960');R(r.door-48,y-3,5,20,'#506269');R(r.door+43,y-3,5,20,'#506269');}
for(let x=75;x<1550;x+=32){if((x>210&&x<310)||(x>740&&x<840)||(x>1270&&x<1370))continue;B(x,423,27,35,'#658d97','#42626d');R(x+4,428,19,23,'#729eaa');for(let y=431;y<440;y+=3)R(x+7,y,12,1,'#456c78');R(x+19,443,3,5,'#e5d2a0');}
for(const [x,label] of [[260,'101'],[790,'LIBRARY'],[1320,'OFFICE']]){R(x-37,409,74,17,'#385862');T(label,x,421,10,'#f5e3bc');}
for(const [x,label] of [[350,'GYM'],[890,'CAFETERIA'],[1340,'COURTYARD']]){R(x-45,589,90,18,'#385862');T(label,x,602,10,'#f5e3bc');}
board(180,73,165,'WELCOME TO 101');window(85,81,74);window(370,81,74);poster(100,300,45,40,'#a9694d','CLUBS');
for(let x=560;x<1030;x+=122)window(x,79,82);R(710,228,200,92,'#9f7768');R(717,235,186,78,'#c1a087');R(728,245,164,58,'#a5836b');
window(1130,81,93);window(1420,81,93);poster(1348,80,50,42,'#507c78','WESTWOOD');R(1240,240,160,100,'#a58e70');R(1247,247,146,86,'#d4b994');
for(const x of [720,865,1010])window(x,629,72);poster(1040,765,46,42,'#b37b57','MENU');
R(86,655,515,250,'#d4b487');for(let y=661;y<902;y+=14)L(86,y,601,y,'#b58c6544');c.strokeStyle='#f8eed3';c.lineWidth=3;c.strokeRect(86,655,515,250);L(343,655,343,905,'#f8eed3',3);c.beginPath();c.arc(343,780,54,0,7);c.stroke();c.strokeRect(86,722,100,116);c.strokeRect(501,722,100,116);for(const x of [92,594]){R(x-3,761,6,38,'#4c6875');E(x,780,9,9,'#b96543');E(x,780,5,5,'#d4b487');}T('W',343,800,55,'#a76e5355');
R(1160,735,370,85,'#c3c7a7');for(let x=1160;x<1530;x+=37)L(x,735,x,820,'#a1aa8d');R(1314,680,40,48,'#c3c7a7');E(1340,680,23,19,'#497860');E(1338,677,14,11,'#9ac2b1');
for(const f of furniture){const{x,y,w,h,type}=f;if(type==='plant'){plant(x,y,w,h);continue;}if(type==='books'){B(x,y,w,h,'#a78159','#634b3b');for(let row=0;row<3;row++){const yy=y+6+row*30;R(x+5,yy,w-10,25,'#614f40');for(let i=0;i<8;i++){const hh=13+(i*7+row*3)%10;R(x+8+i*8,yy+23-hh,6,hh,['#6a8997','#bc6f51','#e0bd72','#769b73','#a58baf'][i%5]);R(x+9+i*8,yy+25-hh,4,2,'#ffffff45');}R(x+4,yy+24,w-8,4,'#bf9769');}continue;}B(x,y,w,h,type==='counter'?'#9aafaa':type==='table'?'#e0cba1':'#b98b5d');if(type==='desk'){R(x+8,y+7,22,15,'#eee2bb');L(x+12,y+11,x+25,y+11,'#979b88');L(x+12,y+15,x+25,y+15,'#979b88');R(x+w-18,y+8,9,12,'#597a83');}if(type==='table'){for(let i=0;i<4;i++){R(x+8+i*34,y-6,22,6,'#557d81');R(x+8+i*34,y+h,22,7,'#557d81');E(x+18+i*34,y+14,7,5,'#f4e7ca');}}if(type==='counter'){for(let i=0;i<5;i++)B(x+12+i*65,y+5,42,20,'#c3c8ae','#526a68');}}
// Hall bulletin boards and display cases (decorative, located against existing wall).
poster(425,418,53,44,'#a66e59','EVENTS');poster(1070,418,53,44,'#557f76','RALLY');B(540,417,94,43,'#b2c1b8','#4d625b');for(let i=0;i<4;i++){R(551+i*21,427,10,13,'#d4a857');R(554+i*21,440,4,6,'#ad8244');R(550+i*21,446,12,3,'#81674c');}T('WESTWOOD HIGH',800,563,19,'#48676b');return layer;
}
export function drawAvatar(c,p,{player=false,dir='down',walk=0,quest=false}={}){
const x=Math.round(p.x),y=Math.round(p.y),shirt=p.shirt||'#367ca5',skin=p.skin||'#dfa77e',hair=p.hair||'#48343b',bag=p.bag||'#e2bc78';
const R=(a,b,w,h,f)=>{c.fillStyle=f;c.fillRect(x+a,y+b,w,h);};
c.fillStyle='#1c303d45';c.beginPath();c.ellipse(x,y+5,14,6,0,0,Math.PI*2);c.fill();
const step=Math.round(Math.sin(walk)*4),bob=Math.abs(Math.round(Math.sin(walk)*2));
R(-9,-8+step,8,13,'#283c4a');R(1,-8-step,8,13,'#283c4a');R(-10,3+step,9,4,'#384047');R(1,3-step,9,4,'#384047');R(-11,-25-bob,22,20,'#283f49');R(-9,-24-bob,18,17,shirt);R(-8,-23-bob,3,13,'#ffffff25');R(6,-22-bob,3,15,'#00000024');R(-6,-24-bob,12,2,'#ffffff33');R(-14,-22-bob,4,12,skin);R(10,-22-bob,4,12,skin);
R(-10,-42-bob,20,20,'#26383c');R(-8,-40-bob,16,16,skin);R(-10,-42-bob,20,8,hair);R(-6,-41-bob,10,2,'#ffffff26');R(6,-36-bob,2,8,'#0000001c');R(-9,-38-bob,4,8,hair);R(6,-38-bob,3,7,hair);
if(dir==='up'){R(-8,-38-bob,16,13,hair);if(player){R(-9,-24-bob,18,16,'#a87c4e');R(-7,-22-bob,14,11,bag);R(-4,-20-bob,8,5,'#f1d39a');}}else{let eye=dir==='left'?-5:dir==='right'?3:0;R(eye-3,-32-bob,2,2,'#283039');if(dir==='down')R(eye+4,-32-bob,2,2,'#283039');R(eye,-27-bob,4,1,'#9d6557');if(player){R(-8,-23-bob,2,12,bag);R(6,-23-bob,2,12,bag);}}
if(quest){R(-9,-64,18,18,'#e6b75f');R(-7,-62,14,14,'#ffe1a0');c.font='bold 14px system-ui';c.textAlign='center';c.fillStyle='#6a4d32';c.fillText('!',x,y-50);}
}
