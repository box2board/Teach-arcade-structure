import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRemoteMotion} from '../public/multiplayer/lib/remote-motion.js';

test('30 players keep moving between irregular snapshots on a second client',()=>{
  const remote=createRemoteMotion();
  const updates=[0,280,620,890,1250,1570,1850,2210,2540,2870,3170,3530,3820];
  const players=Array.from({length:30},(_,i)=>({id:String(i),x:0,y:i*10,vx:240,vy:0}));
  let next=0;
  let previous;
  let sampled=0;
  let continuous=0;
  let largestStep=0;
  for(let now=0;now<=3950;now+=1000/60){
    while(next<updates.length&&updates[next]<=now){
      const time=updates[next++];
      remote.receive(time,time,players.map(player=>({...player,x:time*.24})));
    }
    const position=remote.at(now);
    const xs=players.map(player=>position(player).x);
    if(now>=1000){
      for(let i=0;i<xs.length;i++){
        const step=xs[i]-previous[i];
        assert.ok(step>=-1e-8,'motion should not reverse during steady steering');
        continuous+=Number(step>.1);
        largestStep=Math.max(largestStep,step);
        sampled++;
      }
    }
    previous=xs;
  }
  assert.ok(continuous/sampled>.99);
  assert.ok(largestStep<6,'a 240-unit/sec player should move about 4 units per frame');
});

test('stale snapshots cannot rewind motion and prediction is bounded during an outage',()=>{
  const remote=createRemoteMotion();
  const player={id:'fox',x:0,y:0,vx:300,vy:0};
  remote.receive(100,110,[player]);
  remote.receive(200,215,[{...player,x:30}]);
  remote.receive(150,230,[{...player,x:15}]);
  assert.equal(remote.at(1000)(player).x,63);
  assert.equal(remote.at(1020)(player,false).x,30);
  remote.reset();
  assert.equal(remote.at(1030)(player),null);
});

test('a recovering arena drops stale playback after the feed catches up',()=>{
  const remote=createRemoteMotion();
  const sample=(time,x)=>remote.receive(time,time,[{id:'fox',x,y:0,vx:0,vy:0}]);
  sample(0,0);
  remote.at(0)({id:'fox'});
  for(let t=16;t<=1800;t+=16)remote.at(t);
  for(let t=1500;t<=1800;t+=50)sample(t,200);
  assert.equal(remote.at(1810)({id:'fox'}).x,200);
});
