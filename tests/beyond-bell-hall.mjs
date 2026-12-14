import assert from 'node:assert/strict';
import {hallCamera,hallBlend} from '../public/dev/beyond-the-bell/hallway.js';
import {mapPoint} from '../public/dev/beyond-the-bell/motion.js';
assert.equal(hallBlend('upper',530),0);
assert.equal(hallBlend('ground',530),1);
const cam={x:0,y:0};
for(const x of [25,100,260,350,451,587,696,790,890,1090,1320,1340,1500,1575]){
  for(let y=300;y<=690;y+=2){
    const weight=hallBlend('ground',y);
    hallCamera(cam,{x,y},weight,1/60,y===300,false);
    const z=cam.zoom;
    assert.ok(z>=1&&z<=1.6);
    const u=(x-cam.x)*z,v=(y-cam.y)*z;
    assert.ok(u>=0&&u<=960&&v>=0&&v<=540);
    const hit=mapPoint({left:0,top:0,width:960,height:540},u,v,960,540,cam);
    assert.ok(Math.abs(hit.x-x)<.01&&Math.abs(hit.y-y)<.01);
  }
}
console.log('Hallway camera bounds and 2,548 click projections passed');
import {sceneOpacity,hallObjectAt} from '../public/dev/beyond-the-bell/hallway.js';
for(let y=340;y<680;y++){
  let v=.35;
  for(let i=0;i<15;i++)v=sceneOpacity(v,{zone:'ground',y},1/60,false);
  assert.equal(v,y>=410&&y<=610?1:0);
}
assert.equal(hallObjectAt({x:694,y:391}),'personal-locker');
assert.equal(hallObjectAt({x:790,y:390}),undefined);
assert.equal(hallObjectAt({x:570,y:390}),'trophies');
assert.equal(hallObjectAt({x:451,y:397}),'bulletin');
assert.equal(hallObjectAt({x:1090,y:520}),'detective-notes');
