// Local room-service benchmark. Every seat has an independently authenticated
// HTTP stream (or WebSocket) and sends its own sequenced controls over the wire.
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import WebSocket from 'ws';

const base='http://127.0.0.1:18397';
const game=process.env.BENCH_GAME||'magnet-mayhem';
assert.ok(['magnet-mayhem','bumper-boats'].includes(game));
const actors=snapshot=>game==='bumper-boats'?snapshot.boats:snapshot.magnets;
const duration=Number(process.env.BENCH_MS||3000);
const sizes=(process.env.BENCH_SEATS||'2,10,20,30,40,64,30+30').split(',');
const modes=(process.env.BENCH_MODES||'legacy,continuous').split(',');
const percentile=(values,p)=>values.length?Number([...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1].toFixed(2)):null;
const distribution=v=>[.5,.95,.99].map(p=>percentile(v,p));
const probe=`
import {DatabaseSync} from 'node:sqlite';
import {subscribe} from 'node:diagnostics_channel';
const step=[];subscribe('teacharcade.arena.advance',ms=>step.push(ms));
import {ServerResponse} from 'node:http';
let wire=0;const write=ServerResponse.prototype.write;
ServerResponse.prototype.write=function(chunk,...args){wire+=Buffer.byteLength(chunk);return write.call(this,chunk,...args);};
const orig=DatabaseSync.prototype.prepare;let reads=0,writes=0;
DatabaseSync.prototype.prepare=function(...args){
 const stmt=orig.apply(this,args);
 for(const key of ['get','all','run']){
 const op=stmt[key];stmt[key]=function(...a){if(key==='run')writes++;else reads++;return op.apply(this,a);};
 }return stmt;
};
process.on('message',()=>process.send({reads,writes,wire,step:step.splice(0),cpu:process.cpuUsage(),rss:process.memoryUsage().rss}));`;
async function post(path,data){
  const res=await fetch(base+path,{method:'POST',body:JSON.stringify(data)});
  const result=await res.json();assert.ok(res.ok,result.error);return result;
}
async function classroom(n){
  const lobby=input=>post('/api/multiplayer',input);
  const created=await lobby({action:'create',game:'midway-mayhem',bank:'demo',teams:Math.min(4,n),rounds:1,reviewGame:game});
  const code=created.state.code,seats=[];
  for(let i=0;i<n;i++){
    const join={code,action:'join',name:'Seat'+i,characterId:'fox',joinId:crypto.randomUUID()};
    const r=await lobby(join);seats.push({token:r.token,id:r.state.player.miniPlayerId,join});
  }
  await lobby({code,action:'start',token:created.token});
  const host={token:created.token};
  const {state}=await post('/api/mayhem',{code,...host,action:'state'});
  assert.equal(actors(state.minigame).length,n);
  return {code,seats,host,since:state.since,deadline:state.deadline,initialScores:state.teams.map(t=>t.score)};
}
async function run(mode,groups){
  const child=fork('lib/multiplayer/serve.js',[],{silent:true,execArgv:['--import','data:text/javascript,'+encodeURIComponent(probe)],
    env:{...process.env,PORT:'18397',MIDWAY_CONTINUOUS:String(mode!=='legacy'),MIDWAY_CONTINUOUS_BOATS:'true',MIDWAY_DB:':memory:',MIDWAY_REVIEW:'true',MULTIPLAYER_SERVICE_SECRET:''}});
  const stop=new AbortController(),sockets=[];
  const metrics=async()=>{const msg=once(child,'message');child.send('metrics');return (await msg)[0];};
  try{
    let up=false;for(let i=0;i<100&&!up;i++){try{up=(await fetch(base+'/health')).ok;}catch{await wait(25);}}
    assert.ok(up,'room service did not start');
    const rooms=await Promise.all(groups.map(classroom));
    const views=[],latency=[],gaps=[];
    let bytes=0,frames=0,collect=false;
    async function observe(room,seat,index){
      let last;const seen=new Set(room.seats.map(s=>s.id));
      function receive(line){
        const f=JSON.parse(line);
        assert.ok(actors(f.minigame).every(p=>seen.has(p.id)));
        assert.ok(!line.includes(seat.token));
        if(collect){const t=performance.now();if(last!==undefined)gaps.push(t-last);last=t;bytes+=Buffer.byteLength(line);frames++;}
      }
      if(mode==='mixed' && index%2){
        const ws=new WebSocket(base.replace('http','ws')+'/api/arena-live',{origin:base});sockets.push(ws);
        await once(ws,'open');
        ws.send(JSON.stringify({action:'subscribe',code:room.code,since:room.since,token:seat.token}));
        ws.on('message',buf=>receive(buf.toString()));
      }else{
        const res=await fetch(base+'/api/mayhem',{method:'POST',signal:stop.signal,
          body:JSON.stringify({action:'arena-feed',code:room.code,since:room.since,token:seat.token})});
        assert.ok(res.ok);const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
        views.push((async()=>{let buf='';for(;;){const r=await reader.read();if(r.done)break;
          const lines=(buf+r.value).split('\n');buf=lines.pop();for(const line of lines)receive(line);
        }})().catch(e=>{if(!stop.signal.aborted)throw e;}));
      }
    }
    await Promise.all(rooms.flatMap(r=>[...r.seats,r.host].map((s,i)=>observe(r,s,i))));
    const before=await metrics(),start=performance.now();collect=true;
    await Promise.all(rooms.flatMap(r=>r.seats.map(async(s,i)=>{
      let seq=0;await wait(i%20*7);
      while(performance.now()-start<duration){
        const at=performance.now();const {state}=await post('/api/mayhem',{code:r.code,token:s.token,since:r.since,
          phase:'mini',compactMini:true,action:'mini-input',packet:{seq:++seq,x:seq%6<3?1:-1,y:0,...(game==='bumper-boats'?{boost:seq%13===1}:{attract:seq%3===0}),lease:true}});
        assert.equal(actors(state.minigame).find(p=>p.id===s.id).seq,seq);
        latency.push(performance.now()-at);await wait(200);
      }
    })));
    const seconds=(performance.now()-start)/1000;collect=false;const after=await metrics();
    const finalScores=[];
    for(const r of rooms){
      const rejoined=await post('/api/multiplayer',r.seats[0].join);
      assert.equal(rejoined.token,r.seats[0].token);
      if(process.env.BENCH_FINISH==='true'){
        await wait(Math.max(0,r.deadline-Date.now()+500));
        const read=async token=>(await post('/api/mayhem',{action:'state',code:r.code,token})).state;
        const teacher=await read(r.host.token);
        assert.equal(teacher.phase,'finished');
        const scores=[...r.initialScores];
        const views=await Promise.all(r.seats.map(s=>read(s.token)));
        for(const state of views){
          assert.equal(state.phase,'finished');
          scores[state.player.team]+=state.player.lastAward;
          assert.deepEqual(state.teams,teacher.teams);
        }
        assert.ok(views.some(s=>s.player.lastAward>0),'no scoring interaction observed');
        assert.deepEqual(scores,teacher.teams.map(t=>t.score));
        assert.deepEqual((await read(r.host.token)).teams,teacher.teams);
        finalScores.push(scores);
      }
    }
    stop.abort();for(const s of sockets)s.close();await Promise.all(views);
    return {game,mode,...(finalScores.length?{finalScores}:{}),students:groups,seconds:+seconds.toFixed(2),inputs:latency.length,frames,
      frameHz:+(frames/seconds/groups.reduce((a,n)=>a+n+1,0)).toFixed(1),read:after.reads-before.reads,write:after.writes-before.writes,
      cpuMsPerSecond:Math.round((after.cpu.user+after.cpu.system-before.cpu.user-before.cpu.system)/1000/seconds),
      rssMiB:Math.round(after.rss/1048576),payloadKiBPerSecond:Math.round(bytes/1024/seconds),httpStreamWireKiBPerSecond:Math.round((after.wire-before.wire)/1024/seconds),
      advanceMs:distribution(after.step),inputAckMs:distribution(latency),updateGapMs:distribution(gaps)};
  }finally{stop.abort();for(const s of sockets)s.terminate();const exit=once(child,'exit');child.kill();await exit;}
}
for(const mode of modes)for(const size of sizes)console.log(JSON.stringify(await run(mode,size.split('+').map(Number))));
