import {teacherBank,setInput} from '/teacher/set-contract.js';
const randomUUID=()=>crypto.randomUUID();
const randomInt=(min,max)=>min+Math.floor(Math.random()*(max-min));
import {setsForGame} from '/review-lab/catalog.js';

const fail = (status,error) => ({status,payload:{error}});
const capacity = 64;

// Each game supplies its topic options and the progress values it can report.
// Rooms own membership, transitions, score updates and ranking.
export function individualGame({id,title,topics,stages,maxScore,description,image,unit,teacherSets=false,round,completion,scorePolicy='best'}) {
  function view(room,token) {
    const player = room.players.find(p=>p.token===token);
    const personal=!!player && (room.standings==='personal' || (room.standings==='final' && room.phase==='playing'));
    const standings = room.players.map(({name,score,stage,ready,done,id})=>
      ({id,name,score,stage,ready,done})).sort((a,b)=>b.score-a.score);
    let rank = 1;
    for (const [index,row] of standings.entries()) {
      if (index && row.score!==standings[index-1].score) rank=index+1;
      row.rank=rank;
    }
    const own=standings.find(p=>p.id===player?.id);
    if(own && scorePolicy==='current')own.scoreVersion=player.scoreVersion ?? 0;
    if(personal && own)delete own.rank;
    return {
      code:room.code, phase:room.phase, revision:room.revision,
      locked:room.phase!=='lobby', questionSetTitle:room.topic.title,
      roster:personal && room.phase!=='lobby' ? [own] : standings, player:own,
      individual:{game:id,unit,scorePolicy,options:room.options,deadline:room.deadline,ending:room.ending,standings:room.standings || 'live',bank:room.topic.id,seed:room.seed,host:token===room.host}
    };
  }

  function handle({db,input,createCode}) {
    const {action,token}=input;
    const code=createCode || input.code;
    if (action==='create') {
      let repeat;
      if(input.repeat){
        const previous=db.prepare('SELECT state,bank FROM individual_rooms WHERE code=?').bind(input.code).first();
        const prior=previous && JSON.parse(previous.state);
        if(!prior || prior.host!==token || prior.game!==id || prior.phase!=='finished')return fail(403,'Finish your classroom before hosting it again.');
        repeat={topic:prior.topic,bank:previous.bank,options:prior.options,standings:prior.standings};
      }
      const settings=(repeat?repeat.options:input.options) || {};
      const {minutes=round.minutes,feedback='explain'}=settings;
      const count=settings[round.key] ?? round.initial;
      if(!round.choices.includes(count) || !Number.isSafeInteger(minutes) ||
         minutes<round.minimumMinutes || minutes>1440 || !['continue','explain','retry'].includes(feedback)){
        return fail(400,'Invalid classroom options.');
      }
      let topic=topics.find(set=>set.id===input.bank);
      let customBank;
      if(teacherSets && input.bank==='classroom-set'){
        try{
          const clean=setInput({...input.customSet,visibility:'private'});
          customBank=teacherBank({...clean,id:randomUUID()});
          topic={id:'classroom-set',title:clean.title};
        }catch(error){return fail(400,error.message);}
      }
      if(repeat)topic=repeat.topic;
      if (!topic) return fail(400,'Choose a review topic.');
      const standings=(repeat?repeat.standings:input.standings)??'live';
      if(!['live','final','personal'].includes(standings))return fail(400,'Choose when to show standings.');
      const host=randomUUID();
      const room={code,host,standings,options:{[round.key]:count,minutes,feedback},game:id,topic:{id:topic.id,title:topic.title},
        phase:'lobby',revision:1,players:[],seed:randomInt(1,0x100000000)};
      db.prepare('INSERT INTO individual_rooms(code,state,updated_at,bank) VALUES(?,?,?,?)')
        .bind(code,JSON.stringify(room),Date.now(),repeat?repeat.bank:customBank?JSON.stringify(customBank):null).run();
      return {status:201,payload:{token:host,state:view(room,host)}};
    }

    // Synchronous SQLite access keeps each read/change/write together on
    // the room service. Compare the prior state if another writer intervenes.
    const row=db.prepare('SELECT state FROM individual_rooms WHERE code=?').bind(code).first();
    if (!row) return fail(404,'Room expired.');
    const room=JSON.parse(row.state);
    if (room.game!==id) return fail(404,'Wrong room.');
    if(room.phase==='playing' && room.deadline && Date.now()>=room.deadline){
      room.phase='finished';room.ending='Time limit reached';room.revision++;
      const frozen=JSON.stringify(room);
      const saved=db.prepare('UPDATE individual_rooms SET state=?, updated_at=? WHERE code=? AND state=?').bind(frozen,Date.now(),code,row.state).run();
      if(!saved.meta.changes)return fail(409,'Room changed. Please retry.');
      row.state=frozen;
    }
    const open=room.phase==='lobby' && room.players.length<capacity;
    if (action==='lookup') return {status:200,payload:{code,open}};
    const host=token===room.host;
    let player=room.players.find(p=>p.token===token);
    if(action==='room-questions'){
      if(!player && !host)return fail(403,'Join the classroom to load its questions.');
      if(room.phase==='finished' || room.topic.id!=='classroom-set')return fail(404,'No classroom set available.');
      const {bank}=db.prepare('SELECT bank FROM individual_rooms WHERE code=?').bind(code).first();
      return {status:200,payload:{bank:JSON.parse(bank)}};
    }
    let changed=false;
    if (action==='join') {
      if (typeof input.joinId!=='string' || !/^[a-f0-9-]{36}$/i.test(input.joinId)) return fail(400,'Retry joining.');
      const name=typeof input.name==='string' ? input.name.trim().replace(/\s+/g,' ') : '';
      if (!name || name.length>24) return fail(400,'Enter a nickname up to 24 characters.');
      player=room.players.find(p=>p.attempt===input.joinId);
      if (!player) {
        if (!open) return fail(409,'Room is full or already started.');
        if (room.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) return fail(409,'Choose a different nickname.');
        player={id:randomUUID(),attempt:input.joinId,token:randomUUID(),name,score:0,ready:false,done:false,stage:'Waiting'};
        room.players.push(player);
        changed=true;
      }
    } else if (!host && !player) return fail(403,'Rejoin with your class code.');
    else if (action==='start' && host && room.phase==='lobby' && room.players.length) {
      room.phase='playing';
      room.deadline=room.options?.minutes?Date.now()+room.options.minutes*60000:null;
      for (const p of room.players) p.stage='Loading';
      changed=true;
    } else if (action==='finish' && host && room.phase!=='finished') {
      room.phase='finished';
      changed=true;
    } else if (action==='leave' && player && room.phase==='lobby') {
      room.players=room.players.filter(p=>p!==player);
      changed=true;
    } else if (action==='ready' && player && room.phase==='lobby') {
      player.ready=input.ready===true;
      changed=true;
    } else if (action==='progress' && player && room.phase==='playing' && !player.done) {
      const {score,stage}=input;
      if (!Number.isSafeInteger(score) || score<0 || score>maxScore || !stages.includes(stage)) {
        return fail(400,'Invalid game progress.');
      }
      // Current-score games can lose points. Ignore stale submissions after a newer result.
      const accepted=scorePolicy==='current'
        ? input.scoreVersion===(player.scoreVersion ?? 0)
        : score>=player.score;
      if (accepted && (score!==player.score || stage!==player.stage)) {
        if(scorePolicy==='current')player.scoreVersion=input.scoreVersion+1;
        player.score=score;
        player.stage=stage;
        player.done=stage==='Completed';
        if(room.players.every(p=>p.done)){room.phase='finished';room.ending=completion;}
        changed=true;
      }
    } else if (action!=='state' && !(action==='progress' && player && (player.done || room.phase==='finished')) &&
               !(action==='finish' && host && room.phase==='finished')) {
      return fail(403,'This action is unavailable.');
    }
    if (changed) {
      room.revision++;
      const update=db.prepare('UPDATE individual_rooms SET state=?, updated_at=? WHERE code=? AND state=?')
        .bind(JSON.stringify(room),Date.now(),code,row.state).run();
      if (!update.meta.changes) return fail(409,'Room changed. Please retry.');
    }
    const payload={state:view(room,player?.token || token)};
    if (action==='join') payload.token=player.token;
    return {status:200,payload};
  }

  return {id,title,handle,setup:{id,title,description,image,teacherSets,topics:topics.map(set=>set.id)},individual:true,credentialNamespace:'individual',gamePath:'/multiplayer/individual/index.html',
    canStart:state=>state.roster.length>0,describeRoom:()=> 'Individual scores'};
}

export const snowDay=individualGame({
  id:'snow-day-defenders',title:'Snow Day Defenders',topics:setsForGame('snow-day-defenders'),
  teacherSets:true,description:'Recruit defenders with review questions, then defend your own fort through three waves. The class competes on snow piles cleared.',
  image:'./content/assets/images/homepage/snow-day-defenders-flat-768.webp',unit:'Snow piles cleared',
  stages:['Recruiting','Wave 1','Wave 2','Wave 3','Wave 4','Wave 5','Rebuilding','Review','Paused','Completed'],
  round:{key:'waves',choices:[1,3,5],initial:3,minutes:0,minimumMinutes:0},
  completion:'All students completed all waves',
  maxScore:100000
});

export const slimeSlinger=individualGame({
  id:'slime-slinger',title:'Slime Slinger',topics:setsForGame('slime-slinger'),
  teacherSets:true,description:'Answer questions to load slime and hit moving targets for points.',
  image:'./content/assets/images/review-lab/slime-slinger-pixel-768.webp',
  unit:'Slime points',stages:['Loading slime','At the range','Reloading'],
  maxScore:500000000,scorePolicy:'current',
  round:{key:'loadQuestions',choices:[1,3,5],initial:3,minutes:3,minimumMinutes:1}
});

const prefix='classroom-preview:';
function readRoom(code){
 const record=JSON.parse(localStorage.getItem(prefix+code));
 if(record && record.updatedAt>Date.now()-86400000)return record;
 localStorage.removeItem(prefix+code);
 return null;
}
const storage={
 prepare(query){
  return {bind(...args){
   return {
    first:()=>readRoom(args[0]),
    run(){
     if(query.startsWith('INSERT')){
       const [code,state,updatedAt,bank]=args;
       localStorage.setItem(prefix+code,JSON.stringify({state,updatedAt,bank}));
     }else{
       const [state,updatedAt,code,previous]=args;
       const row=readRoom(code);
       if(row?.state!==previous)return {meta:{changes:0}};
       localStorage.setItem(prefix+code,JSON.stringify({...row,state,updatedAt}));
     }
     return {meta:{changes:1}};
    }
   };
  }};
 }
};
export function playtest(path,options){
 if(path!=='/api/multiplayer')return fetch(path,options);
 const input=JSON.parse(options.body);
 return navigator.locks.request('classroom-preview',()=>{
   const creating=input.action==='create';
   let createCode=null;
   if(creating){
     for(const key of Object.keys(localStorage)){
       if(key.startsWith(prefix))readRoom(key.slice(prefix.length));
     }
     do{createCode=String(randomInt(100000,1000000))}while(readRoom(createCode));
   }
   const game=creating?input.game:JSON.parse(readRoom(input.code)?.state||'{}').game;
   const adapter=[snowDay,slimeSlinger].find(item=>item.id===game);
   if(!adapter)return Response.json({error:'Open the teacher and student links in the same browser.'},{status:404});
   const {status,payload}=adapter.handle({db:storage,input,createCode});
   const state=payload.state;
   if(state){
     state.canStart=state.phase==='lobby' && adapter.canStart(state);
     if(state.phase==='lobby' && state.player && !input.insideGame)state.phase='preparing';
   }
   return Response.json({...payload,game:adapter.title,gamePath:adapter.gamePath,credentialNamespace:'individual'},{status});
 });
}
