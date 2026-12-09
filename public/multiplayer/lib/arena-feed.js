// A buffered or interrupted stream automatically gives way to regular HTTPS reads.
export function openArenaFeed(credentials, since, receive) {
  let attempt;
  let last = -Infinity, stopped = false, retry, watchdog;
  function arm(abort) {
    clearTimeout(watchdog);
    watchdog = setTimeout(abort, 1400);
  }
  async function connect() {
    attempt = new AbortController();
    const {signal} = attempt;
    arm(()=>attempt.abort());
    try {
      const response = await fetch('/api/mayhem',{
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
        receive(frame);
        last = performance.now();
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
