import * as park from './fairgrounds.js';
import {drawCharacterToken} from '../../../lib/character-tokens.js';

const teamColors=['#ffca63','#63dec8','#ff8895','#ac9cff','#f4b3eb','#98db72','#ffaa70','#8ddcff'];
function circle(ctx,x,y,r,color){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function ticket(ctx,item,gold=false){
  ctx.save();ctx.translate(item.x,item.y);ctx.rotate(-.2);
  ctx.fillStyle=gold?'#ffcb40':'#ffa5aa';ctx.fillRect(-14,-9,28,18);
  ctx.fillStyle='#442942';ctx.font='bold 12px system-ui';ctx.fillText(gold?'15':'3',0,4);ctx.restore();
}
function paintDistrict(ctx,d,i,left,top){
  ctx.save();ctx.translate(left,top);
  const wash=ctx.createRadialGradient(300,200,28,300,270,410);
  wash.addColorStop(0,d.color);wash.addColorStop(1,'#182636');
  ctx.fillStyle=wash;ctx.fillRect(0,0,600,540);
  // Timber boardwalks connect the entrances of all six rides.
  ctx.fillStyle='#77604c';ctx.fillRect(0,447,600,65);ctx.fillRect(502,0,55,540);
  ctx.strokeStyle='#483e38';ctx.lineWidth=2;
  for(let x=0;x<600;x+=17){ctx.beginPath();ctx.moveTo(x,447);ctx.lineTo(x,512);ctx.stroke();}
  for(let y=0;y<540;y+=16){ctx.beginPath();ctx.moveTo(502,y);ctx.lineTo(557,y);ctx.stroke();}
  ctx.strokeStyle='#e3b985';ctx.strokeRect(-2,447,604,65);
  // The midway's overhead bulbs share a sagging cable.
  ctx.beginPath();ctx.moveTo(0,70);ctx.quadraticCurveTo(300,157,600,70);
  ctx.strokeStyle='#152433';ctx.lineWidth=3;ctx.stroke();
  for(let n=0;n<=20;n++){
    const t=n/20,y=70+174*t*(1-t);
    circle(ctx,600*t,y+3,8,'#ffcc6920');circle(ctx,600*t,y+3,3.5,['#ffdf93','#ff958e','#abe5d4'][n%3]);
  }
  ctx.translate(68,360);ctx.lineWidth=3;ctx.strokeStyle='#ffdc96';
  const line=(points)=>{ctx.beginPath();points.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
  const shape=(points,color)=>{ctx.beginPath();points.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.stroke();};
  if(i===4){
    line([[-26,35],[0,-20],[27,35]]);ctx.beginPath();ctx.arc(0,-23,40,0,2*Math.PI);ctx.stroke();
    for(let n=0;n<10;n++){const x=40*Math.cos(n*Math.PI/5),y=-23+40*Math.sin(n*Math.PI/5);line([[0,-23],[x,y]]);ctx.fillStyle=n%2?'#eb8874':'#6cc9c0';ctx.fillRect(x-5,y,10,8);}
  }else if(i===3){
    ctx.beginPath();ctx.moveTo(-49,16);ctx.bezierCurveTo(-15,-105,2,56,46,-47);ctx.stroke();
    for(let n=0;n<5;n++)line([[-39+n*17,5],[-39+n*17,34]]);
    shape([[-30,-19],[-10,-20],[-13,-11],[-27,-10]],'#e46b68');
  }else if(i===1){
    shape([[-12,11],[-11,-26],[0,-48],[12,-26],[12,11],[0,27]],'#79cdd0');
    shape([[-12,-2],[-25,23],[-11,16]],'#df776f');shape([[12,-2],[25,23],[11,16]],'#df776f');
    circle(ctx,0,-18,6,'#23394e');shape([[-5,19],[0,39],[5,19]],'#f3b351');
  }else if(i===2){
    for(const [x,y] of [[-28,-27],[0,-45],[29,-30]]){
      line([[x,y-13],[x,34]]);circle(ctx,x,y,13,'#f6ab61');ctx.fillStyle='#83434c';ctx.fillRect(x-9,y-13,18,4);ctx.fillRect(x-7,y+11,14,4);
    }
  }else{
    ctx.fillStyle='#cc9569';ctx.fillRect(-39,26,78,7);
    for(const x of [-32,0,32])line([[x,-17],[x,26]]);
    for(let n=0;n<6;n++)shape([[0,-48],[-48+n*16,-15],[-32+n*16,-15]],n%2?'#ffd798':'#bd5d68');
    if(i===5){ctx.fillStyle='#529da4';ctx.fillRect(-39,8,78,17);for(const x of [-22,0,22])circle(ctx,x,-2,8,'#ecaa87');}
    else for(const x of [-22,12]){ctx.fillStyle='#efc478';ctx.fillRect(x-7,5,17,8);circle(ctx,x+8,4,5,'#efc478');}
  }
  ctx.restore();
}
function buildBackdrop(doc){
  const layer=doc.createElement('canvas');layer.width=park.width;layer.height=park.height;
  const ctx=layer.getContext('2d');ctx.textAlign='center';
  for(const [i,d] of park.districts.entries()){
    const left=d.x-300,top=d.y-270;
    paintDistrict(ctx,d,i,left,top);
    for(let n=0;n<60;n++)circle(ctx,left+18+(n*73)%564,top+24+(n*113)%490,2,'#ffffff30');
    ctx.fillStyle='#1a2a39';ctx.fillRect(left+145,top+12,310,50);
    for(let j=0;j<12;j++){ctx.fillStyle=j%2?'#fee4a6':'#c86f71';ctx.fillRect(left+145+j*26,top+12,26,9);}
    ctx.font='bold 22px Georgia';ctx.fillStyle='#ffedbb';ctx.fillText(d.name,d.x,top+47);
    const rail=park.rails[i];ctx.fillStyle='#102b40';ctx.fillRect(rail.x-62,rail.y-15,124,30);
    ctx.fillStyle='#8edbd0';ctx.font='bold 18px system-ui';ctx.fillText(rail.dx>0?'›  ›  ›':'‹  ‹  ‹',rail.x,rail.y+6);
  }
  ctx.strokeStyle='#e4aa68';ctx.lineWidth=12;ctx.strokeRect(6,6,park.width-12,park.height-12);
  return layer;
}
function miniMap(ctx,canvasWidth,s,me,camera){
  const w=Math.min(145,canvasWidth*.24),scale=w/park.width,h=park.height*scale;
  ctx.save();ctx.translate(canvasWidth-w-12,12);ctx.scale(scale,scale);
  ctx.fillStyle='#091d2fee';ctx.fillRect(0,0,park.width,park.height);
  for(const g of park.rings)circle(ctx,g.x,g.y,28,'#ffcf68');
  // The student map locates objectives and the student's own position.
  circle(ctx,s.ball.x,s.ball.y,29,'#fff');
  circle(ctx,me.x,me.y,32,'#5dffc3');
  ctx.strokeStyle='#b1ffdf';ctx.lineWidth=1/scale;ctx.strokeRect(camera.x,camera.y,camera.w,camera.h);ctx.restore();
}
export function parkRenderer(doc){
  const backdrop=buildBackdrop(doc);
  return function draw(ctx,w,h,s,players,playerId){
    const me=players.find(m=>m.id===playerId);
    if(playerId && !me)return park.cameraFor({x:park.width/2,y:park.height/2},w/h);
    const cam=park.cameraFor(me,w/h),scale=w/cam.w;
    ctx.save();ctx.fillStyle='#152235';ctx.fillRect(0,0,w,h);
    ctx.scale(scale,scale);ctx.translate(-cam.x,-cam.y);ctx.drawImage(backdrop,0,0);ctx.textAlign='center';
    for(const g of park.rings){
      ctx.strokeStyle='#ffdc70';ctx.lineWidth=8;ctx.beginPath();ctx.arc(g.x,g.y,g.r,0,2*Math.PI);ctx.stroke();
      ctx.font='bold 20px Georgia';ctx.fillStyle='#ffe7a6';ctx.fillText('25',g.x,g.y+7);
    }
    park.tickets.forEach((p,i)=>{if(s.ticketReady[i]<=s.elapsed)ticket(ctx,p);});
    if(!s.goldTaken&&s.elapsed>=20)ticket(ctx,park.golden,true);
    for(const b of s.barriers){circle(ctx,b.x,b.y,b.r+3,'#ffe0a4');circle(ctx,b.x,b.y,b.r,'#d47765');circle(ctx,b.x-5,b.y-5,6,'#ffbd8d');}
    for(const m of players){
      if(m.x<cam.x-40||m.x>cam.x+cam.w+40||m.y<cam.y-40||m.y>cam.y+cam.h+40)continue;
      const color=teamColors[m.team%8]??'#ace';
      circle(ctx,m.x,m.y,24,m.id===playerId?'#fff':color);
      circle(ctx,m.x,m.y,19,m.input.attract?'#b65a71':'#3e7392');drawCharacterToken(ctx,m,color);
      if(m.id===playerId){ctx.font='bold 15px system-ui';ctx.fillStyle='#fff';ctx.fillText('YOU',m.x,m.y-31);}
    }
    circle(ctx,s.ball.x,s.ball.y,16,'#a1c2d4');circle(ctx,s.ball.x-5,s.ball.y-5,7,'#eefcff');
    ctx.font='bold 20px system-ui';ctx.fillStyle='#fff1a0';
    for(const e of s.effects)ctx.fillText(e.text,e.x,e.y-23-(s.elapsed-e.at)*25);
    ctx.restore();if(me)miniMap(ctx,w,s,me,cam);
    return cam;
  };
}
