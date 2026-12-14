// Account for each direction until it changes, even when a tap fits between frames.
export function createWalker(player, blocked) {
  let previous=null;
  function clear(){previous=null;}
  function advance(now,keys) {
    const dt=previous===null?0:Math.max(0,Math.min(.2,(now-previous)/1000));
    previous=Math.max(previous??now,now);
    const dx=Number(keys.has('right'))-Number(keys.has('left'));
    const dy=Number(keys.has('down'))-Number(keys.has('up'));
    const length=Math.hypot(dx,dy);
    if(!length||!dt)return null;
    const s=player(),x=s.x,y=s.y,count=Math.ceil(dt/.025);
    const stride=220*dt/(count*length);
    for(let i=0;i<count;i++){
      if(dx&&!blocked(s.x+dx*stride,s.y))s.x+=dx*stride;
      if(dy&&!blocked(s.x,s.y+dy*stride))s.y+=dy*stride;
    }
    return {distance:Math.hypot(s.x-x,s.y-y),
      facing:dy?(dy>0?'down':'up'):(dx>0?'right':'left')};
  }
  return {advance,clear};
}

// Canvas uses object-fit: contain. Ignore taps on the surrounding bars.
export function mapPoint(rect,x,y,w,h,camera){
  const scale=Math.min(rect.width/w,rect.height/h);
  if(!scale)return null;
  const u=(x-rect.left-rect.width/2)/scale+w/2;
  const v=(y-rect.top-rect.height/2)/scale+h/2;
  return u<0||u>w||v<0||v>h?null:{x:u/(camera.zoom||1)+camera.x,y:v/(camera.zoom||1)+camera.y};
}
