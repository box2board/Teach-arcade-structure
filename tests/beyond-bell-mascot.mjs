import assert from 'node:assert/strict';
import {initialState, people} from '../public/dev/beyond-the-bell/campus.js';
import {initMascot, mascotInteraction, mascotEvidence, mascotLead, chooseTrunk, returnMascot} from '../public/dev/beyond-the-bell/mascot.js';
import {initWorld, ZONES, GROUND_PORTALS} from '../public/dev/beyond-the-bell/world.js';
import {routeGuide} from '../public/dev/beyond-the-bell/polish.js';

for(const [witnesses, ending] of [[['jordan','lee'],'quiet'],[['lee','jordan'],'reveal']]){
  let state=initMascot(initialState());
  for(const id of ['principal',...witnesses]){
    state=mascotInteraction(state,id).state;
    state=mascotInteraction(state,id)?.state??state;
  }
  assert.deepEqual([state.stage,state.xp],[2,25]);
  assert.equal(chooseTrunk(state,'paw').state,state);
  assert.equal(returnMascot(state,ending).state,state);
  for(const id of ['slip','rack-tag','slip']) state=mascotInteraction(state,id).state;
  state=initMascot(JSON.parse(JSON.stringify(state)));
  assert.equal(mascotEvidence(state).length,4);
  assert.equal(routeGuide({...state,zone:'ground'},people,[],GROUND_PORTALS).target.id,'stairs-up');
  assert.equal(routeGuide({...state,zone:'outside'},[],[],ZONES.outside.portals).target.id,'return-school');
  assert.equal(routeGuide({...state,zone:'upper'},[],ZONES.upper.rooms,ZONES.upper.portals).target.id,'prop-trunks');
  for(const wrong of ['gold','early']) assert.equal(chooseTrunk(state,wrong).state,state);
  state=chooseTrunk(state,'paw').state;
  assert.equal(chooseTrunk(state,'paw').state,state);
  assert.deepEqual([state.stage,state.xp],[3,45]);
  assert.equal(mascotInteraction(state,'principal').panel,'mascot-return');
  state=initWorld(returnMascot(state,ending).state);
  assert.deepEqual([state.stage,state.chapter,state.xp,state.credits,state.rep],[4,1,100,50,10]);
  assert.deepEqual(state.inventory,['Mysterious key']);
  assert.equal(state.mascot.ending,ending);
  assert.equal(returnMascot(state,ending).state,state);
}
const legacy=initMascot({...initialState(),stage:3,xp:45,inventory:['Checkout slip']});
const migrated=returnMascot(legacy,'quiet').state;
assert.deepEqual([migrated.xp,migrated.credits,migrated.inventory],[100,50,['Mysterious key']]);
const complete=initMascot({...initialState(),stage:4,xp:100,chapter:2});
assert.equal(initWorld(complete).chapter,2);
assert.equal(returnMascot(complete,'reveal').state,complete);
assert.deepEqual(mascotLead(initMascot({...initialState(),stage:2})).ids,['slip','rack-tag']);
console.log('Both witness orders, evidence, guide, both endings, repeat protection and legacy saves passed.');
