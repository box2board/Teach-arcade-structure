const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Render rivals on a shared timeline. A small buffer turns network updates
// into continuous motion, with a short prediction window when an update is late.
export function createRemoteMotion() {
  const frames = [];
  let playback;
  let lastDraw;
  let cadence = 100;

  return {
    reset() {
      frames.length = 0;
      playback = lastDraw = undefined;
      cadence = 100;
    },
    receive(serverTime, receivedAt, players) {
      if (!Number.isFinite(serverTime)) return;
      const previous = frames.at(-1);
      if (previous && serverTime < previous.time) return;
      const frame = {time:serverTime, receivedAt, players:new Map(players.map(player => [player.id, player]))};
      if (previous?.time === serverTime) {
        // An acknowledgement from the same simulation tick does not reset the clock.
        frame.receivedAt = previous.receivedAt;
        frames[frames.length-1] = frame;
        return;
      }
      if (previous) {
        const gap = clamp(Math.max(serverTime-previous.time,receivedAt-previous.receivedAt),50,425);
        cadence += (gap-cadence) * (gap>cadence ? .65 : .12);
      }
      frames.push(frame);
      if (frames.length>14) frames.shift();
    },
    at(now) {
      const latest = frames.at(-1);
      if (!latest) return () => null;
      const elapsed = Math.max(0, now-latest.receivedAt);
      const target = latest.time + elapsed - clamp(cadence-45,45,340);
      // A renderer recovering from a long frame or a newly unblocked feed
      // should resume at the current buffered time, including on the projector.
      if (playback===undefined || now-lastDraw>750 || target-playback>500) playback=target;
      else {
        const dt = Math.max(0,now-lastDraw);
        const rate = clamp(1+(target-playback-dt)/220,.65,1.35);
        playback += dt*rate;
      }
      lastDraw=now;
      playback=clamp(playback,frames[0].time,latest.time+110);
      const nextIndex=frames.findIndex(frame=>frame.time>=playback);
      const after=nextIndex<0 ? latest : frames[nextIndex];
      const before=nextIndex>0 ? frames[nextIndex-1] : after;
      const fraction=after===before ? 0 : (playback-before.time)/(after.time-before.time);
      const lead=clamp(playback-latest.time,0,110)/1000;
      return (player, allowPrediction=true) => {
        const a=before.players.get(player.id);
        const b=after.players.get(player.id);
        if (!a || !b) return null;
        return {
          x:a.x+(b.x-a.x)*fraction+(allowPrediction ? (b.vx??0)*lead : 0),
          y:a.y+(b.y-a.y)*fraction+(allowPrediction ? (b.vy??0)*lead : 0)
        };
      };
    }
  };
}
