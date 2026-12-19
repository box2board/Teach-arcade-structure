import test from 'node:test';
import assert from 'node:assert/strict';
import {Challenge,TimeBank,RULES,formatTime} from '../public/arcade-pass/engine.js';
import {GAMES} from '../public/arcade-pass/games.js';
import {QUESTION_SETS,loadQuestionSet} from '../public/review-lab/catalog.js';
import {availabilityId} from '../public/assets/scripts/availability-paths.js';
import {existsSync} from 'node:fs';
import {coverHTML,resolveCover} from '../public/multiplayer/covers/cover.js';
const synthetic={id:'test',questions:Array.from({length:10},(_,i)=>({id:'q'+i,question:'Question '+i,choices:['One','Two','Three','Four'],answer:i===0?[0,2]:1}))};
const perfect=(c)=>c.question.answer;
const memory=()=>{let value=null;return {getItem:()=>value,setItem:(_,v)=>{value=v;}};};
test('ten distinct correct answers; one miss reappears, no double-submit reward',()=>{
 const c=new Challenge(synthetic,()=>0.99999);
 assert.equal(c.submit(0).correct,false);assert.equal(c.count,0);
 assert.equal(c.submit([0,2]),null);c.next();
 while(c.count<9){assert.equal(c.submit(perfect(c)).correct,true);assert.equal(c.submit(perfect(c)),null);c.next();}
 assert.equal(c.question.id,'q0');
 assert.equal(c.submit([0,2]).correct,true);assert.equal(c.count,10);assert.equal(c.complete,true);assert.equal(c.submit(0),null);assert.equal(c.attempts,11);
});
test('short, malformed or duplicate-question banks do not qualify',()=>{
 assert.throws(()=>new Challenge({...synthetic,questions:synthetic.questions.slice(0,9)}));
 assert.throws(()=>new Challenge({...synthetic,questions:[...synthetic.questions.slice(0,9),synthetic.questions[0]]}));
});
test('clock remains still outside a game; return saves remaining time; reload recovers',()=>{
 let now=1000;const storage=memory();let b=new TimeBank({storage,now:()=>now});
 assert.equal(b.start(),false);assert.equal(b.award(),true);assert.equal(b.remaining,300000);
 now+=50000;assert.equal(b.remaining,300000);assert.equal(b.start(),true);assert.equal(b.start(),false);
 now+=23000;assert.equal(b.remaining,277000);b.stop();now+=9000;assert.equal(b.remaining,277000);
 b=new TimeBank({storage,now:()=>now});assert.equal(b.remaining,277000);assert.equal(b.start(),true);
 now+=7000;b=new TimeBank({storage,now:()=>now});assert.equal(b.remaining,270000);assert.equal(b.active,false);
 b.start();now+=270001;assert.equal(b.remaining,0);assert.equal(b.stop(),0);assert.equal(b.start(),false);
});
test('three full awards max; no awards while playing',()=>{
 let now=0;const b=new TimeBank({storage:memory(),now:()=>now});
 for(let i=0;i<3;i++)assert.equal(b.award(),true);
 assert.equal(b.remaining,RULES.maxMs);assert.equal(b.award(),false);b.start();assert.equal(b.award(),false);
 now+=300000;b.stop();assert.equal(b.award(),true);assert.equal(b.remaining,RULES.maxMs);
});
test('corrupt and inaccessible storage safely degrade',()=>{
 const b=new TimeBank({storage:{getItem:()=>'{bad',setItem:()=>{throw Error('denied')}}});assert.equal(b.remaining,0);assert.equal(b.award(),true);
 const c=new TimeBank({storage:{getItem:()=>JSON.stringify({version:1,balance:999999999,deadline:null})}});assert.equal(c.remaining,RULES.maxMs);
 assert.equal(formatTime(299999),'5:00');assert.equal(formatTime(1),'0:01');assert.equal(formatTime(-1),'0:00');
});
test('real shared question sets load and can complete without importing private sets',async()=>{
 for(const id of ['constitution-basics','scientific-method','linear-equations','elementary--math--3--multiplication-facts','ela--literature-literary-analysis--plot-and-narrative-structure']){
  assert(QUESTION_SETS.some(s=>s.id===id));const set=await loadQuestionSet(id);const c=new Challenge(set);
  for(let i=0;i<10;i++){assert(c.submit(c.question.answer).correct);if(!c.complete)c.next();}
  assert.equal(c.complete,true);
 }
});
test('every registered game has existing route, availability ID and local preview',()=>{
 for(const g of GAMES){
  assert(availabilityId(g.path),'Missing availability ID '+g.path);
  assert(existsSync(new URL('../public'+g.path+'index.html',import.meta.url)));
  assert(existsSync(new URL('../public/arcade-pass/'+g.image,import.meta.url)));
 }
});

test('initial Arcade Pass lineup contains only RV Road Trip Mayhem',()=>{
 assert.deepEqual(GAMES.map(g=>g.id),['rv']);
 assert.equal(GAMES[0].path,'/brain-arcade/rv-road-trip-mayhem/');
});

test('exiting and restarting games repeatedly preserves unused play time',()=>{
 let now=1000;const b=new TimeBank({storage:memory(),now:()=>now});
 assert(b.award());assert(b.start());now+=12_000;assert.equal(b.stop(),288_000);
 now+=45_000;assert.equal(b.remaining,288_000);assert(b.start());
 now+=90_000;assert.equal(b.stop(),198_000);now+=30_000;assert.equal(b.remaining,198_000);
 assert(b.start());now+=198_001;assert.equal(b.stop(),0);assert(!b.start());
});
test('student-eligible question sets use the shared Host a Game cover resolver',()=>{
 const eligible=QUESTION_SETS.filter(s=>s.questionCount>=RULES.correctRequired&&s.visibility!=='private'&&!s.id.startsWith('teacher:'));
 assert(eligible.length>12);
 const covers=new Set(eligible.map(set=>resolveCover(set)));
 assert(covers.size>10);
 for(const set of eligible){
  const id=resolveCover(set);assert.match(id,/^[a-z0-9-]+$/);
  assert(coverHTML(set,true).includes('/multiplayer/covers/'+id+'.webp"'));
 }
});
