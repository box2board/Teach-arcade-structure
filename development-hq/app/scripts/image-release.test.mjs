import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import sharp from 'sharp';
import encoded from '../lib/image-inventory.js';
import {prepareRelease,stage,changes,digest} from '../lib/image-release.js';

const {rows}=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')));
const old=rows.find(r=>r.cards.length),target=old.cards[0];
const next=rows.find(r=>r.id&&r!==old&&r.status==='approved');
const plan={version:1,original:old.key,fingerprints:old.variants.map(v=>v[2]),targets:[target],id:next.id};
const credit={title:'Test art',creator:'Example',url:'https://example.org/source',licenseUrl:'https://example.org/terms',license:'CC0',confirmed:true,attribution:'Example'};
const png=await sharp({create:{width:1000,height:500,channels:3,background:'#4a77bb'}}).png().toBuffer();
test('resizes, removes metadata, derives immutable paths and supports standalone uploads',async()=>{
  const r=await prepareRelease({version:1,credit,targets:[]},rows,png);
  const meta=await sharp(r.output).metadata();
  assert.deepEqual([meta.width,meta.height,meta.format,meta.exif],[640,360,'webp',undefined]);
  assert.equal(r.id,'hq-'+digest(r.output).slice(0,24));
  assert.equal(Object.keys(changes(r,{additions:[]})).length,2);
});
test('reject invalid inputs, unapproved art and unrelated assignments',async()=>{
  for(const candidate of [{...plan,fingerprints:[]},{...plan,targets:['../bad']},{...plan,id:'none'},{...plan,targets:[]},{...plan,targets:[target,target]}])
    await assert.rejects(prepareRelease(candidate,rows));
  for(const candidate of [{...credit,license:'unknown'},{...credit,confirmed:false},{...credit,url:'javascript:void(0)'}])
    await assert.rejects(prepareRelease({...plan,credit:candidate},rows,png));
  for(const data of [Buffer.from('<svg/>'),Buffer.alloc(3500001),await sharp(png).resize(100).png().toBuffer()])
    await assert.rejects(prepareRelease({...plan,credit},rows,data));
});
test('replace one card without altering its siblings, reject stale inventory and create only draft PRs',async()=>{
  const r=await prepareRelease(plan,rows);
  const updates=changes(r,{placements:{keep:'same'}});
  assert.deepEqual(JSON.parse(updates['data/images/placements.json']),{keep:'same',[target]:next.id});
  const writes=[];
  async function request(path,data){
    if(path.startsWith('/contents/'))return {content:Buffer.from(path.includes('inventory')?'"'+encoded+'"':'{}').toString('base64')};
    if(data)writes.push([path,data]);
    return {sha:'abc',html_url:'https://example.org/review'};
  }
  await assert.rejects(stage(r,'stale',request));
  assert.equal(writes.length,0);
  await stage(r,encoded,request,'test');
  assert.match(writes.at(-2)[1].ref,/^refs\/heads\/hq-images\/[a-f0-9]{24}$/);
  assert.equal(writes.at(-1)[1].draft,true);
  assert.deepEqual(writes.map(w=>w[0]),['/git/blobs','/git/trees','/git/commits','/git/refs','/pulls']);
});
