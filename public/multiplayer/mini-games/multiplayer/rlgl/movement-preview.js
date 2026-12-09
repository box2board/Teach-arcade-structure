import { advanceMovement, FIELD } from './rules.js';

// This pose is visual only. It never enters scoring or server input packets.
export function createMovementPreview() {
  let pose, roundId, lastFrame = 0;
  return {
    sample(player, state, input, now, stateAge) {
      const snap = !pose || roundId !== state.roundId ||
        !['green', 'red'].includes(state.phase) || player.status !== 'racing' || !player.connected;
      const dt = Math.max(0, Math.min(.05, (now - lastFrame) / 1000));
      lastFrame = now;
      roundId = state.roundId;
      if (snap) pose = { ...player };
      else if (stateAge <= 500) {
        advanceMovement(pose, input, dt);
        const lead = Math.min(stateAge,160)/1000;
        const dx = player.x + (player.vx ?? 0)*lead - pose.x;
        const dz = player.z + (player.vz ?? 0)*lead - pose.z;
        const distance = Math.hypot(dx,dz);
        const correction = distance ? Math.min(1-Math.exp(-dt*4),FIELD.speed*.25*dt/distance) : 0;
        pose.x = Math.max(-FIELD.width/2+.6,Math.min(FIELD.width/2-.6,pose.x+dx*correction));
        pose.z = Math.max(-10,Math.min(FIELD.finish,pose.z+dz*correction));
      }
      return { ...player, x: pose.x, z: pose.z, facing: pose.facing, motion: pose.motion };
    },
    reset() { pose = undefined; lastFrame = 0; }
  };
}
