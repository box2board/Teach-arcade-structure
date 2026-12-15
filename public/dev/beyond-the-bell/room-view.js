// All dimensions here are world coordinates. Door leaves are presentation;
// walking and collision continue to use the opening in the room's wall.
export const DOOR_HALF_WIDTH = 48;
export const WALL_DEPTH = 14;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, fraction) => a + (b - a) * fraction;

export function doorwayFor(room) {
  const fromHall = room.side === 'top' ? 1 : -1;
  return {
    x: room.door,
    y: room.side === 'top' ? room.y + WALL_DEPTH/2 : room.y + room.h - WALL_DEPTH/2,
    fromHall
  };
}

export function roomAt(rooms, point) {
  return rooms.find(room => point.x > room.x && point.x < room.x + room.w &&
    point.y > room.y && point.y < room.y + room.h);
}

function advanceDoor(previous, door, player, delta, instant, locked) {
  const dx = player.x - door.x;
  const dy = player.y - door.y;
  const offset = Math.abs(door.rotation ? dy : dx);
  const depth = Math.abs(door.rotation ? dx : dy);
  // Start before the avatar reaches the artwork, and hold the leaves open
  // anywhere that the player can stand in the collision opening.
  const goal = !locked && offset < (door.halfWidth ?? DOOR_HALF_WIDTH) + 16 && depth < 96 ? 1 : 0;
  const duration = goal ? .15 : .20;
  return instant ? goal : previous + clamp(goal - previous, -delta/duration, delta/duration);
}

function cameraGoal(player, room, view, zoneView) {
  if (!room) {
    const width = zoneView?.width ?? 600;
    return {x:player.x, y:zoneView?.fixedY ?? player.y - (zoneView?.lookUp ?? 24), zoom:view.w/width};
  }

  const width = room.viewWidth ?? clamp(room.w * .86, 340, 460);
  const height = width * view.h/view.w;
  const halfWidth = width/2;
  const halfHeight = height/2;
  return {
    x: clamp(player.x, room.x + halfWidth - 14, room.x + room.w - halfWidth + 14),
    y: clamp(player.y - 29, room.y + halfHeight - 40, room.y + room.h - halfHeight + 17),
    zoom: view.w/width
  };
}

export function createRoomView(world, view, zones) {
  const camera = {x:0, y:0, zoom:1};
  const doors = new Map();
  let zoneId, room, focus, focusAmount=0;

  function update(player, delta, {snap=false, reduceMotion=false}={}) {
    const zone = zones[player.zone];
    const reset = snap || player.zone !== zoneId;
    const instant = reset || reduceMotion;
    if (reset) doors.clear();
    zoneId = player.zone;
    room = roomAt(zone.rooms, player);
    if (room) focus = room;
    else if (reset) focus = undefined;
    const effect = instant ? 1 : 1 - Math.exp(-delta*13);
    focusAmount = mix(reset ? 0 : focusAmount, room ? 1 : 0, effect);
    if (!room && focusAmount < .015) focus = undefined;

    for (const room of zone.rooms) {
      const door = doorwayFor(room);
      doors.set(room.id,advanceDoor(doors.get(room.id) ?? 0,door,player,delta,instant,false));
    }
    for (const door of zone.doors ?? []) {
      const locked = door.requires && player.chapter < door.requires;
      doors.set(door.id,advanceDoor(doors.get(door.id) ?? 0,door,player,delta,instant,locked));
    }

    const target = cameraGoal(player,room,view,zone.view);
    const oldWidth = view.w/camera.zoom;
    const oldHeight = view.h/camera.zoom;
    camera.zoom = mix(camera.zoom,target.zoom,effect);
    const width = view.w/camera.zoom;
    const height = view.h/camera.zoom;
    const centerX = mix(camera.x+oldWidth/2,target.x,effect);
    const centerY = mix(camera.y+oldHeight/2,target.y,effect);
    // Keep the avatar in the frame when it moves quickly into or out of a door.
    camera.x = clamp(clamp(centerX-width/2,player.x-width+26,player.x-26),0,world.w-width);
    camera.y = clamp(clamp(centerY-height/2,player.y-height+27,player.y-53),0,world.h-height);
  }
  return {
    camera, update,
    get room(){return room;},
    get focus(){return focus;},
    get focusAmount(){return focusAmount;},
    openness(id){return doors.get(id) ?? 0;}
  };
}

export function drawRoomSurroundings(ctx, room, amount, bounds) {
  if (!room || amount <= 0) return;
  // Leave a narrow apron outside the threshold so the exit stays readable.
  const x = room.x - 7;
  const y = room.y - (room.side === 'top' ? 22 : 7);
  const right = room.x + room.w + 7;
  const bottom = room.y + room.h + (room.side === 'bottom' ? 22 : 7);
  ctx.fillStyle = 'rgba(11, 21, 33, '+amount*.87+')';
  ctx.fillRect(bounds.x,bounds.y,bounds.w,Math.max(0,y-bounds.y));
  ctx.fillRect(bounds.x,bottom,bounds.w,Math.max(0,bounds.y+bounds.h-bottom));
  ctx.fillRect(bounds.x,y,Math.max(0,x-bounds.x),bottom-y);
  ctx.fillRect(right,y,Math.max(0,bounds.x+bounds.w-right),bottom-y);
}

export function drawPlanDoor(ctx, door, openness, gate=false) {
  const {x,y,fromHall} = door;
  ctx.save();
  ctx.translate(x,y);
  if(door.rotation)ctx.rotate(door.rotation);
  const half = door.halfWidth ?? DOOR_HALF_WIDTH;
  const angle = openness * 1.48;
  ctx.fillStyle='#253746';
  ctx.fillRect(-half-2,-7,5,14);
  ctx.fillRect(half-3,-7,5,14);
  for(const sign of [-1,1]){
    const hinge=sign*(half-3);
    const tip=hinge-sign*Math.cos(angle)*(half-4);
    const depth=fromHall*Math.sin(angle)*(half-4)*.74;
    ctx.beginPath();
    ctx.moveTo(hinge,-4);ctx.lineTo(tip,depth-4);
    ctx.lineTo(tip,depth+4);ctx.lineTo(hinge,4);ctx.closePath();
    ctx.fillStyle=gate?'#425f57':'#735241';
    ctx.fill();
    ctx.strokeStyle=gate?'#9fbaa6':'#d4ad72';
    ctx.lineWidth=1.5;
    ctx.stroke();
  }
  ctx.restore();
}
