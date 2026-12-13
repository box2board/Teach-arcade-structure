import {arenaHttp} from './arena-http.js';
// A buffered or interrupted stream automatically gives way to regular HTTPS reads.
function openHttpFeed(credentials, since, receive) {
  let attempt;
  let last = -Infinity, stopped = false, retry, watchdog;
  function arm(abort, timeout = 1400) {
    clearTimeout(watchdog);
    watchdog = setTimeout(abort, timeout);
  }
  async function connect() {
    attempt = new AbortController();
    const {signal} = attempt;
    arm(()=>attempt.abort(), 6500);
    try {
      const response = await arenaHttp.request('/api/mayhem',{
        method:'POST',credentials:'same-origin',cache:'no-store',signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...credentials,action:'arena-feed',since})
      });
      if (!response.ok || !response.headers.get('Content-Type')?.includes('application/x-ndjson')) return;
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending = '';
      while (!stopped) {
        const {value,done} = await reader.read();
        if (done) break;
        pending += value;
        const lines = pending.split('\n');
        pending = lines.pop();
        if (!lines.length) continue;
        const frame = JSON.parse(lines.at(-1));
        if(receive(frame) !== false) last = performance.now();
        arm(()=>attempt.abort());
      }
    } catch { /* Regular polling remains available. */ }
    finally {
      clearTimeout(watchdog);
      const healthy = performance.now()-last < 400;
      last = -Infinity;
      if (!stopped) retry = setTimeout(connect,healthy ? 50 : 5000);
    }
  }
  void connect();
  return {
    fresh:()=>performance.now()-last < 400,
    stop(){stopped=true;clearTimeout(retry);clearTimeout(watchdog);attempt?.abort();}
  };
}

// Polling remains active until a push transport delivers current arena data.
// Probe only after the room advertises socket support.
export function openArenaFeed(credentials, since, receive, {
  http = openHttpFeed,
  makeSocket = () => {
    // Only the school preview uses a separate host for WebSocket upgrades.
    const origin = location.origin === 'https://preview.teacharcade.com'
      ? 'https://flagship-scale-40-review-review.up.railway.app'
      : location.origin;
    const url = new URL('/api/arena-live', origin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return new WebSocket(url);
  },
  now = () => performance.now()
} = {}) {
  let stopped = false, advertised = false, socket, stream, watchdog, retry;
  let socketReady = false, lastSocket = -Infinity, previousArrival = -Infinity, previousWorld = -Infinity;
  function startStream() {
    if (!stopped && !stream) stream = http(credentials, since, receive);
  }
  function closeSocket() {
    clearTimeout(watchdog);
    const closing = socket;
    socket = undefined;
    socketReady = false;
    previousWorld = previousArrival = lastSocket = -Infinity;
    if (closing) {
      closing.onopen = closing.onmessage = closing.onclose = closing.onerror = null;
      closing.close();
    }
  }
  function fallback() {
    closeSocket();
    startStream();
    if (!stopped) retry = setTimeout(probe, 5000);
  }
  function probe() {
    if (stopped || socket) return;
    try {
      socket = makeSocket();
      socket.onopen = () => socket.send(JSON.stringify({action:'subscribe',code:credentials.code,token:credentials.token,since}));
      socket.onmessage = ({data}) => {
        let frame;
        try { frame = JSON.parse(data); } catch { fallback(); return; }
        if (!frame?.minigame || !Number.isFinite(frame.now) || frame.now <= previousWorld) return;
        const arrival = now();
        // Require two live deliveries, spaced in time. A buffered burst alone
        // is insufficient evidence to retire a working HTTP connection.
        if (arrival-previousArrival >= 10 && arrival-previousArrival < 400 && frame.now-previousWorld < 400) {
          if (receive(frame) !== false) {
            socketReady = true;
            lastSocket = arrival;
            clearTimeout(watchdog);
            watchdog = setTimeout(fallback, 400);
            stream?.stop();
            stream = undefined;
          }
        }
        previousWorld = frame.now;
        previousArrival = arrival;
      };
      socket.onclose = socket.onerror = fallback;
      // Polling and the HTTP feed remain live while a proxy negotiates TLS.
      watchdog = setTimeout(fallback, 6500);
    } catch { fallback(); }
  }
  startStream();
  return {
    fresh: () => (socketReady && now()-lastSocket < 400) || Boolean(stream?.fresh()),
    sendSteering(packet) {
      // One-shot actions keep their acknowledged HTTP delivery. Ordinary
      // steering is superseded by the next sample and confirmed in snapshots.
      if (packet.boost || packet.press || !socketReady || now()-lastSocket >= 400) return false;
      if (socket.readyState !== 1 || socket.bufferedAmount > 2048) {
        fallback();
        return false;
      }
      try {
        socket.send(JSON.stringify({action:'input',packet}));
        return true;
      } catch {
        fallback();
        return false;
      }
    },
    enableSocket() {
      if (advertised || stopped) return;
      advertised = true;
      probe();
    },
    stop() {
      stopped = true;
      clearTimeout(retry);
      closeSocket();
      stream?.stop();
    }
  };
}
