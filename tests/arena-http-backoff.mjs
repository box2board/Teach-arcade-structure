import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaHttp} from '../public/multiplayer/lib/arena-http.js';
import {postSession} from '../public/multiplayer/lib/session-network.js';

test('a rate-limited HTTPS classroom pauses each seat, then resumes with current controls',async()=>{
  let time=0, requests=0;
  const seats=Array.from({length:31},(_,index)=>createArenaHttp({
    now:()=>time,random:()=>index/31,
    fetchImpl:async()=>{requests++;return time<2000 ? new Response(null,{status:429,headers:{'Retry-After':'2'}}) : Response.json({ok:true});}
  }));
  const poll=seat=>postSession('/api/mayhem',{action:'state'},{fetchImpl:seat.request});
  assert.ok((await Promise.all(seats.map(poll))).every(r=>r.status===429));
  for(time=100;time<2000;time+=100) await Promise.all(seats.map(poll));
  assert.equal(requests,31);
  await Promise.all(seats.map(poll));
  assert.equal(requests,32);
  time=2300;
  assert.ok((await Promise.all(seats.map(poll))).every(r=>r.ok));
});

test('empty 429 without a retry hint increases backoff on repeated failures',async()=>{
  let time=0;
  const seat=createArenaHttp({now:()=>time,random:()=>0,fetchImpl:async()=>new Response(null,{status:429})});
  await seat.request();assert.equal(seat.remaining(),250);
  time=250;await seat.request();assert.equal(seat.remaining(),500);
});
