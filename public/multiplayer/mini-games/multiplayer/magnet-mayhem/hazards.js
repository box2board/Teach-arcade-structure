import {districts} from './fairgrounds.js';

export const prizeCrates = districts.map(({x,y},index)=>({
  x:x+(index%2?-150:150),y:y-112,r:25,
}));

// Attendants patrol the lower edge of each court. Derive their poses from
// the server's elapsed time so reconnecting players see the same patrol.
export function attendantsAt(elapsed){
  return districts.map(({x,y},index)=>{
    const phase=elapsed*.72+index*Math.PI/3;
    return {x:x+125*Math.sin(phase),y:y+152,r:21,vx:90*Math.cos(phase)};
  });
}

export function keepPlayerOutsideCrates(player){
  const playerRadius=19;
  for(const crate of prizeCrates){
    const dx=player.x-crate.x,dy=player.y-crate.y;
    const radius=crate.r+playerRadius;
    if(dx*dx+dy*dy>=radius*radius)continue;
    const distance=Math.hypot(dx,dy);
    player.x=crate.x+(distance ? dx/distance : 1)*radius;
    player.y=crate.y+(distance ? dy/distance : 0)*radius;
  }
}
