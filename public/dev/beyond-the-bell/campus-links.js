// Paired passages retain local coordinates on each map. Arrivals are set back
// from the marked threshold so entering leaves room to choose where to walk.
export const GYM_YARD_EXIT = {
  id:'gym-yard-exit',name:'Door to the athletic grounds',marker:'ATHLETIC GROUNDS',
  x:535,y:903,to:'outside',arrival:{x:270,y:685}
};
export const YARD_GYM_ENTRY = {
  id:'yard-gym-entry',name:'Door into the gym',marker:'GYM ENTRANCE',
  x:270,y:635,to:'ground',arrival:{x:535,y:860}
};
export const GYM_YARD_DOOR = {
  id:'gym-yard-leaves',x:GYM_YARD_EXIT.x,y:934,fromHall:-1,halfWidth:36
};
export const YARD_GYM_DOOR = {
  id:'yard-gym-leaves',x:YARD_GYM_ENTRY.x,y:621,fromHall:1,halfWidth:36
};

export function paintGymPassage(ctx,door,outside){
  const {x,y,halfWidth}=door;
  const fill=(left,top,width,height,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(left,top,width,height);
  };
  fill(x-halfWidth-10,y-12,2*halfWidth+20,25,'#233b49');
  fill(x-halfWidth,y-11,2*halfWidth,22,outside?'#54786b':'#b48e67');
  fill(x-halfWidth,y+8,2*halfWidth,3,outside?'#9ba982':'#dfbd7f');
  for(const side of [-1,1]){
    const post=x+side*(halfWidth+4);
    fill(post-4,y-17,8,30,'#293952');
    fill(post-2,y-15,4,25,'#dec694');
  }
}
