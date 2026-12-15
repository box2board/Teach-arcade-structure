import assert from 'node:assert/strict';
import {test} from 'node:test';
import local from '../public/multiplayer/covers/index.js';
import {refreshClassroomCovers,coverHTML,resolveCover} from '../public/multiplayer/covers/cover.js';

test('Studio refresh only consumes complete v1 releases from the website',async t=>{
  const id=Object.keys(local.sets)[0];
  const original=resolveCover({id});
  const website='https://www.teacharcade.com/multiplayer/covers/';
  const hostname='play.teacharcade.com';
  const image={style:{},hasAttribute:()=>true,getAttribute:()=>'',setAttribute:t.mock.fn()};
  const originalFetch=globalThis.fetch;
  globalThis.location={hostname:'preview.vercel.app'};
  globalThis.document={querySelectorAll:()=>[image]};
  let update;
  const load=t.mock.fn(async (url,options)=>{
    assert.equal(url,website+'library-v1.json');
    assert.equal(options.credentials,'omit');
    return {ok:true,json:async()=>update};
  });
  globalThis.fetch=load;
  t.after(()=>{globalThis.fetch=originalFetch;delete globalThis.document;delete globalThis.location});
  const refresh=()=>refreshClassroomCovers(()=>({id}));
  assert.equal(await refresh(),false);
  assert.equal(load.mock.callCount(),0);
  globalThis.location.hostname=hostname;
  for(const breakIndex of [
    m=>m.version++,m=>delete m.sets[id],m=>m.sets[id]=-1,
    m=>m.assets[0]='../unsafe',m=>m.hashes[0]='bad',m=>m.topics=null
  ]){
    update=structuredClone(local);
    breakIndex(update);
    assert.equal(await refresh(),false);
    assert.equal(resolveCover({id}),original);
    assert.equal(image.setAttribute.mock.callCount(),0);
  }
  update=structuredClone(local);
  update.sets[id]=update.assets.length;
  update.assets.push('new-photo');
  update.hashes.push('abcdef0123456789');
  assert.equal(await refresh(),true);
  assert.deepEqual(image.setAttribute.mock.calls[0].arguments,['data-src',website+'new-photo.webp?v=abcdef0123456789']);
  assert.equal(resolveCover({sourceSetId:id}),'new-photo');
  assert.equal(resolveCover({coverId:'new-photo'}),'new-photo');
  assert(!coverHTML({coverId:'https://invalid.example/a'}).includes('invalid.example'));
  assert(coverHTML({id}).includes('data-backup="/multiplayer/covers/'+original+'.webp"'));
});
