import assert from 'node:assert/strict';
import {frameDelta,highlightTarget} from '../public/dev/beyond-the-bell/frame.js';
import {tickClock} from '../public/dev/beyond-the-bell/school-life.js';
import {createMemory} from '../public/mini-games/games/memory-match/engine.js';

let arc;
highlightTarget({beginPath(){},ellipse(...args){arc=args},stroke(){}},{x:18,y:12});
assert.deepEqual(arc,[18,20,19,7,0,0,2*Math.PI]);
assert.equal(frameDelta(null,90000).elapsed,0);
assert.equal(frameDelta(100,6100).motion,0.2);
for(const hz of [10,15,30,60]){
  let school={day:1,minute:480}, distance=0;
  const game=createMemory();
  game.start();
  for(let i=0;i<hz*10;i++){
    const {elapsed,step,steps}=frameDelta(i*1000/hz,(i+1)*1000/hz);
    assert.ok(step<=0.025);
    distance+=220*steps*step;
    school=tickClock(school,elapsed);
    game.tick(elapsed);
  }
  assert.ok(Math.abs(school.minute-485)<1e-7);
  assert.ok(Math.abs(distance-2200)<1e-7);
  assert.ok(Math.abs(game.state.left-53)<1e-7);
  console.log(hz,school.minute,game.state.left,distance);
}
