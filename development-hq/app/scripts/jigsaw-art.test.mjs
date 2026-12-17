import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const base=new URL('../../../public/brain-arcade/jigsaw-puzzle/',import.meta.url);
test('every jigsaw choice has a matching, fully decodable image and thumbnail',async()=>{
  const html=readFileSync(new URL('index.html',base),'utf8');
  const game=readFileSync(new URL('game.js',base),'utf8');
  const ids=[...html.matchAll(/data-picture="([\w-]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,50);
  for(const id of ids){
    assert.ok(html.includes('/assets/'+id+'-thumb.webp'));
    assert.ok(game.includes('/assets/'+id+'.webp'));
    for(const suffix of ['','-thumb']){
      const input=sharp(fileURLToPath(new URL('assets/'+id+suffix+'.webp',base)),{failOn:'warning'});
      const {width,height,format}=await input.metadata();
      assert.equal(format,'webp');
      assert.equal(width,height,id);
      assert.ok(width>=(suffix?320:1024),id);
      await input.raw().toBuffer();
    }
  }
});
