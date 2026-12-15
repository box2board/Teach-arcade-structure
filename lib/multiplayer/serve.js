import {gzipSync} from 'node:zlib';
import {attachArenaSockets} from './arena-sockets.js';
import {createActiveArenas} from './active-arenas.js';
import {replayControls} from './room.js';
import {getMiniGame} from './minigames.js';
import {advance} from '../../public/multiplayer/mayhem/rules.js';
import {streamArena} from './arena-feed.js';
import {joinPath} from '../../public/multiplayer/lib/join-link.js';
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiPaths, json, serveSession } from './http.js';
import { openRoomDatabase } from './database/sqlite.js';

const root = fileURLToPath(new URL('../../public/',import.meta.url));
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const reviewEnabled = process.env.MIDWAY_REVIEW==='true';
const proxyKey = process.env.MULTIPLAYER_SERVICE_SECRET;
const databasePath = process.env.MIDWAY_DB || ':memory:';
if (process.env.NODE_ENV==='production' && !reviewEnabled && (!proxyKey || databasePath===':memory:')) {
  throw Error('Set the multiplayer proxy key and durable room database path before starting production.');
}
const continuous=process.env.MIDWAY_CONTINUOUS==='true';
const db = openRoomDatabase(databasePath,{exclusive:continuous});
db.arenaSocketAvailable=continuous && !proxyKey;
db.expire(Date.now());
if(continuous){
  const save=db.prepare('UPDATE mayhem_rooms SET state=?,revision=?,updated_at=? WHERE code=?');
  db.activeArenas=createActiveArenas({
    select:room=>{
      if(room.phase!=='mini' || room.boatsPilot)return;
      if(room.game==='bumper-boats' && process.env.MIDWAY_CONTINUOUS_BOATS!=='true')return;
      const engine=getMiniGame(room.game);
      if(engine?.checkpointKey)return engine;
    },
    initialize:r=>{if(r.pendingControls)replayControls(r);},
    checkpoint:(r,rev,now)=>save.bind(JSON.stringify(r),rev,now,r.code).run(),
    complete:(r,now)=>advance(r,now,Math.random)
  });
  for(const row of db.activeRows())db.activeArenas.start(JSON.parse(row.state),row.revision);
}
setInterval(() => db.expire(Date.now()), 3600000).unref();

function trusted(value) {
  if (!value || !proxyKey) return false;
  const expected = Buffer.from(proxyKey);
  const actual = Buffer.from(value);
  return actual.length===expected.length && timingSafeEqual(actual,expected);
}

async function handle(req,res) {
  const proxied = trusted(req.headers['x-midway-proxy-key']);
  const base = proxied ? req.headers['x-midway-origin'] :
    (req.headers['x-forwarded-proto']==='https' ? 'https://' : 'http://')+req.headers.host;
  const url = new URL(req.url,base);
  if (url.pathname==='/health') return json({ok:true});
  if (apiPaths.has(url.pathname)) {
    if (proxyKey && !proxied) return json({error:'Connect through Teach Arcade.'},403);
    let body;
    let accounts;
    if (req.method==='POST') {
      const chunks=[];
      let length=0;
      for await (const chunk of req) {
        length+=chunk.length;
        if (length>1000000) return json({error:'Request too large.'},413);
        chunks.push(chunk);
      }
      body=Buffer.concat(chunks).toString('utf8');
      if (proxied) {
        let envelope;
        try { envelope=JSON.parse(body); }
        catch { return json({error:'Invalid request.'},400); }
        body=JSON.stringify(envelope.request);
        if (envelope.bank) accounts={configured:true,bank:() => envelope.bank};
      }
    }
    if ((!proxied || continuous) && url.pathname==='/api/mayhem' && body && req.method==='POST' &&
        (!req.headers.origin || req.headers.origin===url.origin)) {
      const input=JSON.parse(body);
      if(input.action==='arena-feed'){
        const read=async()=>{
          const response=await serveSession(new Request(url,{method:'POST',body:JSON.stringify({
            action:'state',code:input.code,token:input.token,compactMini:true
          })}),db);
          return {status:response.status,...await response.json()};
        };
        const active=db.activeArenas?.get(input.code);
        if(active && active.room.since===input.since){
          const initial=await read();
          if(initial.status!==200)return json({error:'Rejoin the room.'},initial.status);
          if(initial.state.phase!=='mini'||db.activeArenas.get(input.code)!==active)return json({error:'Round ended.'},409);
          if(active.listeners.size>=160)return json({error:'Too many arena viewers.'},429);
          if(res.destroyed)return;
          const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
          if(gzip)res.setHeader('Content-Encoding','gzip');
          res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'private, no-store, no-transform'});
          res.flushHeaders();
          const detach=()=>active.listeners.delete(write);
          const write=line=>{
            if(line===null){detach();res.end();}
            else if(!res.writableNeedDrain&&!res.destroyed){
              if(gzip && active.compressedLine!==line){
                active.compressedLine=line;
                active.compressed=gzipSync(line,{level:1});
              }
              res.write(gzip?active.compressed:line);
            }
          };
          active.listeners.add(write);
          res.once('close',detach);
        }else await streamArena(res,input,url.origin,read);
        return;
      }
    }
    return serveSession(new Request(url,{method:req.method,headers:req.headers,body}),db,{accounts,reviewEnabled:reviewEnabled&&!proxied});
  }
  if (req.method!=='GET' && req.method!=='HEAD') return new Response(null,{status:405});
  if (url.pathname==='/') return Response.redirect(new URL('/multiplayer/',url),302);
  // The school preview forwards multiplayer paths to the room service.
  const mount='/multiplayer/individual/content';
  const mounted=reviewEnabled && url.pathname.startsWith(mount+'/');
  const pathname = mounted ? url.pathname.slice(mount.length) : [joinPath, joinPath+'/'].includes(url.pathname) ? '/multiplayer/join/' : url.pathname;
  const allowed = ['/multiplayer','/mini-games/games/magnet-mayhem/core.js','/mini-games/vendor/','/mini-games/shared/midway-characters/'];
  if (mounted) allowed.push('/review-lab/slime-slinger/','/review-lab/question-decks.js',
    '/assets/images/teach-arcade-logo.png','/assets/images/review-lab/slime-slinger-pixel-768.webp','/review-lab/snow-day-defenders/','/review-lab/question-sets/',
    '/review-lab/catalog.js','/review-lab/bank-catalog.js','/review-lab/question-banks.js',
    '/review-lab/answers.js','/review-lab/answer-picker.js','/review-lab/topic-picker.', '/review-lab/set-filters.js',
    '/teacher/set-contract.js','/dev/snow-day-visuals/','/teach-arcade-visuals/',
    '/assets/vendor/three-0.162.0/three.module.js','/assets/images/homepage/snow-day-defenders-flat-768.webp');
  const coverArt=/^\/multiplayer\/covers\/[a-z0-9-]+\.webp$/.test(pathname);
  if (!allowed.some(prefix => pathname.startsWith(prefix))) return new Response(null,{status:404});
  const path = resolve(root,'.'+decodeURIComponent(pathname));
  if (!path.startsWith(resolve(root)+sep)) return new Response(null,{status:404});
  if (['/multiplayer','/multiplayer/join','/multiplayer/project','/multiplayer/mayhem'].includes(url.pathname)) {
    url.pathname+='/';
    return Response.redirect(url,302);
  }
  const file = pathname.endsWith('/') ? resolve(path,'index.html') : path;
  const type = mime[extname(file)];
  if (!type) return new Response(null,{status:404});
  if(mounted && pathname==='/dev/snow-day-visuals/classroom-game.js' && /\bgzip\b/.test(req.headers['accept-encoding']||'')){
    const compressed=await readFile(file+'.gz');
    return new Response(req.method==='HEAD'?null:compressed,{headers:{'Content-Type':type,'Content-Encoding':'gzip',Vary:'Accept-Encoding','Cache-Control':'private, max-age=0, must-revalidate'}});
  }
  let data = await readFile(file).catch(() => null);
  if (!data) return new Response(null,{status:404});
  if(mounted && ['.js','.html','.css'].includes(extname(file))){
    // Keep root-relative game imports inside the same preview mount.
    data=data.toString('utf8').replace(/(["'])(\/(?:assets|review-lab|dev|teach-arcade-visuals)\/)/g,'$1'+mount+'$2');
  }
  return new Response(req.method==='HEAD'?null:data,{headers:{...(coverArt?{'Cache-Control':'public, max-age=86400'}:{}),'Content-Type':type,'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
}

const server=createServer(async (req,res) => {
  let response;
  try { response=await handle(req,res); }
  catch (error) {
    console.error('Multiplayer request failed:',error.name);
    response=json({error:'Multiplayer could not respond. Try again.'},500);
  }
  if (!response) return;
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
});
if(continuous&&!proxyKey)attachArenaSockets(server,db.activeArenas);
server.listen(Number(process.env.PORT || 4173),'0.0.0.0');

