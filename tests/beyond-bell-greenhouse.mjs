import assert from 'node:assert/strict';
import {GREENHOUSE, PLANTING_BENCH, CROPS, initPlanter, plant, water} from '../public/dev/beyond-the-bell/greenhouse.js';
import {WORLD, initialState} from '../public/dev/beyond-the-bell/campus.js';
import {ZONES, zoneGeometry, initWorld} from '../public/dev/beyond-the-bell/world.js';
import {createRoomView} from '../public/dev/beyond-the-bell/room-view.js';
import {selectTarget} from '../public/dev/beyond-the-bell/polish.js';

const legacy=initWorld(initialState());
assert.deepEqual(legacy.planter,{crop:null,grown:false});
assert.deepEqual(initPlanter({crop:'expired',grown:true}),legacy.planter);
assert.equal(water(legacy),legacy);
assert.equal(plant(legacy,'unknown'),legacy);
for(const crop of CROPS){
  const fresh=plant(legacy,crop.id);
  assert.notEqual(fresh,legacy);
  assert.equal(plant(fresh,crop.id),fresh);
  assert.deepEqual(fresh.planter,{crop:crop.id,grown:false});
  const grown=water(fresh);
  assert.equal(water(grown),grown);
  assert.deepEqual(grown.planter,{crop:crop.id,grown:true});
  assert.deepEqual(initWorld(JSON.parse(JSON.stringify(grown))),grown);
  assert.deepEqual([grown.xp,grown.credits,grown.rep],[0,0,0]);
  const replacement=CROPS.find(item=>item.id!==crop.id);
  assert.deepEqual(plant(grown,replacement.id).planter,{crop:replacement.id,grown:false});
}

const geometry=zoneGeometry('outside');
const engine=createRoomView(WORLD,{w:960,h:540},ZONES);
const {x,y}=PLANTING_BENCH;
for(let xx=800;xx<=x;xx+=5)assert.equal(geometry.collides(xx,590),false);
assert.equal(geometry.collides(x+75,GREENHOUSE.y+GREENHOUSE.h-7),true);
for(let yy=590;yy>=y;yy-=4){
  assert.equal(geometry.collides(x,yy),false,'Door-to-bench approach at '+yy);
  engine.update({x,y:yy,zone:'outside'},1/60);
}
assert.equal(engine.room,GREENHOUSE);
assert.ok(engine.camera.zoom>2.2);
assert.equal(selectTarget(PLANTING_BENCH,ZONES.outside.objects,()=>false,geometry.walls),PLANTING_BENCH);
engine.update({x,y:550,zone:'outside'},1/60,{reduceMotion:true});
assert.equal(engine.room,undefined);
assert.ok(engine.camera.zoom<1.3);
console.log('Greenhouse walk, shared camera, reachable bench, crop choices and persisted stages passed.');
