import assert from 'node:assert/strict';
import {initialState} from '../public/dev/beyond-the-bell/campus.js';
import {initWorld} from '../public/dev/beyond-the-bell/world.js';
import {CROPS,plant,water} from '../public/dev/beyond-the-bell/greenhouse.js';
import {initLockerDisplay,placeOnShelf,takeClipping} from '../public/dev/beyond-the-bell/locker-display.js';

const start=initWorld(initialState());
assert.deepEqual(start.lockerDisplay,{owned:['westwood-pennant'],shelves:[null,null]});
assert.equal(placeOnShelf(start,0,'sunflower'),start);
assert.equal(placeOnShelf(start,2,'westwood-pennant'),start);
assert.equal(takeClipping(start),start);
let state=placeOnShelf(start,0,'westwood-pennant');
for(const crop of CROPS){
  const seeded=plant(state,crop.id);
  assert.equal(takeClipping(seeded),seeded);
  const grown=water(seeded);
  state=takeClipping(grown);
  assert.equal(state.planter,grown.planter);
  assert.ok(state.lockerDisplay.owned.includes(crop.id));
  assert.equal(takeClipping(state),state);
}
state=placeOnShelf(state,1,'sunflower');
assert.deepEqual(state.lockerDisplay.shelves,['westwood-pennant','sunflower']);
state=placeOnShelf(state,0,'sunflower');
assert.deepEqual(state.lockerDisplay.shelves,['sunflower','westwood-pennant']);
const saved=initWorld(JSON.parse(JSON.stringify(state)));
assert.deepEqual(saved.lockerDisplay.shelves,state.lockerDisplay.shelves);
assert.equal(saved.lockerDisplay.owned.length,4);
assert.deepEqual([saved.xp,saved.credits,saved.rep],[0,0,0]);
state=placeOnShelf(saved,1,null);
assert.deepEqual(state.lockerDisplay.shelves,['sunflower',null]);
assert.ok(state.lockerDisplay.owned.includes('westwood-pennant'));
assert.deepEqual(initLockerDisplay({owned:['sunflower','fake','sunflower'],shelves:['sunflower','sunflower']}),
  {owned:['westwood-pennant','sunflower'],shelves:['sunflower',null]});
console.log('Starter pennant, all clippings, duplicate protection, shelf swap and reload passed.');
