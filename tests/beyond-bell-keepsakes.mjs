import assert from 'node:assert/strict';
import {initialState} from '../public/dev/beyond-the-bell/campus.js';
import {initWorld} from '../public/dev/beyond-the-bell/world.js';
import {DISCOVERY_SPOTS,availableKeepsake,chooseAtSpot,visitSpot} from '../public/dev/beyond-the-bell/discovery-spots.js';
import {collectKeepsake,placeOnShelf} from '../public/dev/beyond-the-bell/locker-display.js';

let state=placeOnShelf(initWorld(initialState()),0,'westwood-pennant');
const collected=[];
for(const spot of DISCOVERY_SPOTS){
  assert.equal(collectKeepsake(state,spot.id),state);
  state={...state,spotRecords:visitSpot(state.spotRecords,spot.id)};
  assert.equal(collectKeepsake(state,spot.id),state);
  for(const option of spot.options){
    const attempt={...state,spotRecords:chooseAtSpot(state.spotRecords,spot.id,option.id)};
    const eligible=spot.id==='class-desk'?option.id==='clock':spot.id==='lens-bench'?option.id==='convex':true;
    assert.equal(Boolean(availableKeepsake(attempt.spotRecords,spot.id)),eligible);
    if(!eligible)assert.equal(collectKeepsake(attempt,spot.id),attempt);
  }
  const eligible=spot.options.find(option=>{
    const records=chooseAtSpot(state.spotRecords,spot.id,option.id);
    return availableKeepsake(records,spot.id);
  });
  state={...state,spotRecords:chooseAtSpot(state.spotRecords,spot.id,eligible.id)};
  state=initWorld(JSON.parse(JSON.stringify(state)));
  const item=availableKeepsake(state.spotRecords,spot.id);
  state=collectKeepsake(state,spot.id);
  assert.equal(collectKeepsake(state,spot.id),state);
  collected.push(item.id);
}
assert.equal(new Set(collected).size,5);
assert.deepEqual(state.lockerDisplay.shelves,['westwood-pennant',null]);
state=placeOnShelf(state,1,collected[0]);
state=initWorld(JSON.parse(JSON.stringify(state)));
assert.ok(collected.every(id=>state.lockerDisplay.owned.includes(id)));
assert.deepEqual(state.lockerDisplay.shelves,['westwood-pennant','detective-card']);
assert.deepEqual([state.xp,state.credits,state.rep,state.chapter],[0,0,0,0]);
console.log('All five keepsakes, eligible and ineligible choices, no duplicate claims, shelf display and saved state passed.');
