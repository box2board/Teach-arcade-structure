import {createRemoteMotion} from './remote-motion.js';

export function createMiniMotion() {
  const poses = new Map();
  const remote = createRemoteMotion();
  let lastFrame;
  let receivedAt = 0;

  return {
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
