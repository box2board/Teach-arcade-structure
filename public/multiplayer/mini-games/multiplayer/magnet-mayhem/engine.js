import * as park from './fairgrounds.js';
import {attendantsAt,keepPlayerOutsideCrates,prizeCrates} from './hazards.js';
import {advanceBall,barriersAt,clamp,createGate,gateContains,resolveBarriers,updateGate} from '../../../../mini-games/games/magnet-mayhem/core.js';
// Shared carnival magnet table. The server alone advances the ball and awards tickets.
export const id='magnet-mayhem';
export const durationMs=40000;
export const capacity=64;
const STEP=1/30;
const TAU=Math.PI*2;
function random(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;}
const nextGate=s=>{s.gate=createGate(()=>random(s),s.ball,s.gates);};
export function create({players=[],teams,now,seed=1}){
  if(!players.length||players.length>capacity||new Set(players.map(p=>p.id)).size!==players.length)throw new RangeError('Magnet Mayhem needs 1–64 distinct players.');
  const s={phase:'playing',elapsed:0,tickAt:now,seed:seed>>>0||1,gate:null,gates:0,
    ball:{x:300,y:325,vx:0,vy:0},magnets:players.map((p,i)=>({id:p.id,name:p.name,characterId:p.characterId,team:p.team,
      x:300+Math.cos(i*TAU/players.length)*Math.min(220,90+players.length*3),
      y:325+Math.sin(i*TAU/players.length)*Math.min(220,90+players.length*3),
      input:{x:0,y:0,attract:false},seq:-1,score:0})),effects:[]};
  s.park = true;
  s.fairgroundHazards = true;
  s.ball.x=park.width/2; s.ball.y=park.height/2;
  s.ticketReady=park.tickets.map(()=>0);
  s.goldTaken=false;
  s.magnets.forEach((m,i)=>Object.assign(m,park.spawn(i,players.length)));
  s.gate=park.rings[0];
  if(teams?.length){
    const scale=Math.min(2.2,Math.sqrt(Math.max(10,players.length)/10));
    s.arena={width:Math.round(840*scale),height:Math.round(560*scale)};
    const goalRadius=200*scale;
    const cx=s.arena.width/2,cy=s.arena.height/2;
    s.goalHistory=[];
    s.teamGoals=teams.map(({name,color},team)=>{
      const angle=TAU*team/teams.length-Math.PI/2;
      return {team,name,color,x:cx+goalRadius*Math.cos(angle),y:cy+goalRadius*Math.sin(angle),r:42,tickets:0};
    });
    s.magnets.forEach((m,i)=>{
      // Stagger large kickoffs across concentric lanes around the shared ball.
      const lanes=Math.ceil(players.length/24);
      const lane=i%lanes;
      const count=Math.ceil((players.length-lane)/lanes);
      const angle=TAU*(Math.floor(i/lanes)+lane/lanes)/count;
      const radius=110*scale+lane*64;
      Object.assign(m,{x:cx+radius*Math.cos(angle),y:cy+radius*Math.sin(angle)});
    });
    Object.assign(s.ball,{x:cx,y:cy});
    s.gate=s.teamGoals[0];s.fairgroundHazards=false;
  }
  return s;
}
function award(s,player,points,x,y){
  player.score+=points;
  s.effects.push({x,y,text:'+'+points,at:s.elapsed});
}
function teamBumpers(s){
  if(s.elapsed<5)return [];
  const t=Math.max(0,s.elapsed-8);
  return [-1,1].map(side=>({
    x:s.arena.width/2+side*95,
    y:s.arena.height/2+side*(43+36*Math.sin(t*1.5)),
    vy:t>0?side*54*Math.cos(t*1.5):0,r:19,warning:s.elapsed<8
  }));
}
function teamStep(s){
  const {width,height}=s.arena;
  for(const m of s.magnets){
    const length=Math.max(1,Math.hypot(m.input.x,m.input.y));
    const x=m.x,y=m.y;
    m.x=clamp(x+park.speed*STEP*m.input.x/length,26,width-26);
    m.y=clamp(y+park.speed*STEP*m.input.y/length,26,height-26);
    m.vx=(m.x-x)/STEP;m.vy=(m.y-y)/STEP;
  }
  const ball=s.ball;
  const nearby=s.magnets.filter(m=>Math.hypot(m.x-ball.x,m.y-ball.y)<350);
  advanceBall(ball,nearby,STEP,s.elapsed,[['x',26,width-26],['y',26,height-26]]);
  for(const bumper of teamBumpers(s)){
    if(bumper.warning)continue;
    ball.vy-=bumper.vy;
    resolveBarriers(ball,[bumper]);
    ball.vy+=bumper.vy;
  }
  const goal=s.teamGoals.find(g=>gateContains(ball,g));
  if(goal){
    goal.tickets+=25;s.gates++;
    (s.goalHistory??=[]).push(goal.team);
    s.effects.push({x:goal.x,y:goal.y,text:goal.name+' +25',at:s.elapsed});
    Object.assign(ball,{x:width/2,y:height/2,vx:0,vy:0});
  }
}
function parkStep(s){
  for(const m of s.magnets){
    const x=m.x,y=m.y;
    const length=Math.max(1,Math.hypot(m.input.x,m.input.y));
    m.x=clamp(m.x+m.input.x/length*park.speed*STEP,26,park.width-26);
    m.y=clamp(m.y+m.input.y/length*park.speed*STEP,26,park.height-26);
    if(s.fairgroundHazards)keepPlayerOutsideCrates(m);
    m.vx=(m.x-x)/STEP;m.vy=(m.y-y)/STEP;
  }
  function distanceSquared(a,b){
    return (a.x-b.x)**2+(a.y-b.y)**2;
  }
  // Resolve exact distance ties with the round seed, public ID, and item
  // coordinates. Joining earlier never wins a tie by array position.
  function tieRank(player,item){
    let rank=(s.seed^Math.round(item.x*31+item.y*37))>>>0;
    for(const char of player.id)rank=Math.imul(rank^char.charCodeAt(0),16777619)>>>0;
    return rank;
  }
  function winsTie(player,winner,item){
    const rank=tieRank(player,item),previous=tieRank(winner,item);
    return rank<previous || (rank===previous && player.id<winner.id);
  }
  function nearest(item,radius=Infinity,players=s.magnets){
    let winner;
    let best=radius**2;
    for(const player of players){
      const distance=distanceSquared(player,item);
      if(distance<best || (winner && distance===best && winsTie(player,winner,item))){
        best=distance;
        winner=player;
      }
    }
    return winner;
  }
  park.tickets.forEach((item,i)=>{
    if(s.ticketReady[i]>s.elapsed)return;
    const player=nearest(item,30);
    if(player){
      award(s,player,3,item.x,item.y);
      s.ticketReady[i]=s.elapsed+8;
    }
  });
  if(!s.goldTaken && s.elapsed>=20){
    const player=nearest(park.golden,34);
    if(player){
      s.goldTaken=true; award(s,player,15,park.golden.x,park.golden.y);
    }
  }
  const b=s.ball;
  const nearby=s.magnets.filter(m=>distanceSquared(m,b)<350**2);
  for(const rail of park.rails){
    if(Math.abs(b.x-rail.x)<62 && Math.abs(b.y-rail.y)<20)b.vx+=rail.dx*650*STEP;
  }
  for(const m of nearby)if(m.input.attract)m.lastPullAt=s.elapsed;
  advanceBall(b,nearby,STEP,s.elapsed,park.bounds);
  resolveBarriers(b,park.bumpers(s.elapsed));
  if(s.fairgroundHazards){
    resolveBarriers(b,prizeCrates);
    for(const attendant of attendantsAt(s.elapsed)){
      // Reflect against the attendant's rolling cart in its moving frame.
      b.vx-=attendant.vx;
      const hit=resolveBarriers(b,[attendant]);
      b.vx+=attendant.vx;
      if(hit){
        const scale=Math.max(1,Math.hypot(b.vx,b.vy)/390);
        b.vx/=scale;
        b.vy/=scale;
      }
    }
  }
  const ring=park.rings.find(r=>gateContains(b,r));
  if(ring){
    const active=nearby.filter(m=>m.input.attract);
    const scorer=nearest(b,350,active.length?active:s.magnets.filter(m=>s.elapsed-m.lastPullAt<=0.5));
    if(scorer){
      scorer.score+=25;
      s.effects.push({x:b.x,y:b.y,text:scorer.name+' +25',at:s.elapsed});
    }
    for(const m of s.magnets)delete m.lastPullAt;
    s.gates++;
    const district=park.districts[(s.gates+s.seed)%park.districts.length];
    Object.assign(b,{x:district.x,y:district.y,vx:0,vy:0});
  }
}
function step(s){
  for(const magnet of s.magnets){
    if(magnet.controlUntil!==undefined&&s.tickAt>=magnet.controlUntil){
      magnet.input={x:0,y:0,attract:false};
      delete magnet.controlUntil;
    }
  }
  s.elapsed+=STEP;
  if(s.teamGoals)teamStep(s);
  else if(s.park)parkStep(s);
  else legacyStep(s);
  s.effects=s.effects.filter(e=>s.elapsed-e.at<1.3);
  if(s.elapsed>=40){s.elapsed=40;s.phase='finished';}
}
function legacyStep(s){
  for(const m of s.magnets){
    m.x=clamp(m.x+m.input.x*220*STEP,34,566);
    m.y=clamp(m.y+m.input.y*220*STEP,74,586);
  }
  const b=s.ball;
  advanceBall(b,s.magnets.map(m=>({x:m.x,y:m.y,attract:m.input.attract})),STEP,s.elapsed);
  // Recover rooms created by the previous build, which left gate null.
  if(!s.gate)nextGate(s);
  const g=s.gate;
  updateGate(g,s.elapsed,s.gates);
  if(gateContains(b,g)){
    const nearest=[...s.magnets].sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y))[0];
    nearest.score+=25;s.gates++;
    s.effects.push({x:b.x,y:b.y,text:nearest.name+' +25',at:s.elapsed});
    nextGate(s);
  }
  const barriers=barriersAt(s.elapsed);
  resolveBarriers(b,barriers);
}
export function advance(saved,now,inPlace=false){
  const s=inPlace?saved:structuredClone(saved);
  while(s.phase==='playing'&&s.tickAt+1000/30<=now){s.tickAt+=1000/30;step(s);}
  return s;
}
export function input(saved,playerId,packet,now=saved.tickAt,inPlace=false){
  const s=inPlace?saved:structuredClone(saved),m=s.magnets.find(p=>p.id===playerId);
  if(s.phase!=='playing'||!m||!packet||!Number.isSafeInteger(packet.seq)||packet.seq<=m.seq||
    !Number.isFinite(packet.x)||!Number.isFinite(packet.y)||Math.abs(packet.x)>1||Math.abs(packet.y)>1||typeof packet.attract!=='boolean')return {accepted:false,state:s};
  m.seq=packet.seq;m.input={x:packet.x,y:packet.y,attract:packet.attract};
  if(packet.lease===true)m.controlUntil=now+1200;
  else delete m.controlUntil;
  return {accepted:true,state:s};
}
export function snapshot(s){return s?{phase:s.phase,elapsed:s.elapsed,ball:s.ball,gate:s.gate,park:s.park===true,fairgroundHazards:s.fairgroundHazards===true,ticketReady:s.ticketReady,goldTaken:s.goldTaken,arena:s.arena,goalHistory:s.goalHistory,teamGoals:s.teamGoals,barriers:s.teamGoals?teamBumpers(s):s.park?park.bumpers(s.elapsed):barriersAt(s.elapsed),gates:s.gates,
  magnets:s.magnets.map(({id,name,characterId,team,x,y,vx,vy,seq,score,input})=>({id,name,characterId,team,x,y,vx,vy,seq,score,input})),effects:s.effects}:null;}
export const checkpointKey=state=>state.teamGoals?state.gates:state.magnets.reduce((points,p)=>points+p.score,0);
export function finished(s){return s?.phase==='finished';}
export function results(s){return s.magnets.map(p=>({playerId:p.id,score:p.score}));}
