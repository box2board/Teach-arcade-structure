import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coverHTML} from '../../public/multiplayer/covers/cover.js';
import vm from 'node:vm';
import {openRoomDatabase} from './database/sqlite.js';
import {flagshipWorld} from './individual.js';

// Exercise the Studio script and actual room adapters with a synthetic Cabinet
// choice. No teacher account, cookies or outbound requests are needed.
const html=readFileSync(new URL('../../public/multiplayer/individual/studio.html',import.meta.url),'utf8');
const script=html.split('<script type="module">')[1].split('</script>')[0]
 .replace(/^import .*cover\.js';/m,'')
 .replace(' addLiveCatalog();','');
const set={id:crypto.randomUUID(),title:'Class <A>',subject:'Math',questions:[
 {question:'Pick the even numbers',choices:['2','3','4','5'],answer:[0,2],explanation:'Divisible by two'},
 {question:'One plus two?',choices:['1','2','3','4'],answer:2}
]};
import {loadQuestionSet,QUESTION_SETS} from '../../public/review-lab/catalog.js';
import {countFor,makeDeck} from '../../public/multiplayer/individual/world/deck.js';
const ready=await loadQuestionSet('scientific-method');
for(const source of ['private','ready']){
 const mode='world';
 const adapter=flagshipWorld;
 const db=openRoomDatabase(':memory:');
 const events={},app={addEventListener:(name,f)=>events[name]=f,querySelector:()=>({focus(){}})};
 let target,ack=0,created,submitted,destination;
 const cabinet={focus(){},postMessage(msg,origin){assert.equal(msg.type,'teach-arcade-set-accepted');assert.equal(origin,target.origin);ack++}};
 const ctx=vm.createContext({URLSearchParams,console,crypto,coverHTML,refreshClassroomCovers(){},
  location:{hostname:'play.teacharcade.com',search:'?classroom=1',assign:x=>destination=x},
  document:{querySelector:()=>({remove(){}}),addEventListener(){}},
  window:{scrollTo(){},open(url){target=new URL(url);return cabinet},addEventListener:app.addEventListener},
  localStorage:{getItem(){},setItem(k,v){assert(!v.includes(set.title))}},
  sessionStorage:{setItem(k,v){assert.equal(k,'individual:host');assert(!v.includes(set.title))}},
  fetch:async(path,options)=>{
   assert.equal(path,'/api/multiplayer');
   submitted=JSON.parse(options.body);
   created=adapter.handle({db,createCode:'654321',input:submitted});
   return {ok:created.status===201,json:async()=>created.payload};
  },alert:m=>assert.fail(m)});
 ctx.document.querySelector=sel=>sel==='#app'?app:{remove(){}};
 vm.runInContext(script,ctx);
 assert.match(app.innerHTML,/class="set-cover"/);
 assert.match(app.innerHTML,/subjectFilter/);
 const click=(act,id)=>events.click({target:{closest:()=>({dataset:{act,id}})}});
 if(source==='private'){
 await click('tab','My sets');assert.equal(target.searchParams.get('view'),'mine');
 await click('create');assert.equal(target.searchParams.get('create'),'1');
 const msg={source:cabinet,origin:target.origin,data:{type:'teach-arcade-classroom-set',set}};
 events.message({...msg,origin:'https://other.invalid'});events.message({...msg,source:{}});
 assert.equal(ack,0);
 events.message(msg);events.message(msg);assert.equal(ack,1);
 assert.match(app.innerHTML,/Class &lt;A&gt;/);
 }else{
  ctx.catalog={loadQuestionSet,QUESTION_SETS:QUESTION_SETS.filter(q=>q.id==='scientific-method')};
  await vm.runInContext('catalogModule=catalog;addLiveCatalog()',ctx);
  await click('detail','scientific-method');
  vm.runInContext('selection=[1,3,5,7,9,11,13]',ctx);
 }
 await click('useSelection');await click('pick',mode);
 await vm.runInContext('createClassroom()',ctx);
 assert.equal(submitted.game,adapter.id);
 assert.equal(destination,'index.html?code=654321');
 const act=(action,token,extra={})=>adapter.handle({db,createCode:action==='create'?'789012':null,input:{action,code:'654321',token,...extra}});
 assert.equal(act('room-questions','wrong').status,403);
 const student=act('join',null,{name:'Quiz',joinId:crypto.randomUUID()}).payload.token;
 const bank=act('room-questions',student).payload.bank;
 const expected=source==='private'?set.questions:[1,3,5,7,9,11,13].map(i=>ready.questions[i]);
 assert.equal(created.payload.state.individual.options.minutes,10);
 assert.deepEqual(bank.questions.map(q=>q.question),expected.map(q=>q.question));
 assert(!JSON.stringify(created.payload.state).includes(expected[0].question));
 for(let i=1;i<32;i++){
  const token=act('join',null,{name:'Student '+i,joinId:crypto.randomUUID()}).payload.token;
  const deck=makeDeck(act('room-questions',token).payload.bank);
  const seen=new Set();
  for(const t of [0,1,2,undefined,0,2]){
   assert.equal(countFor(t),t===0?1:3);
   for(let j=0;j<countFor(t);j++){
    const q=deck.next(t===1),original=expected.find(x=>x.question===q.prompt);
    assert(original&&!seen.has(q.prompt));seen.add(q.prompt);
    if(seen.size===expected.length)seen.clear();
    const keys=[].concat(original.answer);
    assert(q.check(new Set(keys)));assert(!q.check(new Set()));
    if(keys.length>1)assert(!q.check(new Set(keys.slice(1))));
    for(const k of keys)assert(q.options.some(o=>o.id===k&&o.label===original.choices[k]));
   }
  }
 }
 const host=created.payload.token;
 assert.equal(act('start',host).status,200);assert.equal(act('finish',host).status,200);
 assert.equal(act('room-questions',student).status,404);
 const next=act('create',host,{repeat:true,game:adapter.id}).payload;
 assert.equal(next.state.roster.length,0);
 assert.deepEqual(next.state.individual.options,created.payload.state.individual.options);
 assert.deepEqual(act('room-questions',next.token,{code:next.state.code}).payload.bank,bank);
 console.log(adapter.id,'Cabinet selection, privacy, start and replay passed');
}
