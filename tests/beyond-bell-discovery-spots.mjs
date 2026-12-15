import assert from 'node:assert/strict';
import {rooms,initialState} from '../public/dev/beyond-the-bell/campus.js';
import {ZONES,initWorld,zoneGeometry} from '../public/dev/beyond-the-bell/world.js';
import {roomAt} from '../public/dev/beyond-the-bell/room-view.js';
import {selectTarget} from '../public/dev/beyond-the-bell/polish.js';
import {DISCOVERY_SPOTS,visitSpot,chooseAtSpot,currentSpotChoice} from '../public/dev/beyond-the-bell/discovery-spots.js';
const state=initWorld(initialState());
assert.equal(Object.keys(state.spotRecords).length,0);
let records=state.spotRecords;
const locations=['classroom','library','science','art','auditorium'];
for(const [index,spot] of DISCOVERY_SPOTS.entries()){
  const upper=spot.zone==='upper';
  const areas=upper?ZONES.upper.rooms:rooms;
  const walls=upper?zoneGeometry('upper').walls:[];
  const approach={x:spot.x,y:spot.y+14};
  assert.equal(roomAt(areas,approach)?.id,locations[index]);
  if(upper)assert.equal(zoneGeometry('upper').collides(approach.x,approach.y),false);
  assert.equal(selectTarget(approach,DISCOVERY_SPOTS.filter(item=>item.zone===spot.zone),()=>false,walls),spot);
  assert.equal(chooseAtSpot(records,spot.id,spot.options[0].id),records);
  records=visitSpot(records,spot.id);
  assert.equal(visitSpot(records,spot.id),records);
  assert.equal(chooseAtSpot(records,spot.id,'invalid'),records);
  for(const choice of spot.options){
    records=chooseAtSpot(records,spot.id,choice.id);
    assert.equal(currentSpotChoice(records,spot),choice);
  }
}
const saved=initWorld(JSON.parse(JSON.stringify({...state,spotRecords:records})));
assert.deepEqual(saved.spotRecords,records);
assert.equal(Object.keys(records).length,5);
assert.deepEqual([saved.xp,saved.credits,saved.chapter],[0,0,0]);
console.log('Five reachable locations, all 15 interactions and legacy save compatibility passed.');
