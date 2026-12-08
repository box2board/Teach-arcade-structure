// A warm relay shares one room reader across its authenticated viewers.
// Separate relay instances read the same authoritative room service.
const feeds = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Only the public arena crosses between viewers. Serialize it once per tick.
function frame(state) {
  return JSON.stringify({now:state.now,revision:state.revision,minigame:state.minigame})+'\n';
}

export async function streamArena(res, input, origin, read) {
  const first = await read();
  const initial = first.state;
  if (!initial || initial.phase !== 'mini' || initial.since !== input.since ||
      !(initial.host || initial.player)) {
    res.statusCode = first.status >= 400 ? first.status : 409;
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({error:'Arena unavailable.'}));
  }
  const key = JSON.stringify([origin, initial.code, initial.since]);
  res.setHeader('Content-Type','application/x-ndjson');
  res.setHeader('Cache-Control','private, no-store, no-transform');
  res.setHeader('X-Accel-Buffering','no');
  const write = line => {
    if (res.destroyed || res.writableEnded || res.writableNeedDrain) return;
    res.write(line);
  };
  if (res.destroyed) return;
  let feed = feeds.get(key);
  const owner = !feed;
  if (owner) {
    feed = new Set();
    feeds.set(key, feed);
  }
  const viewer = {read,write,end:()=>res.end()};
  feed.add(viewer);
  const closed = new Promise(resolve => {
    const timer = setTimeout(viewer.end, 20000);
    const cleanup = () => {
      clearTimeout(timer);
      feed.delete(viewer);
      res.off('finish',cleanup);
      res.off('close',cleanup);
      resolve();
    };
    res.once('close',cleanup);
    res.once('finish',cleanup);
  });
  write(frame(initial));
  if (owner) {
    void (async () => {
      try {
        while (feed.size) {
          await sleep(90);
          const reader = feed.values().next().value;
          if (!reader) break;
          const {state} = await reader.read();
          if (state?.phase !== 'mini' || state.since !== initial.since) break;
          const line = frame(state);
          for (const peer of feed) peer.write(line);
        }
      } finally {
        feeds.delete(key);
        for (const peer of feed) peer.end();
      }
    })().catch(()=>{ /* Closing the stream resumes normal state polling. */ });
  }
  await closed;
}
