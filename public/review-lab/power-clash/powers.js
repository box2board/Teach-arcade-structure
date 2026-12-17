export const abilities = [
  { name: "Pulse", keys: ["E","J"], hint: "Launch a 14 HP energy bolt. Jump to dodge." },
  { name: "Shield", keys: ["R","K"], hint: "Block all hits for 3 seconds." },
  { name: "Nova", keys: ["T","L"], hint: "Release a 22 HP blast within 290 pixels after a short charge." }
];

export function resetPowers(p) {
  Object.assign(p,{correct:0,juice:25,used:[false,false,false],shield:0,burst:null,bolt:null});
}

export function reward(p) {
  p.correct=Math.min(5,p.correct+1);
  p.juice=25+15*p.correct;
  return abilities[p.correct-3]?.name;
}

export function activate(p,index) {
  if(!abilities[index] || p.correct<index+3 || p.used[index])return false;
  const x=p.x+p.w/2, y=p.y+p.h/2;
  if(index===0)p.bolt={x,y,face:p.face};
  if(index===1)p.shield=3;
  if(index===2)p.burst={x,y,time:0,hit:false};
  p.used[index]=true;
  return true;
}

export function tickPowers(p,other,dt,hit) {
  p.juice=Math.min(100,p.juice+2*dt);
  p.shield=Math.max(0,p.shield-dt);
  const dx=other.x+other.w/2,dy=other.y+other.h/2;
  const bolt=p.bolt;
  if(bolt){
    bolt.x+=bolt.face*650*dt;
    if(Math.abs(dx-bolt.x)<other.w/2+13 && Math.abs(dy-bolt.y)<other.h/2+13){
      p.bolt=null;
      hit(p,other,14,bolt.face,"Pulse");
    }else if(bolt.x < -20 || bolt.x>980)p.bolt=null;
  }
  const burst=p.burst;
  if(burst){
    burst.time+=dt;
    if(!burst.hit && burst.time>=.6){
      burst.hit=true;
      if(Math.hypot(dx-burst.x,dy-burst.y)<=290)hit(p,other,22,Math.sign(dx-burst.x)||p.face,"Nova");
    }
    if(burst.time>=1)p.burst=null;
  }
}

export function drawPowers(ctx,p) {
  if(!p.shield && !p.bolt && !p.burst)return;
  ctx.save();
  const ring=(x,y,r,color,alpha,width,fill)=>{
    ctx.globalAlpha=alpha;
    ctx.strokeStyle=ctx.fillStyle=ctx.shadowColor=color;
    ctx.shadowBlur=14;ctx.lineWidth=width;
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    if(fill)ctx.fill();else ctx.stroke();
  };
  if(p.shield){
    const x=p.x+p.w/2,y=p.y+p.h/2;
    ring(x,y,72,"#55ffcc",.16,0,true);
    ring(x,y,68,"#55ffcc",.8,3);
    ctx.beginPath();ctx.arc(x,y,75,-Math.PI/2,Math.PI*(2*p.shield/3-.5));ctx.stroke();
  }
  if(p.bolt){
    const {x,y,face}=p.bolt;
    for(let i=5;i>=0;i--)ring(x-i*10*face,y,15-i*2,p.color,1-i*.16,0,true);
    ring(x,y,8,"white",1,0,true);
  }
  if(p.burst){
    const {x,y,time}=p.burst;
    if(time<.6){
      ctx.setLineDash([9,7]);ring(x,y,290,"#ffcf52",.9,3);ctx.setLineDash([]);
      ring(x,y,290*(1-time/.6),"#ffe896",.8,5);
      ring(x,y,15+time*45,"#ffcf52",.8,0,true);
    }else{
      const f=(time-.6)/.4;
      ring(x,y,290,"#ffcf52",.32*(1-f),0,true);
      for(let i=0;i<3;i++)ring(x,y,Math.min(290,290*Math.sqrt(f)*(1.45-i*.3)),"#ffdf87",1-f,9-i*3);
    }
  }
  ctx.restore();
}
