import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderTiles, family} from './tiles.mjs';
import {assigned,approved,placements} from './library.mjs';
import {loadCards} from '../resource-cards/catalog.mjs';
import {renderCard} from '../resource-cards/render.mjs';
import {gunzipSync} from 'node:zlib';
import data from '../../development-hq/app/lib/image-inventory.js';

test('legacy catalog replacements preserve controls and restore the original responsive tag',()=>{
  const html='<a href="/brain-arcade/chess/"><img src="/assets/images/brain-arcade/chess-flat-768.webp" srcset="example 384w" alt="Chess"></a>';
  const key=family('/assets/images/brain-arcade/chess-flat-384.webp');
  const rules={[key]:'commons-earthrise'};
  const result=renderTiles(html,rules);
  assert.match(result,/href="\/brain-arcade\/chess\/"/);
  assert.match(result,/commons-earthrise.webp/);
  assert.doesNotMatch(result,/srcset/);
  assert.equal(renderTiles(result,rules),result);
  assert.equal(renderTiles(result,{}),html);
  assert.throws(()=>renderTiles(html,{[key]:'https://invalid.example/other'}));
});
test('all selected resources render a registered local image without a stale variant',async()=>{
  const map=await loadCards();
  for(const id of Object.keys(placements)){
    const r=map.get(id);
    assert.equal(r.image,approved.get(assigned(id).libraryId).path);
    assert.equal(r.imageSrcset,undefined);
    const tag=renderCard(r,{view:'topic'});
    assert(tag.includes('width="640" height="360"'));
    assert(!tag.includes('srcset='));
  }
});
test('admin data stays behind the existing server authorization check',()=>{
  const page=readFileSync('development-hq/app/app/images/page.jsx','utf8');
  assert(page.indexOf('await requireAdmin()')>=0&&page.indexOf('await requireAdmin()')<page.indexOf('JSON.parse('));
  const {report,rows}=JSON.parse(gunzipSync(Buffer.from(data,'base64')));
  assert.equal(report.files,rows.reduce((sum,r)=>sum+r.variants.length,0));
  assert.equal(report.missing.length,0);
  assert.equal(report.duplicates.length,0);
  assert.equal(rows.filter(r=>r.id).length,approved.size);
  const publicData=JSON.parse(readFileSync('public/image-library/collection.json'));
  assert(!publicData.additions.some(r=>'reviewedBy' in r||'note' in r));
});

test('subject and topic navigation uses reviewed local images, with variety within a page',()=>{
  const {rows}=JSON.parse(gunzipSync(Buffer.from(data,'base64')));
  const pages=new Set(rows.flatMap(r=>r.uses).filter(p=>p==='/index.html'||p.startsWith('/subjects/')&&p.endsWith('.html')));
  const paths=new Set([...approved.values()].map(r=>r.path));
  let checked=0;
  for(const page of pages){
    const seen=new Set();
    const html=readFileSync('public'+page,'utf8');
    for(const [tag] of html.matchAll(/<img\b[^>]*class="(?:topic-flat-art|subject-tile-art)\b[^>]*>/g)){
      const src=tag.match(/\ssrc="([^"]+)"/)?.[1];
      assert(paths.has(src),page+' missing registered artwork '+src);
      assert(!seen.has(src),page+' repeats '+src);
      assert(!tag.includes('srcset='),page+' still has alternate sources');
      seen.add(src);
      checked++;
    }
    if(seen.size)assert(html.includes('/image-library/fallback.js')&&html.includes('class="library-credits"'),page);
  }
  assert(checked>=349);
});
