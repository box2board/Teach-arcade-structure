import assert from 'node:assert/strict';
import {actorDirection,stride} from '../public/dev/beyond-the-bell/student-art.js';
assert.equal(stride(0),0);
assert.equal(stride(NaN),0);
for(let i=0;i<16;i++)assert.equal(stride((i+.25)*Math.PI/4),1+i%8);
const actor={x:50,y:40,dir:'up',walk:0};
assert.equal(actorDirection(actor,{x:100,y:40}),'right');
assert.equal(actorDirection(actor,{x:0,y:40}),'left');
assert.equal(actorDirection(actor,{x:140,y:40}),'down');
assert.equal(actorDirection({...actor,walk:1},{x:10,y:40}),'up');
console.log('Eight poses and nearby character facing passed');
import {choices,look} from '../public/dev/beyond-the-bell/looks.js';
import {initProfile,editProfile,appearance} from '../public/dev/beyond-the-bell/profile.js';
const legacy=initProfile({profile:{shirt:'red',owned:['red'],created:true}});
assert.equal(legacy.profile.outfit,'Varsity');
for(const build of choices.build)for(const outfit of choices.outfit)for(const expression of choices.expression){
  const selected={build,outfit,expression};
  const saved=initProfile(JSON.parse(JSON.stringify(editProfile(legacy,selected))));
  assert.deepEqual(look(appearance(saved)),selected);
  assert.equal(saved.profile.shirt,'red');
  assert.deepEqual(saved.profile.owned,legacy.profile.owned);
}
assert.equal(initProfile({profile:{build:'unknown'}}).profile.build,'Classic');
assert.notEqual(look({id:'nora'}).expression,look({id:'nora',speaking:true}).expression);
console.log('64 appearance combinations, legacy outfits, inventory and conversation expression passed');
