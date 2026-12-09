import test from 'node:test';
import assert from 'node:assert/strict';
import * as boats from '../public/multiplayer/mini-games/multiplayer/bumper-boats/engine.js';

test('the nearest eligible boat wins a shared ticket and exact ties ignore roster order',()=>{
  function contest(reverse,x){
    const state=boats.create({players:[{id:'a'},{id:'b'}],now:1000,seed:31});
    Object.assign(state.boats[0],{x:177,y:315});
    Object.assign(state.boats[1],{x:223,y:315});
    if(reverse)state.boats.reverse();
    state.tickets=[{id:100,x,y:315,value:20,gold:true,lock:0}];
    boats.advance(state,1040,true);
    assert.equal(state.tickets.length,0);
    const paid=state.boats.filter(p=>p.score>0);
    assert.equal(paid.length,1);
    assert.equal(paid[0].score,20);
    return paid[0].id;
  }
  assert.equal(contest(false,202),'b');
  assert.equal(contest(true,202),'b');
  assert.equal(contest(false,200),contest(true,200));
});

test('checkpoint notices a spill and pickup even when the total score stays level',()=>{
  const state=boats.create({players:[{id:'a'},{id:'b'}],now:1000,seed:31});
  state.boats[0].score=10;
  const before=boats.checkpointKey(state);
  state.boats[0].score=0;
  state.boats[1].score=10;
  assert.notEqual(before,boats.checkpointKey(state));
});

test('a boosted rival spills shared tickets at the center and a repeated boost cannot apply twice',()=>{
  const state=boats.create({players:[{id:'a'},{id:'b'}],now:0,seed:31});
  state.tickets=[];
  Object.assign(state.boats[0],{x:436,y:315,vx:-155,angle:Math.PI});
  Object.assign(state.boats[1],{x:395,y:315,score:10});
  const packet={seq:1,x:-1,y:0,boost:true};
  assert.ok(boats.input(state,'a',packet,0,true).accepted);
  assert.equal(boats.input(state,'a',packet,0,true).accepted,false);
  boats.advance(state,400,true);
  const snapshot=boats.snapshot(state);
  assert.equal(snapshot.effects.filter(e=>e.text==='BOOST BUMP').length,1);
  assert.equal(snapshot.effects.filter(e=>e.text==='TICKETS SPILLED −10').length,1);
  assert.ok(snapshot.tickets.length>0);
  const held=snapshot.boats.reduce((total,boat)=>total+boat.score,0);
  assert.equal(snapshot.tickets.reduce((total,ticket)=>total+ticket.value,held),10);
  assert.ok(snapshot.boats.every(boat=>boat.status==='playing'));
});
