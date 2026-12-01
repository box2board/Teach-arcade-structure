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
