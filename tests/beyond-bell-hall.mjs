import assert from 'node:assert/strict';
import {showsIllustratedHall,illustratedFloorY,hallObjectAt} from '../public/dev/beyond-the-bell/hallway.js';
import {createRoomView,doorwayFor} from '../public/dev/beyond-the-bell/room-view.js';
import {WORLD,rooms} from '../public/dev/beyond-the-bell/campus.js';
import {ZONES,GROUND_EXIT,zoneGeometry,transit} from '../public/dev/beyond-the-bell/world.js';
import {mapPoint} from '../public/dev/beyond-the-bell/motion.js';

const view={w:960,h:540};
const bounds={left:0,top:0,width:960,height:540};
const zones={ground:{rooms,view:{width:600,fixedY:495},doors:[GROUND_EXIT]},...ZONES};
const engine=createRoomView(WORLD,view,zones);
const {camera}=engine;
const dt=1/60;
let steps=0;
for(const zone of ['ground','upper']){
  for(const room of zones[zone].rooms){
    const door=doorwayFor(room);
    const hall={zone,x:door.x,y:door.y-door.fromHall*115,chapter:0};
    engine.update(hall,dt,{snap:true});
    assert.equal(engine.room,undefined);
    assert.equal(engine.openness(room.id),0);
    const approach={...hall,y:door.y-door.fromHall*78};
    engine.update(approach,dt);
    assert.ok(engine.openness(room.id)>0&&engine.openness(room.id)<1);
    const position={...hall};
    const frame=()=>{
      engine.update(position,dt);
      const u=(position.x-camera.x)*camera.zoom,v=(position.y-camera.y)*camera.zoom;
      assert.ok(u>0&&u<view.w&&v>0&&v<view.h, room.id);
      const hit=mapPoint(bounds,u,v,view.w,view.h,camera);
      assert.ok(Math.abs(hit.x-position.x)<.01&&Math.abs(hit.y-position.y)<.01);
      steps++;
    };
    for(let offset=-90;offset<=173;offset+=3){
      position.y=door.y+door.fromHall*offset;
      if(zone==='upper'&&zoneGeometry(zone).collides(position.x,position.y))continue;
      frame();
    }
    assert.equal(engine.room?.id,room.id);
    assert.ok(camera.zoom>2);
    const before=camera.y;
    for(let offset=173;offset<=279;offset+=3){
      position.y=door.y+door.fromHall*offset;
      frame();
    }
    assert.ok(Math.abs(camera.y-before)>33,room.id+' room scroll');
    for(let offset=279;offset>=-98;offset-=3){
      position.y=door.y+door.fromHall*offset;
      frame();
    }
    assert.equal(engine.room,undefined);
    for(let n=0;n<30;n++)frame();
    assert.equal(engine.openness(room.id),0);
    assert.equal(engine.focus,undefined);

    const threshold={...hall,y:door.y};
    engine.update(threshold,dt,{reduceMotion:true});
    assert.equal(engine.openness(room.id),1);
    engine.update(hall,dt,{reduceMotion:true});
    assert.equal(engine.openness(room.id),0);
  }
}

const archiveDoor={zone:'upper',x:1340,y:865,chapter:1};
engine.update(archiveDoor,dt,{snap:true});
assert.equal(engine.openness('archive-leaves'),0);
const passage=ZONES.upper.portals.find(p=>p.to==='archive');
assert.equal(transit(archiveDoor,passage),archiveDoor);
const unlocked={...archiveDoor,chapter:2};
engine.update(unlocked,dt,{reduceMotion:true});
assert.equal(engine.openness('archive-leaves'),1);
engine.update(transit(unlocked,passage),dt);
assert.equal(engine.room,undefined);
assert.equal(engine.focus,undefined);
assert.ok(camera.zoom>1&&camera.zoom<2);
engine.update({zone:'outside',x:800,y:590},dt);
assert.ok(camera.zoom<1.3);
engine.update({zone:'ground',x:1500,y:520},dt);
assert.equal(engine.openness('main-exit-leaves'),1);
assert.equal(showsIllustratedHall({zone:'upper',y:530}),false);
assert.equal(showsIllustratedHall({zone:'ground',y:410}),true);
assert.equal(showsIllustratedHall({zone:'ground',y:409}),false);
assert.equal(showsIllustratedHall({zone:'ground',y:615}),false);
assert.equal(illustratedFloorY(410),458);
assert.equal(illustratedFloorY(610),610);
assert.ok(illustratedFloorY(430)<illustratedFloorY(540));
assert.equal(hallObjectAt({x:694,y:391}),'personal-locker');
assert.equal(hallObjectAt({x:790,y:390}),undefined);
assert.equal(hallObjectAt({x:570,y:390}),'trophies');
assert.equal(hallObjectAt({x:451,y:397}),'bulletin');
assert.equal(hallObjectAt({x:1090,y:520}),'detective-notes');
console.log('All 12 room openings, reduced motion, portal framing and '+steps+' pointer projections passed.');
