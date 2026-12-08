import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSteeringSampler} from '../public/multiplayer/lib/steering-samples.js';
import {createMiniMotion} from '../public/multiplayer/lib/mini-motion.js';

test('held steering refreshes, while changed direction, stop, and boost send immediately',()=>{
  const sample=createSteeringSampler();
  const right={x:1,y:0},left={x:-1,y:0},stop={x:0,y:0};
  const send=(dir,now,boost=false)=>sample(dir,{now,acknowledged:true,boost});
  assert.equal(send(right,0),true);
  assert.equal(send(right,100),false);
  assert.equal(send(right,220),true);
  assert.equal(send(left,225),true);
  assert.equal(send(stop,230),true);
  assert.equal(send(stop,240),false);
  assert.equal(send(stop,250,true),true);
});

test('the local pose responds to input before a new authoritative snapshot',()=>{
  const motion=createMiniMotion();
  const players=[{id:'first',x:0,y:0},{id:'second',x:0,y:0}];
  motion.receive(0);
  motion.draw(players,0,'first',{x:0,y:0},300);
  const [first,second]=motion.draw(players,16,'first',{x:1,y:0},300);
  assert.ok(first.x>0);
  assert.equal(second.x,0);
  assert.equal(players[0].x,0);
});

test('a walking magnet stops on key release while the server still reports forward motion',()=>{
  const motion=createMiniMotion({predictWalking:true});
  const forward={x:1,y:0}, released={x:0,y:0};
  const moving={id:'fox',x:10,y:20,vx:300,vy:0,seq:0,input:forward};
  const draw=(time,direction,player=moving)=>motion.draw([player],time,'fox',direction,300)[0];
  draw(0,forward);
  const before=draw(16,forward);
  motion.sent(1,17);
  assert.equal(draw(32,released).x,before.x);
  assert.equal(draw(64,released,{...moving,x:24}).x,before.x);
  assert.ok(draw(80,{x:-1,y:0}).x<before.x);
});

test('a delayed walking correction cannot reverse held movement or move the camera in a burst',()=>{
  const motion=createMiniMotion({predictWalking:true});
  const input={x:1,y:0};
  let player={id:'fox',x:100,y:20,input,seq:1};
  let previous=100;
  for(let now=0;now<640;now+=16){
    if(now%160===0){
      player={...player,x:now<320 ? 100 : 100+now*.5};
      motion.receive(now,now/1000,[player]);
    }
    const [pose]=motion.draw([player],now,'fox',input,300);
    if(now)assert.ok(pose.x-previous>=3.59 && pose.x-previous<=6.01);
    previous=pose.x;
  }
});
