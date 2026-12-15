// Bundled for a single preview instance. All room state expires in memory.
const sets=SETS, html=HTML;
const rooms=new Map(), now=Date.now;
function phase(r,name,ms){
  r.phase=name;r.end=now()+ms;r.last=0;
  for(const p of r.players){p.keys='';p.tap=''}
}
function round(r){
  r.round++;
  for(const p of r.players) Object.assign(p,{hp:100,x:p.id===1?245:655,y:326,vx:0,vy:0,face:p.id===1?1:-1,
    attack:0,attackKind:'',hitFlash:0,invuln:0,cd:0,dash:0,score:0,idx:0,shield:0,boost:false,feedback:''});
  r.questions=Array.from({length:3},()=>{
    if(!r.deck.length){
      r.deck=sets[r.set].qs.slice();
      for(let i=r.deck.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[r.deck[i],r.deck[j]]=[r.deck[j],r.deck[i]]}
    }
    return r.deck.pop()
  });
  phase(r,'quiz',60000)
}
function finish(r){
  const [a,b]=r.players;
  r.winner=a.hp===b.hp?0:a.hp>b.hp?1:2;
  for(const p of r.players){
    p.streak=p.id===r.winner?p.streak+1:0;
    if(r.winner&&p.id!==r.winner)p.lives--;
    p.redeemed=p.streak===3;
    if(p.redeemed){p.streak=0;p.lives=Math.min(r.limit,p.lives+1)}
    p.ready=false
  }
  phase(r,r.players.some(p=>!p.lives)?'final':'result',120000)
}
function fight(r,dt){
  const [a,b]=r.players;
  for(const p of r.players){
    for(const k of ['cd','attack','hitFlash','invuln','dash'])p[k]=Math.max(0,p[k]-dt);
    const held=p.keys+p.tap;
    if(p.tap.includes('w')&&p.y>=326)p.vy=-700;
    if(p.tap.includes('q')&&!p.dash){
      p.dash=p.score>=2?.8:1.6;p.invuln=.14;p.vx=p.face*540
    }else if(p.hitFlash<=.08&&p.invuln<=.25&&p.dash< (p.score>=2?.66:1.46)){
      const direction=Number(held.includes('d'))-Number(held.includes('a'));
      p.vx=direction?direction*245:p.vx*Math.pow(.0008,dt)
    }
    p.x=Math.max(26,Math.min(876,p.x+p.vx*dt));p.y=Math.min(326,p.y+p.vy*dt);
    p.vy=p.y===326?0:p.vy+1900*dt
  }
  if(Math.abs(a.y-b.y)<85&&Math.abs(a.x-b.x)<52){
    const left=a.x<=b.x?a:b,right=left===a?b:a;
    left.x=Math.max(26,Math.min(824,(a.x+b.x-52)/2));right.x=left.x+52
  }
  for(const p of r.players){
    const o=p===a?b:a;p.face=p.x<o.x?1:-1;
    const held=p.keys+p.tap;p.tap='';
    const kick=held.includes('g');
    if(p.cd||(!kick&&!held.includes('f')))continue;
    p.attackKind=kick?'kick':'punch';p.attack=kick?.3:.2;p.cd=kick?.4:.26;
    if(o.invuln||Math.abs(p.x-o.x)>=(kick?105:88)||Math.abs(p.y-o.y)>=(kick?90:68))continue;
    const damage=(kick?14:9)+(p.boost?8:0),blocked=Math.min(damage,o.shield);
    p.boost=false;o.shield-=blocked;o.hp=Math.max(0,o.hp-damage+blocked);
    o.vx=p.face*(kick?430:310);o.vy=kick?-225:-125;o.invuln=.38;o.hitFlash=.18
  }
}
function tick(r){
  let t=now();
  if(t>r.expires||r.players.some(p=>!p.ws&&t-p.left>45000)){
    clearInterval(r.loop);rooms.delete(r.code);
    for(const p of r.players)p.ws?.close(4000,'Room expired');return
  }
  if(r.players.some(p=>!p.ws)){
    r.end+=t-r.prev;r.prev=t;return
  }
  let dt=Math.min(.05,(t-r.prev)/1000);r.prev=t;
  if(r.phase==='quiz'&&(t>=r.end||r.players.every(p=>p.idx===3))){
    for(const p of r.players){p.shield=p.score?10:0;p.boost=p.score===3}
    phase(r,'count',4000)
  }else if(r.phase==='count'&&t>=r.end)phase(r,'fight',45000);
  else if(r.phase==='fight'){
    fight(r,dt);
    if(t>=r.end||r.players.some(p=>!p.hp))finish(r)
  }
  if(t-r.last<(r.phase==='fight'?32:350))return;
  r.last=t;
  const players=r.players.map(({ws,token,keys,tap,feedback,left,...rest})=>r.phase==='quiz'?{id:rest.id,lives:rest.lives,idx:rest.idx}:rest);
  for(const p of r.players){
    const q=r.phase==='quiz'&&r.questions[p.idx];
    if(p.ws.getBufferedAmount()<32768)p.ws.send(JSON.stringify({code:r.code,id:p.id,round:r.round,phase:r.phase,sec:Math.max(0,Math.ceil((r.end-t)/1000)),
      title:sets[r.set].title,players,score:p.score,feedback:p.feedback,question:q&&{q:q.q,a:q.a},winner:r.winner}))
  }
}
function receive(ws,m){
  if(!m||typeof m!=='object')return;
  let {r,p}=ws.data;
  if(!p){
    const fail=error=>ws.send(JSON.stringify({error}));
    if(m.create){
      if(rooms.size>=50||!Number.isInteger(m.set)||!sets[m.set]||![1,2,3,5].includes(m.lives))return fail('Room unavailable');
      let code;do{code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)}while(rooms.has(code));
      r={code,set:m.set,limit:m.lives,players:[],round:0,deck:[],prev:now(),expires:now()+1800000};
      rooms.set(code,r);phase(r,'waiting',1800000);r.loop=setInterval(()=>tick(r),16)
    }else r=rooms.get(m.code);
    if(!r)return fail('Room not found. Check the code.');
    p=r.players.find(x=>x.token===m.token&&!x.ws);
    if(!p){
      if(r.players.length===2)return fail('Both seats are taken.');
      p={id:r.players.length+1,token:crypto.randomUUID(),lives:r.limit,streak:0,ready:false};
      r.players.push(p)
    }
    ws.data={r,p};p.ws=ws;r.prev=now();r.last=0;
    ws.send(JSON.stringify({token:p.token,code:r.code}));
    if(r.phase==='waiting'&&r.players.length===2)phase(r,'ready',120000);
    return
  }
  if(r.players.some(x=>!x.ws)||m.round!==r.round||m.phase!==r.phase)return;
  if(['ready','result','final'].includes(r.phase)&&m.ready){
    p.ready=true;
    if(r.players.every(x=>x.ready)){
      if(r.phase==='final'){r.round=0;for(const x of r.players){x.lives=r.limit;x.streak=0}}
      round(r)
    }
  }else if(r.phase==='quiz'&&p.idx===m.idx&&p.idx<3&&now()<r.end&&Number.isInteger(m.answer)&&m.answer>=0&&m.answer<4){
    const q=r.questions[p.idx++],ok=m.answer===q.correct;
    if(ok)p.score++;
    p.feedback=ok?'Correct!':'Answer • '+q.a[q.correct]
  }else if(r.phase==='fight'&&typeof m.keys==='string'&&/^[adwqfg]{0,6}$/.test(m.keys)){
    for(const k of m.keys)if(!p.keys.includes(k)&&!p.tap.includes(k))p.tap+=k;
    p.keys=m.keys;return
  }
  r.last=0
}
Bun.serve({port:Bun.env.PORT||3000,fetch(req,server){
  const u=new URL(req.url);
  if(u.pathname==='/duel'&&new URL(req.headers.get('origin')||u.origin).host===u.host&&server.upgrade(req,{data:{}}))return;
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
},websocket:{maxPayloadLength:512,idleTimeout:90,
  message(ws,msg){try{receive(ws,JSON.parse(msg))}catch{ws.close(1008)}},
  close(ws){const {p,r}=ws.data;if(p&&p.ws===ws){p.ws=null;p.left=now();for(const x of r.players){x.keys=x.tap='';x.ws?.send('{"pause":true}')}}}
}})
