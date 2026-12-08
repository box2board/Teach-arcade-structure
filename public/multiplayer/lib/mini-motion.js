import {createRemoteMotion} from './remote-motion.js';

export function createMiniMotion({predictWalking=false} = {}) {
  const poses = new Map();
  const remote = createRemoteMotion();
  let lastFrame;
  let receivedAt = 0;
  let lastControl, lastSeq = -1, sentAt, oneWay = 0.1, reconciled;


  return {
    sent(seq, now) {
      lastSeq = seq;
      sentAt = now;
    },
    receive(now, elapsed, players) {
      receivedAt = now;
      if (players) remote.receive(Math.round(elapsed*1000), now, players);
    },
    draw(players, now, playerId, direction, speed, stopped = () => false, constrain = () => {}) {
      const elapsed = Math.min(0.08, Math.max(0, (now - (lastFrame ?? now)) / 1000));
      lastFrame = now;
      const age = Math.min(Math.max(0, now - receivedAt), 130) / 1000;
      const blend = 1 - Math.exp(-elapsed * 20);
      const remotePosition = remote.at(now);
      return players.map(player => {
        const local = player.id === playerId;
        const interpolated = local ? null : remotePosition(player,!stopped(player));
        if (interpolated) {
          const pose = {...player, ...interpolated};
          constrain(pose);
          return pose;
        }
        const previous = poses.get(player.id) ?? player;
        if (predictWalking && local && direction && !stopped(player)) {
          const length = Math.max(1,Math.hypot(direction.x,direction.y));
          const dx = direction.x/length, dy = direction.y/length;
          const pose = {...player,x:previous.x+dx*speed*elapsed,y:previous.y+dy*speed*elapsed};
          // Draw a turn or stop immediately. Correct once per new, acknowledged
          // snapshot so a late packet cannot keep pulling against a new heading.
          if (player !== reconciled && player.seq >= lastSeq && lastControl &&
              lastControl.x === dx && lastControl.y === dy &&
              player.input?.x === direction.x && player.input?.y === direction.y) {
            if (sentAt !== undefined) {
              oneWay = Math.min(.25,Math.max(0,(receivedAt-sentAt)/2000));
              sentAt = undefined;
            }
            const errorX = player.x + dx*speed*oneWay - pose.x;
            const errorY = player.y + dy*speed*oneWay - pose.y;
            if (Math.hypot(errorX,errorY)>3) {
              pose.x += errorX*.25;
              pose.y += errorY*.25;
            }
          }
          reconciled = player;
          lastControl = {x:dx,y:dy};
          constrain(pose);
          poses.set(player.id,{x:pose.x,y:pose.y});
          return pose;
        }
        let targetX = player.x;
        let targetY = player.y;
        if (!stopped(player)) {
          targetX += (player.vx ?? 0) * age;
          targetY += (player.vy ?? 0) * age;
          if (local && direction) {
            const lead = Math.min(.18, .05 + age);
            const length = Math.max(1, Math.hypot(direction.x, direction.y));
            if (direction.x || direction.y) {
              targetX = player.x + direction.x / length * speed * lead;
              targetY = player.y + direction.y / length * speed * lead;
            }
          }
        }
        const x = previous.x + (targetX - previous.x) * blend;
        const y = previous.y + (targetY - previous.y) * blend;
        const pose = {...player,x,y};
        constrain(pose);
        poses.set(player.id,{x:pose.x,y:pose.y});
        return pose;
      });
    }
  };
}
