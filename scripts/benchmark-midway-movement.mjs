// Run from the repository root with CHROMIUM_BIN pointing to a headless Chromium.
// Append "fallback" to simulate a school proxy blocking both streaming and WebSockets.
// Only the test HTTP adapter inserts a timestamp probe before the canvas draw.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const root = process.cwd();
const at = (p) => import(pathToFileURL(root + '/' + p));
const { serveSession } = await at('lib/multiplayer/http.js');
const { openRoomDatabase } = await at('lib/multiplayer/database/sqlite.js');
const { apiHandler } = await at('lib/multiplayer/vercel.js');
const db = openRoomDatabase(':memory:'),
  origin = 'http://127.0.0.1:8488',
  blocked = process.argv.includes('fallback');
const runtime=process.argv.includes('--continuous');
const backend='http://127.0.0.1:8490';
let worker;
if(runtime){
  worker=spawn(process.execPath,['lib/multiplayer/serve.js'],{env:{...process.env,PORT:'8490',MIDWAY_DB:':memory:',MIDWAY_REVIEW:'true',MIDWAY_CONTINUOUS:'true',MULTIPLAYER_SERVICE_SECRET:''}});
  for(let i=0;i<100;i++){try{if((await fetch(backend+'/health')).ok)break;}catch{}await sleep(25);}
  process.env.MIDWAY_CONTINUOUS_RELAY='true';
}
const room = async (path, body) => {
  if(runtime){
    const response=await fetch(backend+path,{method:'POST',body:JSON.stringify(body)});
    return {status:response.status,...await response.json()};
  }
  const r = await serveSession(
    new Request(origin + path, { method: 'POST', body: JSON.stringify(body) }),
    db,
    { reviewEnabled: true },
  );
  return { status: r.status, ...(await r.json()) };
};
async function body(req) {
  let s = '';
  for await (const x of req) s += x;
  return JSON.parse(s);
}
// Correlate the controlled seat's input sequence across the local relay,
// authoritative room and recipient. All browser clocks run on this host.
const oneWay=Number(process.env.ONE_WAY_MS??150);
const impaired=process.argv.includes('--impaired');
let requests=0, omittedFrames=0;
function latency(){
  return oneWay+(impaired?(++requests*43%87):0);
}
const slowAck = process.argv.includes('--slow-ack');
let controlledSeat;
const steering = new Map();
let shuttingDown=false;
const upstream = createServer(async (req, res) => {
  try {
  const { request } = await body(req);
  if(runtime && request.action==='arena-feed'){
    const abort=new AbortController();res.on('close',()=>abort.abort());
    try{
      const stream=await fetch(backend+req.url,{method:'POST',body:JSON.stringify(request),signal:abort.signal});
      res.writeHead(stream.status,{'Content-Type':stream.headers.get('Content-Type')});
      for await(const chunk of stream.body)res.write(chunk);
    }catch{ /* client closed */ }finally{res.end();}
    return;
  }
  const { status, ...data } = await room(req.url, request);
  if (request.action === 'mini-input' && status === 200) {
    acceptedInputs++;
    if (request.token === controlledSeat) steering.get(request.packet.seq).applied = Date.now();
  }
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
  } catch(error){
    if(!shuttingDown) console.error('Benchmark upstream failed',error.message);
    res.destroy();
  }
}).listen(8489, '127.0.0.1');
process.env.MULTIPLAYER_SERVICE_URL = 'http://127.0.0.1:8489';
process.env.MULTIPLAYER_SERVICE_SECRET = 'local-benchmark';
let feeds = 0,
  frames = 0,
  acceptedInputs = 0;
const server = createServer(async (req, res) => {
  if (req.url === '/api/mayhem') {
    req.body = await body(req);
    const controlled = req.body.action === 'mini-input' && req.body.token === controlledSeat;
    if (controlled) steering.set(req.body.packet.seq,{sent:Date.now(),dir:req.body.packet.x});
    await sleep(latency());
    delete req.headers.origin;
    res.status = (status) => {
      res.statusCode = status;
      return res;
    };
    res.json = (data) => {
      res.setHeader('Content-Type', 'application/json');
      setTimeout(() => res.end(JSON.stringify(data)), slowAck && controlled ? 530 : latency());
    };
    if (req.body.action === 'arena-feed') {
      feeds++;
      if (blocked) {
        res.status(503).json({});
        return;
      }
      const write = res.write.bind(res);
      res.write = (chunk) => {
        frames++;
        if(impaired && frames%17===0){omittedFrames++;return true;}
        setTimeout(() => {
          if (!res.destroyed && !res.writableEnded) write(chunk);
        }, oneWay);
        return true;
      };
    }
    await apiHandler('/api/mayhem')(req, res);
    return;
  }
  let p = req.url.split('?')[0];
  if (p.endsWith('/')) p += 'index.html';
  try {
    const file = resolve(root, 'public', '.' + p);
    if (!file.startsWith(resolve(root, 'public') + sep))
      throw Error('Invalid test path');
    let data = await readFile(file);
    if (p.endsWith('/magnet-mayhem/client.js'))
      data = data
        .toString()
        .replace('function update(next){','function update(next){const p=next.snapshot?.magnets.find(p=>p.name==="Seat0");if(p)window.updates.push([Date.now(),p.seq]);')
        .replace(
          'camera=paintPark',
          'const observed=players.find(p=>p.name==="Seat0");if(observed)window.trace.push([performance.timeOrigin+t,observed.x]);camera=paintPark',
        );
    res.setHeader(
      'Content-Type',
      p.endsWith('.js')
        ? 'text/javascript'
        : p.endsWith('.css')
          ? 'text/css'
          : p.endsWith('.html')
            ? 'text/html'
            : p.endsWith('.png')
              ? 'image/png'
              : 'application/octet-stream',
    );
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(8488, '127.0.0.1');
const profile = await mkdtemp(join(tmpdir(), 'midway-benchmark-'));
const proc = spawn(
  process.env.CHROMIUM_BIN || 'chromium',
  [
    '--headless',
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--remote-debugging-port=9333',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { stdio: 'ignore' },
);
try {
  let info;
  for (let i = 0; i < 100 && !info; i++) {
    try {
      info = await (await fetch('http://127.0.0.1:9333/json/version')).json();
    } catch {
      await sleep(100);
    }
  }
  assert.ok(
    info,
    'Chromium remote debugging did not start. Check CHROMIUM_BIN.',
  );
  const sock = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r) => (sock.onopen = r));
  let seq = 0;
  const pending = new Map();
  sock.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(Error(m.error.message)) : resolve(m.result);
    }
  };
  const cdp = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      pending.set(++seq, { resolve, reject });
      sock.send(JSON.stringify({ method, params, id: seq, sessionId }));
    });
  const created = await room('/api/multiplayer', {
    action: 'create',
    game: 'midway-mayhem',
    teams: 4,
    rounds: 3,
    bank: 'demo',
    magnetPilot: true,
  });
  const code = created.state.code,
    host = created.token,
    students = [];
  for (let i = 0; i < 30; i++) {
    students.push(
      (
        await room('/api/multiplayer', {
          action: 'join',
          code,
          name: 'Seat' + i,
          characterId: 'fox',
          joinId: crypto.randomUUID(),
        })
      ).token,
    );
  }
  controlledSeat = students[0];
  async function page(token, role) {
    const { browserContextId } = await cdp('Target.createBrowserContext');
    const { targetId } = await cdp('Target.createTarget', {
      url: 'about:blank',
      browserContextId,
    });
    const { sessionId } = await cdp('Target.attachToTarget', {
      targetId,
      flatten: true,
    });
    const send = (method, params) => cdp(method, params, sessionId);
    await send('Page.enable');
    if(process.argv.includes('--throttle'))await send('Emulation.setCPUThrottlingRate',{rate:4});
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source:
        'window.updates=[];window.trace=[];window.WebSocket=class{constructor(){throw Error("blocked")}};sessionStorage.setItem(' +
        JSON.stringify('midway-mayhem:' + role) +
        ',' +
        JSON.stringify(JSON.stringify({ token, code })) +
        ');',
    });
    const evalJs = async (expression) =>
      (await send('Runtime.evaluate', { expression, returnByValue: true }))
        .result.value;
    return {
      send,
      evalJs,
      nav: () =>
        send('Page.navigate', {
          url:
            origin + '/multiplayer/mayhem/' + (role === 'host' ? '?host' : ''),
        }),
    };
  }
  const pages = await Promise.all([
    page(students[0], 'student'),
    page(students[1], 'student'),
    page(host, 'host'),
  ]);
  const started = await room('/api/multiplayer', {
    action: 'start',
    code,
    token: host,
  });
  const since = (
    await room('/api/mayhem', { action: 'state', token: host, code })
  ).state.since;
  const abort = new AbortController();
  const post = async (body) =>
    fetch(origin + '/api/mayhem', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: abort.signal,
    });
  for (const token of students.slice(2))
    void (async () => {
      if (blocked) {
        while (!abort.signal.aborted) {
          await Promise.all(
            [0, 160].map(async (pause) => {
              await sleep(pause);
              const r = await post({
                code,
                token,
                action: 'state',
                compactMini: true,
              });
              await r.arrayBuffer();
            }),
          );
        }
        return;
      }
      while (!abort.signal.aborted) {
        const response = await post({
          code,
          token,
          action: 'arena-feed',
          since,
        });
        if (!response.ok) throw Error('Bot stream ' + response.status);
        for await (const line of response.body) {
        }
      }
    })().catch(() => {});
  let botSeq = 0;
  const timer = setInterval(() => {
    const n = ++botSeq;
    students.slice(2).forEach((token, i) => {
      setTimeout(
        () =>
          post({
            action: 'mini-input',
            code,
            token,
            phase: 'mini',
            since,
            compactMini: true,
            packet: {
              seq: n,
              x: n % 6 < 3 ? 1 : -1,
              y: 0,
              attract: false,
              lease: true,
            },
          })
            .then((r) => r.arrayBuffer())
            .catch(() => {}),
        i * 10,
      );
    });
  }, 450);
  await Promise.all(pages.map((p) => p.nav()));
  for (let i = 0; i < 100; i++) {
    const ok = await Promise.all(
      pages.map((p) => p.evalJs('window.trace?.length||0')),
    );
    if (ok.every((n) => n > 3)) break;
    if (i === 99) throw Error('No drawings ' + ok);
    await sleep(100);
  }
  await sleep(700);
  const events = [];
  for (let n = 0; n < 18; n++) {
    const dir = [1, -1, 0, -1, 1, 0][n % 6];
    const key =
      dir > 0
        ? 'ArrowRight'
        : dir < 0
          ? 'ArrowLeft'
          : events.at(-1).dir > 0
            ? 'ArrowRight'
            : 'ArrowLeft';
    if (dir && events.at(-1)?.dir) {
      await pages[0].evalJs(
        'window.dispatchEvent(new KeyboardEvent("keyup",{code:' +
          JSON.stringify(events.at(-1).dir > 0 ? 'ArrowRight' : 'ArrowLeft') +
          '}))',
      );
    }
    if (dir && events.at(-1)?.dir) await sleep(25);
    const t = await pages[0].evalJs(
      '(()=>{const t=performance.timeOrigin+performance.now();window.dispatchEvent(new KeyboardEvent(' +
        JSON.stringify(dir ? 'keydown' : 'keyup') +
        ',{code:' +
        JSON.stringify(key) +
        ',bubbles:true}));return t;})()',
    );
    events.push({ t, dir });
    await sleep(950);
  }
  const traces = await Promise.all(pages.map((p) => p.evalJs('window.trace')));
  const updates = await Promise.all(pages.map(p=>p.evalJs('window.updates')));
  clearInterval(timer);
  abort.abort();
  for (const [i, trace] of traces.entries()) {
    const samples = { start: [], stop: [] };
    // Inspect every draw in the sustained part of each move. Waiting for a
    // visible heading change excludes the intended pause at each reversal.
    let jumps = 0, reversals = 0, freezes = 0, steadyFrames = 0;
    const frameGaps = [];
    for (let k=1;k<trace.length;k++) {
      if (trace[k][0]>=events[0].t) frameGaps.push(trace[k][0]-trace[k-1][0]);
    }
    frameGaps.sort((a,b)=>a-b);
    for (const { t, dir } of events) {
      const j = trace.findIndex(([time]) => time >= t);
      for (
        let k = Math.max(j, 2);
        k < trace.length && trace[k][0] < t + 930;
        k++
      ) {
        const dx = trace[k][1] - trace[k - 1][1];
        const ok = dir
          ? dir * dx > 0.35
          : trace[k][0] > t + 20 &&
            Math.abs(dx) < 0.24 &&
            Math.abs(trace[k + 1]?.[1] - trace[k][1]) < 0.24 &&
            Math.abs(trace[k + 2]?.[1] - trace[k + 1]?.[1]) < 0.24;
        if (ok) {
          samples[dir ? 'start' : 'stop'].push(Math.round(trace[k][0] - t));
          if (i && trace[k][0]-t>500) {
            const write = [...steering].find(([,v])=>v.sent>=t-1 && v.dir===dir && v.applied);
            const received = write && updates[i].find(([at,seq])=>at>=t && seq>=write[0]);
            if (received) console.log('slow movement (ms from input)',{
              sent:Math.round(write[1].sent-t), applied:Math.round(write[1].applied-t),
              received:Math.round(received[0]-t),drawn:Math.round(trace[k][0]-t)
            });
          }
          let still = 0;
          if (dir) for (let j=k+1;j<trace.length && trace[j][0]<t+925;j++) {
            const dt=trace[j][0]-trace[j-1][0];
            if(dt<=0)continue;
            const distance=(trace[j][1]-trace[j-1][1])*dir;
            steadyFrames++;
            if(Math.abs(distance)>0.3*dt*1.6+1) jumps++;
            if(distance < -0.5) reversals++;
            const previous=still;
            still=distance>=-0.1 && distance<0.1 ? still+dt : 0;
            if(still>=100 && previous<100)freezes++;
          }
          break;
        }
      }
    }
    console.log(['student', 'peer', 'teacher'][i], JSON.stringify({...samples,jsHeapMiB:Math.round(await pages[i].evalJs('performance.memory.usedJSHeapSize')/1048576),frameP50:frameGaps[Math.ceil(frameGaps.length*.5)-1],frameP99:frameGaps[Math.ceil(frameGaps.length*.99)-1],steadyFrames,jumps,reversals,freezes,frameP95:frameGaps[Math.ceil(frameGaps.length*.95)-1],frameMax:frameGaps.at(-1)}));
    assert.ok(steadyFrames > 0, 'no sustained movement was sampled');
    assert.equal(jumps, 0, 'character jumped during held steering');
    assert.equal(reversals, 0, 'character reversed during held steering');
    assert.equal(freezes, 0, 'character froze for 100 ms during held steering');
    assert.equal(
      samples.start.length + samples.stop.length,
      events.length,
      'a transition was not observed within the 930 ms measurement window',
    );
  }
  assert.ok(acceptedInputs > 250, 'classroom steering load was missing');
  assert.ok(
    blocked ? frames === 0 : feeds >= 31 && frames > 2000,
    'classroom feed load was missing',
  );
  console.log({ feeds, frames, acceptedInputs, blocked, oneWay, omittedFrames });
  sock.close();
} finally {
  shuttingDown=true;
  worker?.kill();
  proc.kill('SIGKILL');
  server.closeAllConnections();
  server.close();
  upstream.closeAllConnections();
  upstream.close();
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100,
  });
}
