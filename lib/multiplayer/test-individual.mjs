import assert from 'node:assert/strict';
import {openRoomDatabase} from './database/sqlite.js';
import {snowDay,slimeSlinger} from './individual.js';
const db=openRoomDatabase(':memory:');
const code='123456';
const act=(action,token,extra={})=>snowDay.handle({db,createCode:action==='create'?code:null,input:{action,code,token,...extra}});
const host=act('create',null,{bank:'scientific-method'}).payload.token;
const players=Array.from({length:30},(_,i)=>({joinId:crypto.randomUUID(),name:'Student '+i}));
const tokens=players.map(p=>act('join',null,p).payload.token);
assert.equal(new Set(tokens).size,30);
assert.equal(act('join',null,players[0]).payload.token,tokens[0]);
assert.equal(act('start',tokens[0]).status,403);
assert.equal(act('start',host).payload.state.roster.length,30);
assert.equal(act('join',null,{name:'Late',joinId:crypto.randomUUID()}).status,409);
assert.equal(act('progress',tokens[2],{score:-1,stage:'Wave 1'}).status,400);
for(const [i,token] of tokens.entries())act('progress',token,{score:i,stage:'Wave 1'});
for(const score of [29,29,4])act('progress',tokens[0],{score,stage:'Wave 1'});
const board=act('state',host).payload.state.roster;
assert.deepEqual(board.slice(0,3).map(p=>[p.score,p.rank]),[[29,1],[29,1],[28,3]]);
assert(!JSON.stringify(board).includes(tokens[0]));
assert.equal(act('finish',tokens[1]).status,403);
act('finish',host);
assert.equal(act('progress',tokens[0],{score:500,stage:'Wave 3'}).payload.state.player.score,29);
db.expire(Date.now()+87000000);
assert.equal(act('state',host).status,404);
console.log('30 seats, ties, authorization, replay, finality and expiration passed');

const slime=(action,token,fields={})=>slimeSlinger.handle({
  db, createCode:action==='create'?(fields.repeat?'789012':'654321'):null,
  input:{action,token,code:'654321',...fields}
});
const options={loadQuestions:1,minutes:2,feedback:'retry'};
const settings={bank:'scientific-method',options,standings:'personal'};
assert.equal(slime('create',null,{...settings,options:{minutes:0}}).status,400);
const teacher=slime('create',null,settings).payload.token;
const seats=players.map(p=>slime('join',null,p).payload.token);
const start=slime('start',teacher).payload.state;
assert.equal(start.roster.length,30);
assert.ok(start.individual.deadline>Date.now()+119000);
function report(score,scoreVersion){
  return slime('progress',seats[0],{stage:'At the range',score,scoreVersion}).payload.state;
}
assert.equal(report(900,0).player.score,900);
assert.equal(report(600,1).player.score,600);
assert.equal(report(900,0).player.score,600);
assert.equal(report(600,1).roster.length,1);
assert.equal(slime('state',teacher).payload.state.roster[0].score,600);
slime('finish',teacher);
assert.equal(report(2000,2).player.score,600);
const again=slime('create',teacher,{repeat:true}).payload.state;
assert.deepEqual(again.individual.options,options);
assert.equal(again.individual.standings,'personal');
assert.equal(again.roster.length,0);
assert.equal(again.code,'789012');
console.log('Slime Slinger penalties, stale updates, timer, privacy and Host again passed');
