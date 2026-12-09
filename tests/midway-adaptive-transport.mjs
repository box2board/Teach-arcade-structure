import test from 'node:test';
import assert from 'node:assert/strict';
import {openArenaFeed} from '../public/multiplayer/lib/arena-feed.js';

test('switches per viewer after live frames, falls back on stall and recovers in the same round', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  let clock=0, streams=0, closed=0, socket, httpHealthy=false;
  const advance=ms=>{clock+=ms;t.mock.timers.tick(ms);};
  const credentials={code:'123456',token:'seat'};
  const seen=[], messages=[];
  const feed=openArenaFeed(credentials,42,f=>seen.push(f.now),{
    now:()=>clock,
    http:()=>{streams++;return {fresh:()=>httpHealthy,stop:()=>closed++};},
    makeSocket:()=>socket={readyState:1,bufferedAmount:0,send:data=>messages.push(JSON.parse(data)),close(){}}
  });
  const frame=n=>socket.onmessage({data:JSON.stringify({now:n,minigame:{}})});
  assert.equal(socket,undefined);
  assert.equal(feed.fresh(),false);
  httpHealthy=true;
  assert.equal(feed.fresh(),true);
  feed.enableSocket();advance(2400);socket.onopen();
  assert.deepEqual(messages.shift(),{...credentials,since:42,action:'subscribe'});
  const packet={seq:3,x:1,y:0};
  assert.equal(feed.sendSteering(packet),false);
  frame(100);frame(166);
  assert.equal(closed,0);
  advance(66);frame(232);
  assert.equal(closed,1);
  assert.equal(feed.fresh(),true);
  assert.equal(feed.sendSteering(packet),true);
  assert.deepEqual(messages.shift(),{action:'input',packet});
  assert.equal(feed.sendSteering({...packet,boost:true}),false);
  httpHealthy=false;
  advance(401);
  assert.equal(streams,2);
  assert.equal(feed.sendSteering(packet),false);
  assert.equal(feed.fresh(),false);
  httpHealthy=true;
  assert.equal(feed.fresh(),true);
  advance(5000);
  socket.onopen();frame(6000);advance(66);frame(6066);
  assert.equal(closed,2);
  assert.deepEqual(seen,[232,6066]);
  feed.stop();advance(10000);
  assert.equal(streams,2);
});

test('a blocked socket leaves the existing HTTPS feed and polling available',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let connections=0, streams=0, healthy=false;
  const feed=openArenaFeed({},42,()=>{},{
    http:()=>{streams++;return {fresh:()=>healthy,stop(){}};},
    makeSocket:()=>{connections++;throw Error('blocked');}
  });
  feed.enableSocket();feed.enableSocket();
  assert.equal(feed.fresh(),false);
  healthy=true;assert.equal(feed.fresh(),true);
  assert.equal(streams,1);
  feed.stop();t.mock.timers.tick(10000);
  assert.equal(connections,1);
});
