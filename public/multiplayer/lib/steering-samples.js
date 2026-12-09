// Refresh held controls before the server's inactivity timeout. Stop and
// heading changes go out immediately. A boost is sampled only once.
export function createSteeringSampler({refreshMs = 220} = {}) {
  let previous;
  let sentAt = -Infinity;
  return (direction, {now, acknowledged, boost = false}) => {
    const {x, y, attract} = direction;
    const changed = !previous || Math.hypot(previous.x - x, previous.y - y) >= .06 ||
      previous.attract !== attract || Boolean(x || y) !== Boolean(previous.x || previous.y);
    if (!boost && !changed && (acknowledged && !x && !y && !attract || now - sentAt < refreshMs)) {
      return false;
    }
    previous = direction;
    sentAt = now;
    return true;
  };
}
