import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import {streamArena} from '../lib/multiplayer/arena-feed.js';

class Receiver extends EventEmitter {
  frames=[];
  setHeader(){}
  write(line){this.frames.push(JSON.parse(line));}
  end(){this.emit('finish');}
}
test('each viewer authenticates, shares only arena fields, and leaves at round end',async()=>{
  const state={code:'123456',since:10,phase:'mini',now:20,revision:4,
    player:{miniPlayerId:'fox'},question:['private'],minigame:{players:[{id:'fox'}]}};
  const a=new Receiver(), b=new Receiver();
  let reads=0,peerReads=0;
  const first=streamArena(a,{since:10},'test',async()=>({state:++reads<3 ? state : {...state,phase:'finished'}}));
  await wait(0);
  const second=streamArena(b,{since:10},'test',async()=>{peerReads++;return {state};});
  await Promise.all([first,second]);
  assert.equal(peerReads,1);
  assert.deepEqual(a.frames,b.frames);
  assert.equal(a.frames.length,2);
  assert.deepEqual(Object.keys(a.frames[0]).sort(),['minigame','now','revision']);
  for(const invalid of [{status:403},{state:{...state,player:undefined}},{state:{...state,since:32}}]){
    const res=new Receiver();await streamArena(res,{since:10},'test',async()=>invalid);
    assert.ok(res.statusCode>=400);
    assert.equal(res.frames.length,0);
  }
});
