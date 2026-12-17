import test from 'node:test';
import assert from 'node:assert/strict';
import {inspect,seal,receipt,publish,reverse} from '../lib/image-approval.js';
import {changes} from '../lib/image-release.js';
function fixture(){
  const data={source:'stage',base:'base',branch:'hq-images/123',id:'replacement',before:[['science','old'],['/tile',null]],after:{science:'replacement','/tile':'replacement'}};
  const pr={body:'<!-- image-receipt:'+seal(data,'test')+' -->',base:{ref:'main'},state:'open',draft:true,node_id:'draft',head:{ref:data.branch,repo:{full_name:'box2board/Teach-arcade-structure'},sha:'tested'}};
  const fixtures={
    '/pulls/12':pr,'/commits/main':{sha:'base'},
    '/actions/workflows/hq-images.yml/runs?event=push&head_sha=stage':{workflow_runs:[{head_sha:'stage',head_branch:data.branch,id:1,conclusion:'success'}]},
    '/actions/runs/1/jobs':{jobs:[{name:'Verified image build tested',conclusion:'success'}]},
    '/commits/tested/status':{state:'success',statuses:[{context:'Vercel – teach-arcade-structure',state:'success'}]},
    '/deployments?sha=tested&per_page=30':[{environment:'Preview',sha:'tested',id:2}],
    '/deployments/2/statuses':[{state:'success',environment_url:'https://teach-arcade-structure-test.vercel.app/'}],
    graphql:{data:{markPullRequestReadyForReview:{pullRequest:{id:'draft'}}}},
    '/pulls/12/merge':{merged:true,sha:'merged'}
  };
  const writes=[];
  return {data,fixtures,writes,request:async(path,body,method)=>{
    assert.ok(Object.hasOwn(fixtures,path),path);if(body)writes.push([path,body,method]);return fixtures[path];
  }};
}
test('verified preview is read-only and explicit publish pins the tested SHA',async()=>{
  const {request,writes}=fixture();
  assert.equal((await inspect(12,'test',request)).sha,'tested');assert.equal(writes.length,0);
  assert.equal(await publish(12,'tested','test',request),'merged');
  assert.equal(writes.length,2);assert.deepEqual(writes[1],['/pulls/12/merge',{sha:'tested',merge_method:'merge'},'PUT']);
});
test('stale, altered, cross-repo, failed and unverified previews fail before any mutation',async()=>{
  for(const change of [
    f=>f['/pulls/12'].body=f['/pulls/12'].body.replace('receipt:', 'receipt:a'),
    f=>f['/pulls/12'].head.sha='unreviewed',
    f=>f['/pulls/12'].head.repo.full_name='other/repo',
    f=>f['/commits/main'].sha='new',
    f=>f['/actions/runs/1/jobs'].jobs=[],
    f=>f['/commits/tested/status'].state='failure',
    f=>f['/deployments/2/statuses'][0].environment_url='https://example.org'
  ]){
    const {request,writes,fixtures}=fixture();change(fixtures);
    await assert.rejects(publish(12,'tested','test',request));assert.equal(writes.length,0);
  }
  const {request,writes,fixtures}=fixture();
  assert.throws(()=>receipt(fixtures['/pulls/12'].body,'wrong'));
  await assert.rejects(publish(12,'other','test',request));assert.equal(writes.length,0);
});
test('restore removes new overrides, preserves siblings and protects later edits',()=>{
  const {data}=fixture(),files={placements:{science:'replacement',history:'safe'},tiles:{'/tile':'replacement'}};
  const rows=[{id:'old',status:'approved'}];
  const result=changes(reverse(data,files,rows),files);
  assert.deepEqual(JSON.parse(result['data/images/placements.json']),{science:'old',history:'safe'});
  assert.deepEqual(JSON.parse(result['data/images/tiles.json']),{});
  assert.throws(()=>reverse(data,files,[]));files.placements.science='later';
  assert.throws(()=>reverse(data,files,rows));
});
