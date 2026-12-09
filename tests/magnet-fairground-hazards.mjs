import assert from 'node:assert/strict';
import {create,advance,snapshot,results,input} from '../public/multiplayer/mini-games/multiplayer/magnet-mayhem/engine.js';
import {prizeCrates,attendantsAt} from '../public/multiplayer/mini-games/multiplayer/magnet-mayhem/hazards.js';

const newRoom=()=>create({players:[{id:'fox',characterId:'fox',team:0}],now:0});
const crate=prizeCrates[0];
let state=newRoom();
Object.assign(state.magnets[0],{x:crate.x-45,y:crate.y});
state=input(state,'fox',{x:1,y:0,attract:false,seq:0}).state;
Object.assign(state.ball,{x:crate.x+41,y:crate.y,vx:-260,vy:0});
let next=advance(state,34);
assert.ok(next.magnets[0].x<=crate.x-44);
assert.ok(next.ball.vx>0);
assert.ok(Math.hypot(next.ball.x-crate.x,next.ball.y-crate.y)>=crate.r+14-1e-9);

delete state.fairgroundHazards;
next=advance(state,34);
assert.ok(next.magnets[0].x>crate.x-44);
assert.ok(next.ball.vx<0);
assert.equal(snapshot(next).fairgroundHazards,false);

state=newRoom();
const attendant=attendantsAt(1/30)[0];
Object.assign(state.ball,{x:attendant.x+28,y:attendant.y,vx:0,vy:0});
next=advance(state,34);
assert.ok(next.ball.vx>0);
assert.ok(Math.hypot(next.ball.x-attendant.x,next.ball.y-attendant.y)>=attendant.r+14-1e-9);
assert.deepEqual(attendantsAt(snapshot(next).elapsed),attendantsAt(snapshot(advance(state,34)).elapsed));
assert.equal(snapshot(next).fairgroundHazards,true);
assert.deepEqual(results(next),[{playerId:'fox',score:0}]);
console.log('Passed crate collisions, attendant deflection, deterministic patrols, legacy rooms and student-only results.');

state=newRoom();
const move={x:0,y:1,seq:0,attract:true,lease:true};
state=input(state,'fox',move,0).state;
assert.equal(advance(state,500).magnets[0].input.attract,true);
assert.deepEqual(advance(state,1240).magnets[0].input,{x:0,y:0,attract:false});
