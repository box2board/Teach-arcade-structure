import {createRemoteMotion} from './remote-motion.js';

export function createMiniMotion({predictWalking=false,advanceLocal} = {}) {
  const poses = new Map();
  const remote = createRemoteMotion();
  let lastFrame;
  let receivedAt = 0, receivedTick;
  let lastControl, lastSeq = -1, sentAt, oneWay = 0.1, reconciled;
  let dynamicPose, dynamicSnapshot;
  let correctionX = 0, correctionY = 0;

  return {
    sent(seq, now) {
      lastSeq = seq;
      sentAt = now;
    },
    receive(now, elapsed, players) {
      receivedAt = now;
      receivedTick = elapsed;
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
        const walking = predictWalking && !stopped(player);
        const interpolated = local || walking ? null : remotePosition(player,!stopped(player));
        if (interpolated) {
          const pose = {...player, ...interpolated};
          constrain(pose);
          return pose;
        }
        const previous = poses.get(player.id) ?? player;
        if (advanceLocal && local && direction) {
          if (!dynamicPose || stopped(player)) {
            dynamicPose = {...player};
          } else if (now-receivedAt <= 500) {
            const fresh = dynamicSnapshot !== player;
            const lead = Math.min(.16,Math.max(0,(now-receivedAt)/1000));
            const dx = player.x + player.vx*lead - dynamicPose.x;
            const dy = player.y + player.vy*lead - dynamicPose.y;
            const distance = Math.hypot(dx,dy);
            const factor = distance ? Math.min(1-Math.exp(-elapsed*4),speed*.25*elapsed/distance) : 0;
            dynamicPose.x += dx*factor;
            dynamicPose.y += dy*factor;
            // A server-confirmed bump can change velocity independently of input.
            if (fresh && (Math.hypot(player.vx,player.vy)>speed || player.boost>0 && !dynamicSnapshot?.boost)) {
              dynamicPose.vx = player.vx;
              dynamicPose.vy = player.vy;
            }
            dynamicPose.boost = player.boost;
            dynamicPose.stun = player.stun;
            advanceLocal(dynamicPose,direction,elapsed);
          }
          dynamicSnapshot = player;
          return {...player,x:dynamicPose.x,y:dynamicPose.y,angle:dynamicPose.angle};
        }
        if (walking && !local) {
          // Follow the confirmed velocity, with bounded corrections. Buffering
          // across a reversal can otherwise briefly send a walker backwards.
          // An input acknowledgment can share a tick with the previous
          // velocity. Use the new heading for that tick only. The next physics
          // snapshot owns collisions, even when it reports zero velocity.
          const heading = player.input;
          const changed = heading && previous.heading &&
            (heading.x !== previous.heading.x || heading.y !== previous.heading.y);
          const turnTick = changed ? receivedTick : previous.turnTick;
          const useHeading = heading && turnTick !== undefined && turnTick === receivedTick;
          const length = useHeading ? Math.max(1,Math.hypot(heading.x,heading.y)) : 1;
          const vx = useHeading ? speed*heading.x/length : player.vx ?? 0;
          const vy = useHeading ? speed*heading.y/length : player.vy ?? 0;
          const age = Math.max(0,(now-receivedAt)/1000);
          const step = Math.min(elapsed,Math.max(0,.45-age+elapsed));
          const pose = {...player,x:previous.x+vx*step,y:previous.y+vy*step};
          const targetAge = Math.min(.45,age);
          const ex = player.x+vx*targetAge-pose.x, ey = player.y+vy*targetAge-pose.y;
          const distance = Math.hypot(ex,ey);
          const limit = speed * (vx || vy ? .25 : .035) * elapsed;
          if (distance>1) {
            const correction = Math.min(limit/distance,1-Math.exp(-elapsed*5));
            pose.x += ex*correction;
            pose.y += ey*correction;
          }
          constrain(pose);
          poses.set(player.id,{x:pose.x,y:pose.y,heading,turnTick});
          return pose;
        }
        if (predictWalking && local && direction && !stopped(player)) {
          const length = Math.max(1,Math.hypot(direction.x,direction.y));
          const dx = direction.x/length, dy = direction.y/length;
          const moving = Boolean(dx || dy);
          const travel = now-receivedAt < 500 ? speed*elapsed : 0;
          const pose = {...player,x:previous.x+dx*travel,y:previous.y+dy*travel};
          if (!lastControl || lastControl.x !== dx || lastControl.y !== dy) {
            correctionX = correctionY = 0;
          }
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
            correctionX = errorX;
            correctionY = errorY;
          }
          // Spread reconciliation over rendered frames. A late snapshot must
          // never reverse a held direction or jump the camera in a single draw.
          const distance = Math.hypot(correctionX,correctionY);
          if (distance > 1 && travel > 0) {
            const amount = Math.min(1-Math.exp(-elapsed*4),travel*(moving ? .25 : .04)/distance);
            pose.x += correctionX*amount;
            pose.y += correctionY*amount;
            correctionX *= 1-amount;
            correctionY *= 1-amount;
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
