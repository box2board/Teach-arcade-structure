import * as park from './fairgrounds.js';
import {attendantsAt,prizeCrates} from './hazards.js';
import {drawCharacterToken} from '../../../lib/character-tokens.js';

const teamColors=['#ffca63','#63dec8','#ff8895','#ac9cff','#f4b3eb','#98db72','#ffaa70','#8ddcff'];
function circle(ctx,x,y,r,color){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function ticket(ctx,item,gold=false){
  ctx.save();ctx.translate(item.x,item.y);ctx.rotate(-.2);
  ctx.beginPath();
  ctx.moveTo(-18,-10);ctx.lineTo(18,-10);ctx.lineTo(18,-4);
  ctx.arc(18,0,4,-Math.PI/2,-3*Math.PI/2,true);
  ctx.lineTo(18,10);ctx.lineTo(-18,10);ctx.lineTo(-18,4);
  ctx.arc(-18,0,4,Math.PI/2,-Math.PI/2,true);ctx.closePath();
  ctx.fillStyle=gold?'#ffd45d':'#ffb296';ctx.fill();
  ctx.strokeStyle='#592b42';ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle='#ae685d';
  for(const x of [-10,10])for(const y of [-7,-2,3])ctx.fillRect(x,y,1,2);
  ctx.fillStyle='#50283c';ctx.font='bold 13px Georgia';ctx.fillText(gold?'15':'3',0,4);ctx.restore();
}
function marquee(ctx,g){
  ctx.save();ctx.translate(g.x,g.y);
  for(const [size,color] of [[.93,'#163c4a'],[.68,'#eec778'],[.60,'#286773'],[.36,'#e16c52'],[.24,'#ffe4a9']])circle(ctx,0,0,g.r*size,color);
  ctx.beginPath();ctx.arc(0,3,g.r-1,0,2*Math.PI);
  ctx.strokeStyle='#261914b5';ctx.lineWidth=15;ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,g.r-2,0,2*Math.PI);
  ctx.strokeStyle='#98602c';ctx.lineWidth=13;ctx.stroke();
  ctx.beginPath();ctx.arc(0,-1,g.r-2,0,2*Math.PI);
  ctx.strokeStyle='#edb155';ctx.lineWidth=9;ctx.stroke();
  for(let n=0;n<24;n++){
    const angle=n*Math.PI/12;
    circle(ctx,(g.r-3)*Math.cos(angle),(g.r-3)*Math.sin(angle),2.3,'#fff1a5');
  }
  ctx.fillStyle='#ffdb8c';ctx.beginPath();ctx.roundRect(-32,-g.r-10,64,17,7);ctx.fill();
  ctx.font='bold 10px system-ui';ctx.fillStyle='#4f2834';ctx.fillText(g.name||'25 TICKETS',0,-g.r+2);
  if(g.color){circle(ctx,0,0,g.r*.71,g.color);circle(ctx,0,0,g.r*.43,'#223243');ctx.fillStyle='#fff';ctx.font='bold 18px system-ui';ctx.fillText(g.team+1,0,6);}
  ctx.restore();
}
function steelBall(ctx,x,y){
  circle(ctx,x+2,y+5,15,'#09182299');
  const metal=ctx.createRadialGradient(x-6,y-8,1,x,y,16);
  for(const [stop,color] of [[0,'#ffffff'],[.34,'#d6f4ff'],[.49,'#829eb7'],[.5,'#263b58'],[.8,'#627e94'],[1,'#def9ff']])metal.addColorStop(stop,color);
  circle(ctx,x,y,16,'#e1f8ff');circle(ctx,x,y,14.5,metal);
  circle(ctx,x-5,y-8,3,'#fff');
}
function ballGuide(ctx,w,h,cam,ball){
  const dx=(ball.x-cam.x)/cam.w*w-w/2,dy=(ball.y-cam.y)/cam.h*h-h/2;
  if(Math.abs(dx)<=w/2 && Math.abs(dy)<=h/2)return;
  const t=Math.min((w/2-32)/Math.abs(dx),(h/2-30)/Math.abs(dy));
  ctx.save();ctx.translate(w/2+dx*t,h/2+dy*t);
  ctx.rotate(Math.atan2(dy,dx));ctx.beginPath();ctx.moveTo(23,0);
  ctx.lineTo(12,-7);ctx.lineTo(12,7);ctx.closePath();ctx.fillStyle='#d5efff';ctx.fill();
  ctx.rotate(-Math.atan2(dy,dx));ctx.scale(.8,.8);steelBall(ctx,0,0);ctx.restore();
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
  ctx.strokeStyle='#bf996d';ctx.strokeRect(502,-2,55,544);
  ctx.translate(76,350);ctx.scale(1.35,1.35);ctx.lineWidth=3;ctx.strokeStyle='#ffdc96';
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
function drawPrizeCrate(ctx,{x,y,r}){
  circle(ctx,x+2,y+5,r,'#24171c99');
  circle(ctx,x,y,r,'#532e31');
  circle(ctx,x,y-4,r-2,'#e4af62');
  circle(ctx,x,y-4,r-6,'#8b4937');
  ctx.fillStyle='#ffd397';
  ctx.font='19px Georgia';
  ctx.fillText('★',x,y+2);
}

function drawAttendant(ctx,{x,y,r,vx}){
  circle(ctx,x+3,y+5,r,'#20182399');
  circle(ctx,x,y,r,'#203449');
  circle(ctx,x,y,r-3,'#f4cd7b');
  for(const wheel of [-12,12])circle(ctx,x+wheel,y+11,5,'#29313d');
  ctx.fillStyle='#b97c4c';
  ctx.beginPath();ctx.roundRect(x-16,y+3,32,12,4);ctx.fill();
  // Gold cap and plum uniform distinguish attendants from student tokens.
  const facing=vx>=0?1:-1;
  ctx.fillStyle='#713856';
  ctx.beginPath();ctx.roundRect(x-12,y-2,24,13,5);ctx.fill();
  circle(ctx,x+facing*3,y-4,8,'#9c5940');
  circle(ctx,x+facing*2,y-9,8,'#ffdd83');
  ctx.fillStyle='#6a3747';ctx.fillRect(x+facing*2-9,y-7,18,2);
  ctx.font='bold 10px system-ui';ctx.fillStyle='#fff0be';
  ctx.fillText('ATTENDANT',x,y-27);
}

function buildBackdrop(doc,artwork,teamMode){
  const layer=doc.createElement('canvas');layer.width=park.width;layer.height=park.height;
  const ctx=layer.getContext('2d');ctx.textAlign='center';
  if(artwork)ctx.drawImage(artwork,0,0,park.width,park.height);
  for(const [i,d] of park.districts.entries()){
    const left=d.x-300,top=d.y-270;
    if(!artwork){
      paintDistrict(ctx,d,i,left,top);
      for(let n=0;n<60;n++)circle(ctx,left+18+(n*73)%564,top+24+(n*113)%490,2,'#ffffff30');
    }
    ctx.fillStyle='#1a2a39';ctx.fillRect(left+145,top+12,310,50);
    for(let j=0;j<12;j++){ctx.fillStyle=j%2?'#fee4a6':'#c86f71';ctx.fillRect(left+145+j*26,top+12,26,9);}
    ctx.font='bold 22px Georgia';ctx.fillStyle='#ffedbb';ctx.fillText(d.name,d.x,top+47);
    const rail=park.rails[i];ctx.fillStyle='#102b40';ctx.fillRect(rail.x-62,rail.y-15,124,30);
    ctx.fillStyle='#8edbd0';ctx.font='bold 18px system-ui';ctx.fillText(rail.dx>0?'›  ›  ›':'‹  ‹  ‹',rail.x,rail.y+6);
  }
  if(!teamMode)for(const ring of park.rings)marquee(ctx,ring);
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
  const artwork=doc.createElement('img');
  artwork.src=new URL('./fairgrounds-art.png',import.meta.url).href;
  const ready=artwork.decode().catch(()=>null);
  let backdrop, field;
  // The team camera is fixed. Rasterize the scenery and goal lights once
  // at display resolution. Goal flashes and all moving objects stay live.
  function drawField(ctx,arena,goals){
    const {width,height}=ctx.canvas;
    if(!field || field.width!==width || field.height!==height){
      field=doc.createElement('canvas');
      field.width=width;
      field.height=height;
      const layer=field.getContext('2d');
      layer.fillStyle='#152235';
      layer.fillRect(0,0,width,height);
      layer.setTransform(ctx.getTransform());
      layer.drawImage(backdrop,0,0,arena.width,arena.height);
      layer.textAlign='center';
      for(const goal of goals)marquee(layer,goal);
    }
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(field,0,0);
    ctx.restore();
  }
  let settled=false;
  ready.then(()=>{settled=true;});
  let spin=0, lastBall;
  let previous, visible, lastElapsed, received, duration;
  return function draw(ctx,w,h,s,players,playerId){
    const now=performance.now();
    if(lastElapsed!==s.elapsed){
      previous=lastElapsed!==undefined && s.elapsed>lastElapsed && s.elapsed-lastElapsed<=.6 ? visible : null;
      duration=Math.max(16,Math.min(220,(s.elapsed-lastElapsed)*1000||16));received=now;lastElapsed=s.elapsed;
    }
    const blend=Math.min(1,(now-received)/duration);
    function position(b,a){return a && Math.hypot(a.x-b.x,a.y-b.y)<180 ? {...b,x:a.x+(b.x-a.x)*blend,y:a.y+(b.y-a.y)*blend}:b;}
    const visualTime=previous?previous.time+(s.elapsed-previous.time)*blend:s.elapsed;
    visible={time:visualTime,ball:position(s.ball,previous?.ball),barriers:s.barriers.map((b,i)=>position(b,previous?.barriers[i]))};
    s={...s,ball:visible.ball,barriers:visible.barriers};
    const me=players.find(m=>m.id===playerId);
    const arena=s.arena;
    const scale=arena?Math.min(w/arena.width,h/arena.height):w/park.cameraFor(me,w/h).w;
    const cam=arena?{x:(arena.width-w/scale)/2,y:(arena.height-h/scale)/2,w:w/scale,h:h/scale}:park.cameraFor(me,w/h);
    if(!settled || (playerId && !me)){
      ctx.fillStyle='#152235';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#ffe4aa';ctx.font='bold 16px system-ui';ctx.textAlign='center';
      ctx.fillText('Loading fairgrounds…',w/2,h/2);
      return cam;
    }
    backdrop??=buildBackdrop(doc,artwork.naturalWidth>0?artwork:null,!!arena);
    ctx.save();
    if(!arena){ctx.fillStyle='#152235';ctx.fillRect(0,0,w,h);}
    ctx.scale(scale,scale);
    ctx.translate(-cam.x,-cam.y);
    if(arena)drawField(ctx,arena,s.teamGoals);
    else ctx.drawImage(backdrop,0,0);
    ctx.textAlign='center';
    if(arena)for(const goal of s.teamGoals){
      const hit=s.effects.find(e=>e.x===goal.x && e.y===goal.y);
      if(hit){
        const age=Math.max(0,visualTime-hit.at);
        ctx.save();ctx.globalAlpha=Math.max(0,1-age/1.3);ctx.strokeStyle=goal.color;ctx.lineWidth=5;
        ctx.beginPath();ctx.arc(goal.x,goal.y,goal.r+6+age*13,0,Math.PI*2);ctx.stroke();
        for(let i=0;i<12;i++){
          const angle=i*Math.PI/6;
          circle(ctx,goal.x+Math.cos(angle)*goal.r,goal.y+Math.sin(angle)*goal.r,4,goal.color);
        }
        ctx.restore();
      }
    }
    for(const m of players){
      if(!m.input.attract || Math.hypot(m.x-s.ball.x,m.y-s.ball.y)>=350)continue;
      ctx.save();ctx.strokeStyle='#93fff1aa';ctx.lineWidth=2;
      ctx.setLineDash([5,9]);ctx.lineDashOffset=-visualTime*24;
      ctx.beginPath();ctx.moveTo(s.ball.x,s.ball.y);ctx.lineTo(m.x,m.y);ctx.stroke();ctx.restore();
    }
    if(!arena)park.tickets.forEach((p,i)=>{if(s.ticketReady[i]<=s.elapsed)ticket(ctx,p);});
    if(!arena&&!s.goldTaken&&s.elapsed>=20)ticket(ctx,park.golden,true);
    for(const b of s.barriers){
      if(arena){
        ctx.save();ctx.translate(b.x,b.y);
        if(b.warning){
          ctx.setLineDash([5,5]);ctx.strokeStyle='#ffe598';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,b.r+4,0,Math.PI*2);ctx.stroke();
          ctx.fillStyle='#fff4cb';ctx.font='bold 15px system-ui';ctx.fillText(Math.max(1,Math.ceil(8-s.elapsed)),0,5);
        }else{
          circle(ctx,1,3,b.r+2,'#1d2938');circle(ctx,0,0,b.r,'#ffcb59');
          ctx.beginPath();ctx.arc(0,0,b.r-3,0,Math.PI*2);ctx.clip();ctx.rotate(visualTime*.85);
          ctx.fillStyle='#373440';for(let x=-32;x<=32;x+=12)ctx.fillRect(x,-22,5,44);
        }
        ctx.restore();continue;
      }
      circle(ctx,b.x,b.y+4,b.r+2,'#162534');
      circle(ctx,b.x,b.y,b.r,'#692f45');circle(ctx,b.x,b.y-3,b.r-2,'#e77b68');
      circle(ctx,b.x,b.y-4,b.r-6,'#993d54');circle(ctx,b.x,b.y-5,b.r-9,'#f4b189');
      circle(ctx,b.x-3,b.y-8,3,'#ffddae');
    }
    const inView=({x,y})=>x>=cam.x-40&&x<=cam.x+cam.w+40&&y>=cam.y-40&&y<=cam.y+cam.h+40;
    if(s.fairgroundHazards){
      for(const crate of prizeCrates)if(inView(crate))drawPrizeCrate(ctx,crate);
      for(const attendant of attendantsAt(visualTime))if(inView(attendant))drawAttendant(ctx,attendant);
    }
    for(const m of players){
      if(!inView(m))continue;
      const color=s.teamGoals?.[m.team]?.color??teamColors[m.team%8]??'#ace';
      if(m.id===playerId){
        ctx.save();ctx.lineWidth=2;ctx.strokeStyle=m.input.attract?'#91ffde':'#ffd393';
        for(let i=0;i<2;i++){
          const phase=(now/920+i*.5)%1;
          ctx.globalAlpha=.55*(m.input.attract?phase:1-phase);
          ctx.beginPath();ctx.arc(m.x,m.y,24+27*(m.input.attract?1-phase:phase),0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
      }
      circle(ctx,m.x,m.y,22,color);
      circle(ctx,m.x,m.y,19,m.input.attract?'#b65a71':'#3e7392');drawCharacterToken(ctx,m,color);
      ctx.save();ctx.translate(m.x,m.y);ctx.rotate(Math.atan2(s.ball.y-m.y,s.ball.x-m.x));ctx.translate(20,0);
      ctx.beginPath();ctx.moveTo(8,-6);ctx.lineTo(0,-6);ctx.arc(0,0,6,-Math.PI/2,-3*Math.PI/2,true);ctx.lineTo(8,6);
      ctx.strokeStyle='#182a40';ctx.lineWidth=8;ctx.stroke();ctx.strokeStyle='#e94e51';ctx.lineWidth=5;ctx.stroke();
      ctx.beginPath();ctx.moveTo(-2,5.6);ctx.lineTo(8,6);ctx.strokeStyle='#64b9e3';ctx.stroke();
      ctx.fillStyle=m.input.attract?'#acfaff':'#fff2d6';ctx.fillRect(4,-8.5,4,5);ctx.fillRect(4,3.5,4,5);ctx.restore();
      if(m.id===playerId){ctx.font='bold 10px system-ui';ctx.fillStyle='#fff';ctx.fillText(m.input.attract?'YOU · PULL':'YOU · PUSH',m.x,m.y-31);}
    }
    ctx.save();ctx.translate(s.ball.x,s.ball.y);ctx.scale(1.3,1.3);steelBall(ctx,0,0);
    if(lastBall && s.gates===lastBall.gates)spin+=Math.hypot(s.ball.x-lastBall.x,s.ball.y-lastBall.y)/16;
    lastBall={x:s.ball.x,y:s.ball.y,gates:s.gates};
    ctx.strokeStyle='#375a7199';ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(0,0,4+3*Math.sin(spin),12,spin*.45,0,Math.PI*2);ctx.stroke();ctx.restore();
    ctx.font='bold 20px system-ui';ctx.fillStyle='#fff1a0';
    for(const e of s.effects)ctx.fillText(e.text,e.x,e.y-23-(s.elapsed-e.at)*25);
    ctx.restore();if(me&&!arena){miniMap(ctx,w,s,me,cam);ballGuide(ctx,w,h,cam,s.ball);}
    return cam;
  };
}
