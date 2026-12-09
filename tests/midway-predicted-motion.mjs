import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createMiniMotion} from '../public/multiplayer/lib/mini-motion.js';
import {steerBoat} from '../public/multiplayer/mini-games/multiplayer/bumper-boats/engine.js';
import {booths,steerWalker} from '../public/multiplayer/mini-games/multiplayer/spotlight-sneak/engine.js';
import {createMovementPreview} from '../public/multiplayer/mini-games/multiplayer/rlgl/movement-preview.js';

test('a delayed RLGL snapshot holds the last drawn pose through a stalled read',()=>{
  const preview=createMovementPreview();
  const player={x:0,z:0,vx:0,vz:0,status:'racing',connected:true};
  const state={roundId:1,phase:'green',phaseId:1};
  let last=0;
  for(let now=0;now<=640;now+=16){
    const pose=preview.sample(player,state,{x:0,z:1},now,now);
    assert.ok(pose.z>=last);
    assert.ok(pose.z-last<.23);
    if(now>500)assert.equal(pose.z,last);
    last=pose.z;
  }
  assert.ok(last>2);
});

test('Spotlight prediction respects solid cover and boat steering preserves coasting momentum',()=>{
  const booth=booths[0];
  const player={id:'p',x:booth.x-16,y:booth.y+booth.h/2,vx:0,vy:0,walk:0,stun:0};
  const walk=createMiniMotion({advanceLocal:steerWalker});
  const boat={id:'p',x:300,y:145,vx:0,vy:0,angle:0,boost:0};
  const ride=createMiniMotion({advanceLocal:steerBoat});
  let lastBoat;
  for(let t=0;t<=320;t+=16){
    const [walker]=walk.draw([player],t,'p',{x:1,y:0},205);
    assert.ok(walker.x<=booth.x-15);
    const [pose]=ride.draw([boat],t,'p',{x:t<220?1:0,y:0},178);
    if(lastBoat && t>=220)assert.ok(pose.x>lastBoat.x);
    lastBoat=pose;
  }
  assert.ok(lastBoat.x>315);
  assert.equal(boat.x,300);
});

test('a remote walker reverses once and comes to rest during an outage',()=>{
  const motion=createMiniMotion({predictWalking:true});
  let p={id:'p',x:50,y:10,vx:300,vy:0};
  let last, held;
  for(let t=0;t<1200;t+=10){
    if(t===0 || t===260){
      if(t)p={...p,x:115,vx:-300};
      motion.receive(t,t/1000,[p]);
    }
    const [pose]=motion.draw([p],t,null,null,300);
    if(t>=260 && t<690)assert.ok(pose.x<last.x && last.x-pose.x<=3.76);
    if(t===850)held=pose.x;
    if(t>850)assert.ok(Math.abs(pose.x-held)<2,'outage drift');
    last=pose;
  }
});

test('a spectator sees an acknowledged walking reversal before the next physics snapshot',()=>{
  const motion=createMiniMotion({predictWalking:true});
  const player={id:'p',x:50,y:10,vx:300,vy:0,input:{x:1,y:0}};
  motion.receive(0,0,[player]);
  motion.draw([player],0,null,null,300);
  const before=motion.draw([player],16,null,null,300)[0];
  const reversed={...player,input:{x:-1,y:0}};
  motion.receive(17,0,[reversed]);
  const after=motion.draw([reversed],32,null,null,300)[0];
  assert.ok(after.x<before.x);
  const blocked={...reversed,x:after.x,vx:0};
  motion.receive(33,.033,[blocked]);
  assert.equal(motion.draw([blocked],48,null,null,300)[0].x,after.x);
});
