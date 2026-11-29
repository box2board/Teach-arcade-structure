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
function buildBackdrop(doc){
  const layer=doc.createElement('canvas');layer.width=park.width;layer.height=park.height;
  const ctx=layer.getContext('2d');ctx.textAlign='center';
  for(const [i,d] of park.districts.entries()){
    const left=d.x-300,top=d.y-270;
    ctx.fillStyle=d.color;ctx.fillRect(left,top,600,540);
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
  for(const m of s.magnets)circle(ctx,m.x,m.y,13,teamColors[m.team%8]??'#aaa');
  circle(ctx,s.ball.x,s.ball.y,29,'#fff');
  circle(ctx,me.x,me.y,32,'#5dffc3');
  ctx.strokeStyle='#b1ffdf';ctx.lineWidth=1/scale;ctx.strokeRect(camera.x,camera.y,camera.w,camera.h);ctx.restore();
}
export function parkRenderer(doc){
  const backdrop=buildBackdrop(doc);
  return function draw(ctx,w,h,s,players,playerId){
    const me=players.find(m=>m.id===playerId);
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
