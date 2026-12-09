import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import WebSocket from 'ws';
import * as engine from '../public/multiplayer/mini-games/multiplayer/magnet-mayhem/engine.js';
import {tickets,golden} from '../public/multiplayer/mini-games/multiplayer/magnet-mayhem/fairgrounds.js';

test('contested tickets have one winner independent of roster order',()=>{
  for(const gold of [false,true]){
    const wins=[];
    for(const ids of [['a','b'],['b','a']]){
      const s=engine.create({players:ids.map(id=>({id})),now:1000,seed:123});
      s.elapsed=gold?20:0;
      const target=gold?golden:tickets[0];
      for(const p of s.magnets)Object.assign(p,target);
      engine.advance(s,1100,true);
      const paid=s.magnets.filter(p=>p.score>0);
      assert.equal(paid.length,1);
      assert.equal(paid[0].score,gold?15:3);
      wins.push(paid[0].id);
    }
    assert.equal(wins[0],wins[1]);
  }
});

test('one durable owner advances, broadcasts, recovers and settles unattended',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'midway-owner-')),origin='http://127.0.0.1:18401';
  const start=port=>spawn(process.execPath,['lib/multiplayer/serve.js'],{stdio:'ignore',env:{...process.env,
    PORT:String(port),MIDWAY_CONTINUOUS:'true',MIDWAY_DB:join(dir,'room.sqlite'),MIDWAY_REVIEW:'true',MULTIPLAYER_SERVICE_SECRET:''}});
  const ready=async()=>{for(let i=0;i<100;i++){try{if((await fetch(origin+'/health')).ok)return;}catch{}await delay(30);}throw Error('service startup');};
  let child=start(18401), ws, contender;
  const kill=async()=>{if(child.exitCode!==null||child.signalCode)return;const exit=once(child,'exit');child.kill('SIGKILL');await exit;};
  async function request(data,path='/api/mayhem',expected=200){
    const response=await fetch(origin+path,{method:'POST',body:JSON.stringify(data)});
    assert.equal(response.status,expected);return response.json();
  }
  try{
    await ready();
    const created=await request({action:'create',bank:'demo',game:'midway-mayhem',teams:2,rounds:1,magnetPilot:true},'/api/multiplayer',201);
    const code=created.state.code,host=created.token;
    const joinSeat=name=>({code,action:'join',name,joinId:crypto.randomUUID(),characterId:'fox'});
    const joinA=joinSeat('A'),a=await request(joinA,'/api/multiplayer'),b=await request(joinSeat('B'),'/api/multiplayer');
    await request({code,token:host,action:'start'},'/api/multiplayer');
    const read=async(token=host)=>(await request({action:'state',code,token})).state;
    const initial=await read(), since=initial.since;
    await request({code,token:'invalid',action:'state'},'/api/mayhem',403);
    ws=new WebSocket(origin.replace('http','ws')+'/api/arena-live',{origin});await once(ws,'open');
    ws.send(JSON.stringify({action:'subscribe',code,token:a.token,since}));
    const frame=()=>once(ws,'message').then(([raw])=>JSON.parse(raw));
    await frame();
    ws.send(JSON.stringify({action:'input',packet:{seq:3,x:1,y:0,attract:true,score:99999}}));
    let f=await frame();
    const fox=f=>f.minigame.magnets.find(p=>p.id===a.state.player.miniPlayerId);
    if(fox(f).seq<3)f=await frame();
    assert.equal(fox(f).seq,3);assert.ok(fox(f).score<99999);
    const state=await read(b.token);
    assert.equal(fox(state).seq,3);
    for(const seq of [3,2])await request({code,token:a.token,action:'mini-input',phase:'mini',since,
      packet:{seq,x:-1,y:0,attract:false}},'/api/mayhem',409);
    ws.terminate();
    const controller=new AbortController();
    const stream=await fetch(origin+'/api/mayhem',{method:'POST',signal:controller.signal,body:JSON.stringify({code,token:b.token,action:'arena-feed',since})});
    assert.ok((await stream.body.getReader().read()).value.length>0);controller.abort();
    await delay(1500);
    const stopped=fox(await read());await delay(220);
    assert.equal(fox(await read()).x,stopped.x);
    contender=start(18402);
    const exited=await Promise.race([once(contender,'exit').then(()=>true),delay(6000).then(()=>false)]);
    assert.ok(exited,'a second owner acquired the same file');assert.notEqual(contender.exitCode,0);
    await kill();child=start(18401);await ready();
    const restored=await read();assert.equal(restored.since,since);assert.equal(fox(restored).seq,3);
    assert.equal((await request(joinA,'/api/multiplayer')).token,a.token);
    // There are no HTTP readers or room sockets when the deadline passes.
    await delay(Math.max(0,initial.deadline-Date.now()+250));
    const final=await read();assert.equal(final.phase,'finished');
    await kill();child=start(18401);await ready();
    assert.deepEqual((await read()).teams,final.teams);
  }finally{ws?.terminate();contender?.kill();await kill();await rm(dir,{recursive:true,force:true});}
});
