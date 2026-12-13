import {arenaHttp} from '../lib/arena-http.js';
import {openArenaFeed} from '../lib/arena-feed.js';
import {openBoatTransport} from '../lib/boat-transport.js';
import {readDuringSlowPoll} from './slow-poll.js';
import {createMiniGameHost} from '../lib/minigame-host.js';
import {postSession,createLivePolling} from '../lib/session-network.js';
import {boardPoint,boardMoving} from './board-motion.js';
import {board,nodes} from './presentation.js';
const $=id=>document.getElementById(id);
const node=(tag,value='',className='')=>{const el=document.createElement(tag);el.textContent=value;el.className=className;return el;};
const params=new URLSearchParams(location.search);
const slot=params.has('host')?'host':'student';
const savedKey='midway-mayhem:'+slot;
let credentials;
try {credentials=JSON.parse(sessionStorage.getItem(savedKey));}catch{}
if(params.has('code')&&credentials?.code!==params.get('code'))credentials=null;
let state,clockOffset=0,busy=false,polling=false,board3d,boardLoading=false,renderKey='',mapKey='',mapFrame=0;
const serverNow=()=>Date.now()+clockOffset;
const miniHost=createMiniGameHost({now:serverNow});
const miniContext=s=>({snapshot:s.minigame,playerId:s.player?.miniPlayerId,canPlay:Boolean(s.player?.qualified)});
window.addEventListener('pagehide',()=>miniHost.destroy());
window.addEventListener('pageshow',e=>{if(e.persisted&&state){delete $('content').dataset.miniRound;render();}});
const error=message=>{$('error').hidden=!message;$('error').textContent=message;};
async function call(input,signal){
  const res=await postSession('/api/mayhem',{...credentials,...input},{signal,fetchImpl:arenaHttp.request});
  return {...res.data,status:res.status};
}
let boatTransport, boatRound, reportedMode, reportOrder=0, lastReport=0;
let lastBoatUpdate, longestGap=0, updateGaps=[];
function reportBoatMode(mode){
  if(mode===reportedMode&&performance.now()-lastReport<5000)return;
  lastReport=performance.now();
  const ordered=updateGaps.slice().sort((a,b)=>a-b);
  const medianGap=ordered[Math.floor(ordered.length/2)]??0;
  reportedMode=mode;
  const order=reportOrder=Math.max(Date.now(),reportOrder+1);
  const since=boatRound;
  async function send(){
    if(boatRound!==since||order!==reportOrder)return;
    try{
      const reply=await call({action:'boat-link',since,order,mode,medianGap,longestGap});
      if(reply.status===200)return;
    }catch{}
    if(boatRound===since&&order===reportOrder)setTimeout(send,1200);
  }
  void send();
}
function syncBoatTransport(next){
  const round=next.boatsPilot&&next.game==='bumper-boats'&&next.phase==='mini'&&next.player?next.since:null;
  if(round===boatRound){
    if(round){
      const now=performance.now();
      const gap=Math.round(now-lastBoatUpdate);
      updateGaps.push(gap);
      if(updateGaps.length>60)updateGaps.shift();
      longestGap=Math.max(longestGap,gap);
      lastBoatUpdate=now;
      if(reportedMode)reportBoatMode(reportedMode);
    }
    return;
  }
  boatTransport?.stop();
  boatTransport=null;
  boatRound=round;
  reportedMode=null;
  updateGaps=[];longestGap=0;lastBoatUpdate=performance.now();
  if(round)boatTransport=openBoatTransport({
    url:'wss://'+location.host+'/api/boats-live',credentials,initial:next,onMode:reportBoatMode
  });
}
async function miniCall(packet,signal){
  const reply=boatTransport?.request(packet);
  if(!reply)return call({...packet, compactMini:true},signal);
  try{return await reply;}catch{return call({action:'state'},signal);}
}
window.addEventListener('pagehide',()=>{boatTransport?.stop();boatTransport=null;boatRound=null;});
let arenaFeed, feedRound, steeringTimer, fallbackTimer, latestArenaTime = -Infinity;
function closeFeed() {
  clearInterval(steeringTimer);
  clearTimeout(fallbackTimer);
  arenaFeed?.stop();
  arenaFeed = feedRound = undefined;
  latestArenaTime = -Infinity;
  lastSteeringSnapshot = -Infinity;
}
function syncFeed(next) {
  const round = next.phase === 'mini' ? next.since : undefined;
  if (feedRound === round) {
    if(next.arenaSocketAvailable)arenaFeed?.enableSocket();
    return;
  }
  closeFeed();
  if (round === undefined) return;
  feedRound = round;
  // On a buffering proxy, stagger one extra read halfway through a slow
  // round trip. Limit concurrency and defer to regular polling after errors.
  fallbackReadMs = 300;
  if (next.player?.qualified) steeringTimer = setInterval(sendSteering,100);
  arenaFeed = openArenaFeed(credentials,round,frame=>{
    if (state?.phase !== 'mini' || state.since !== round || frame.now <= latestArenaTime) return false;
    latestArenaTime = frame.now;
    showGoals(state,state.round,frame.minigame?.goalHistory);
    miniHost.update({...miniContext(state),snapshot:frame.minigame});
  });
  if(next.arenaSocketAvailable)arenaFeed.enableSocket();
}
window.addEventListener('pagehide',closeFeed);
// Array position is the goal number. A later snapshot can fill any gap.
let goalRoundKey='',goalCount=0,goalPanel,goalList;
function showGoals(room,round,history){
  if(!Array.isArray(history))return;
  const key=room.code+'|'+round;
  if(key!==goalRoundKey){
    goalPanel?.remove();
    goalPanel=node('section');
    goalPanel.dataset.magnetGoals='';
    goalPanel.append(node('strong','Magnet Mayhem goals · Round '+round));
    goalList=node('div');
    goalList.setAttribute('role','log');
    goalList.setAttribute('aria-live','polite');
    goalList.style.cssText='max-height:5em;overflow:auto';
    goalPanel.style.cssText='padding:.5rem 1rem;background:#172d3d;color:#fff4d8;border-left:4px solid #eec778';
    goalPanel.append(goalList);
    $('scores').after(goalPanel);
    goalRoundKey=key;goalCount=0;goalPanel.hidden=true;
  }
  while(goalCount<history.length){
    const team=room.teams[history[goalCount]];
    goalCount++;
    goalList.append(node('div','Goal '+goalCount+' · '+team.name+' +25'));
    goalPanel.hidden=false;
    goalList.scrollTop=goalList.scrollHeight;
  }
}
function accept(next){
  if(state&&(next.revision<state.revision||(next.revision===state.revision&&next.now<state.now)))return;
  clockOffset=next.now-Date.now();
  state=next;
  if(next.phase==='mini')showGoals(next,next.round,next.minigame?.goalHistory);
  else if(next.lastMagnetGoals)showGoals(next,next.lastMagnetGoals.round,next.lastMagnetGoals.teams);
  syncBoatTransport(next);
  syncFeed(next);
  if (next.phase !== 'mini' || next.now >= latestArenaTime) {
    latestArenaTime = next.now;
    miniHost.update(miniContext(next));
  }
  $('entry').hidden=true;
  $('session').hidden=false;
  $('room-label').textContent='Room '+state.code+' · Round '+state.round+'/'+state.rounds;
  const nextMapKey=state.phase+'|'+state.turn+'|'+state.teams.map(team=>team.position).join(',');
  const playingMini=state.phase==='mini';
  if(!playingMini&&!$('map').hidden&&mapKey!==nextMapKey){mapKey=nextMapKey;refreshMap();}
  $('stage').hidden=playingMini;
  $('world').hidden=playingMini||!board3d;
  $('session').classList.toggle('mini-round',playingMini);
  $('session').closest('main').classList.toggle('mini-active',playingMini);
  if(!playingMini)loadBoard();
  const key=JSON.stringify({
    phase:state.phase,since:state.since,turn:state.turn,driver:state.driver,roll:state.roll,remaining:state.remaining,
    player:state.player,question:state.question,game:state.game,
    roster:state.host&&state.shared?state.roster:['lobby','finished'].includes(state.phase)?state.roster:null,
    questionCount:state.questionCount
  });
  renderScores();
  $('session').classList.toggle('teacher-view',Boolean(state.host));
  if(key!==renderKey){renderKey=key;render();}
  const connections=$('boat-connections');
  if(connections){
    const labels=next.roster.map(p=>p.name+' · '+(p.boatLink||'Connecting')+
      (p.medianGap?' · '+p.medianGap+' ms typical / '+p.longestGap+' ms longest update gap':'')).join(' | ');
    if(connections.lastChild.textContent!==labels)connections.lastChild.textContent=labels;
  }
}
async function command(action,fields={}){
  if(busy||!state)return;
  busy=true;
  try{
    const r=await call({action,phase:state.phase,since:state.since,...fields});
    if(r.state)accept(r.state);
    error(r.error||'');
  }catch{error('Connection interrupted. Reconnecting…');}finally{busy=false;}
}
let lastRoomRead = -Infinity, fallbackReadMs = 300;
let extraRead = false, retryExtraAt = 0, lastSteeringSnapshot = -Infinity;
// A successful HTTPS steering response includes the peer and teacher arena
// snapshot too. Count it toward the regular read cadence on polling networks.
function steeringSnapshotFresh(now) {
  const interval = state?.game==='magnet-mayhem' ? 250 : arenaPollInterval();
  return now - lastSteeringSnapshot < interval;
}
async function readBetweenSlowUpdates() {
  const now = performance.now();
  if (!polling || busy || extraRead || !credentials || arenaFeed?.fresh() ||
      inputsInFlight || arenaHttp.underPressure() || steeringSnapshotFresh(now) || now < retryExtraAt) return;
  extraRead = true;
  const round = feedRound;
  try {
    const reply = await call({action:'state',compactMini:true});
    if (reply.status === 200 && reply.state) {
      if (!busy && feedRound === round) accept(reply.state);
    } else retryExtraAt = performance.now()+5000;
  } catch { retryExtraAt = performance.now()+5000; }
  finally { extraRead = false; }
}
let inputsInFlight = 0, orderedInput = false, pendingSteerRound;
async function sendSteering(changed=false) {
  if (busy || state?.phase !== 'mini' || !state.player?.qualified || arenaHttp.remaining()) return;
  const since = state.since;
  // Magnet controls represent the latest direction and polarity. Coalesce
  // changes while HTTPS is busy, sampling the controls again on completion.
  const magnet = state.game === 'magnet-mayhem';
  const slots = changed ? 3 : 2;
  if (orderedInput || inputsInFlight >= (magnet ? 1 : slots)) {
    if (changed) pendingSteerRound = since;
    return;
  }
  // Preserve one-shot presses and boosts while permitting pure steering to
  // supersede older steering. All four room engines validate packet sequence.
  if (inputsInFlight && state.game === 'red-light-green-light') {
    if (changed) pendingSteerRound = since;
    return;
  }
  pendingSteerRound = undefined;
  const input = miniHost.input();
  if (!input || (!inputsInFlight && arenaFeed?.sendSteering(input))) return;
  inputsInFlight++;
  const ordered = Boolean(input.boost || input.press);
  if (ordered) orderedInput = true;
  try {
    const packet = {action:'mini-input',phase:'mini',since,packet:input};
    const reply = await readDuringSlowPoll(miniCall,packet, {
      delay: magnet ? 1200 : 650
    });
    if (!busy && state.since === since && reply.state) {
      if (reply.status === 200 && reply.state.now >= latestArenaTime) lastSteeringSnapshot = performance.now();
      accept(reply.state);
    }
  } catch { /* State polling handles reconnect and error reporting. */ }
  finally {
    inputsInFlight--;
    if (ordered) orderedInput = false;
    if (pendingSteerRound === state?.since && pendingSteerRound !== undefined) void sendSteering(true);
  }
}
async function poll(){
  if(!credentials||busy||arenaHttp.remaining())return;
  if(feedRound!==undefined && inputsInFlight && performance.now()-lastRoomRead<600)return;
  if(polling || (feedRound !== undefined && steeringSnapshotFresh(performance.now())))return;
  // The live feed carries goals and ends at the round boundary. While it
  // advances, polling the same arena once per student adds no new poses.
  if(arenaFeed?.fresh()){
    if(state.game==='magnet-mayhem' && serverNow()<state.deadline)return;
    if(performance.now()-lastRoomRead < 1000)return;
  }
  lastRoomRead = performance.now();
  polling=true;
  const timedRound=feedRound;
  if (timedRound !== undefined && state.game!=='magnet-mayhem' && !arenaFeed?.fresh() && !arenaHttp.underPressure()) {
    clearTimeout(fallbackTimer);
    fallbackTimer=setTimeout(readBetweenSlowUpdates,Math.max(450,fallbackReadMs*1.5));
  }
  try{
    const r=state?.phase==='mini' ? await miniCall({action:'state'}) : await call({action:'state'});
    if (timedRound !== undefined && feedRound === timedRound && r.status===200) {
      const duration=Math.min(900,performance.now()-lastRoomRead);
      fallbackReadMs += .3*(duration-fallbackReadMs);
    }
    if(r.status>=500||r.status===429){error('Connection interrupted. Reconnecting…');return false;}
    if(busy)return;
    if(r.state&&(!state||r.state.revision>=state.revision)){accept(r.state);error('');}
    else if([403,404].includes(r.status)){credentials=null;sessionStorage.removeItem(savedKey);$('entry').hidden=false;$('session').hidden=true;error(r.error);}
  }catch{
    error('Connection interrupted. Reconnecting…');
    return false;
  }finally{
    polling=false;
  }
}
const button=(label,fn,disabled=false)=>{const b=node('button',label);b.type='button';b.disabled=disabled;b.onclick=fn;return b;};
const pipSlots={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]};
function dieFace(value=0){
  const face=node('span','','die-face');face.setAttribute('aria-hidden','true');
  if(value){for(const slot of pipSlots[value]||[]){const pip=node('i','','die-pip');pip.style.gridRow=String(Math.ceil(slot/3));pip.style.gridColumn=String((slot-1)%3+1);face.append(pip)}}
  else face.append(node('span','?','die-question'));
  return face;
}
function dieRollControl(canRoll,value=0){
  if(!canRoll){const waiting=node('div','','die-waiting');waiting.append(dieFace(value),node('strong',value?'LAST ROLL':'DIE READY'));return waiting;}
  const control=button('',()=>{control.classList.add('die-shake');command('roll')});
  control.className='die-roll-control';control.setAttribute('aria-label','Roll the die for your team');
  control.append(dieFace(value),node('strong','ROLL THE DIE'),node('small','Tap to move your team'));
  return control;
}
let scoreKey='';
function renderScores(){
  const s=state,key=JSON.stringify([s.phase,s.player?.team,s.teams.map(t=>t.score)]);
  if(key===scoreKey)return;
  scoreKey=key;
  const teams=s.teams.map((team,index)=>({team,index}));
  if(s.phase==='finished')teams.sort((a,b)=>b.team.score-a.team.score);
  $('scores').replaceChildren(...teams.map(({team:t,index:i})=>{
    const card=node('div',t.name+(i===s.player?.team?' · You':''),'score');
    card.style.setProperty('--team',t.color);
    card.append(node('b',t.score));return card;
  }));
}
function render(){
  const s=state,c=$('content');
  if(s.phase==='mini'){
    const roundKey=s.since+'|'+s.game;
    if(c.dataset.miniRound===roundKey)return;
    c.dataset.miniRound=roundKey;
    const container=node('section');
    c.replaceChildren();
    if(s.host||!s.player?.qualified){
      c.append(node('p',s.host?'Live mini-game · teacher view':'Live mini-game · spectator view','spectator-label'));
    }
    if(s.host&&s.boatsPilot){
      const details=node('details');
      details.append(node('summary','Student connections'),node('div'));
      details.id='boat-connections';
      c.append(details);
    }
    c.append(container);
    if(miniHost.supports(s.game))void miniHost.mount(s.game,container,miniContext(s));
    return;
  }
  delete c.dataset.miniRound;
  miniHost.destroy();
  const heading={lobby:'Waiting for players',lightning:'Lightning round',standings:'Team standings',roll:'Roll the die',route:'Choose a path',landing:'Team landing',qualifier:'Mini-game qualifier','round-result':'Round results',finished:'Final standings'};
  c.replaceChildren(node('h2',heading[s.phase]));
  const line=(v)=>c.append(node('p',v));
  if(s.shared&&s.host&&s.phase!=='lobby'){
    const dashboard=node('details','','teacher-overview');
    dashboard.open=!['roll','route','landing'].includes(s.phase);
    dashboard.append(node('summary','Teacher overview · '+s.roster.length+' students'));
    const answered=s.roster.reduce((sum,player)=>sum+(player.answers||0),0);
    const expected=s.phase==='lightning'?s.roster.length*(s.questionCount||0):s.phase==='qualifier'?s.roster.length*3:0;
    dashboard.append(node('p',expected?'Answers submitted · '+answered+' of '+expected:'Class accuracy · '+s.roster.reduce((sum,player)=>sum+player.correct,0)+' correct of '+s.roster.reduce((sum,player)=>sum+player.total,0)));
    const list=node('ul','','teacher-roster');
    s.roster.forEach(player=>{
      const team=s.teams[player.team];
      const progress=expected?' · '+(player.answers||0)+'/'+(s.phase==='lightning'?(s.questionCount||0):3)+' answered':' · '+player.correct+'/'+player.total+' correct';
      list.append(node('li',player.name+' · '+(team?.name||'Unassigned')+progress));
    });
    dashboard.append(list);
    c.append(dashboard);
  }
  if(s.phase==='lobby'){
    location.replace(slot==='host'?'/multiplayer/':'/join');
    return;
  }
  if(s.phase==='lightning'||s.phase==='qualifier'){
    if(s.phase==='qualifier')line('Get 2 of 3 right to play.');
    else line('+1 correct · −1 incorrect');
    if(s.question){
      line(s.question[0]);
      const choices=node('div','','answers');
      if(s.question[2]){
        line('Select every correct answer, then submit.');
        const selected=new Set();
        const submit=button('Submit answers',()=>command('answer',{choices:[...selected],sequence:s.player.sequence}),true);
        s.question[1].forEach((choice,index)=>{
          const toggle=button(choice,()=>{
            if(selected.has(index))selected.delete(index);else selected.add(index);
            toggle.setAttribute('aria-pressed',String(selected.has(index)));
            submit.disabled=selected.size===0;
          });
          toggle.setAttribute('aria-pressed','false');choices.append(toggle);
        });
        choices.append(submit);
      }else s.question[1].forEach((choice,i)=>choices.append(button(choice,()=>command('answer',{choice:i,sequence:s.player.sequence}))));
      c.append(choices);
    }else line(s.host?'Students are answering.':'Answers submitted. Waiting for the next phase.');
    if(s.player?.feedback && s.phase==='lightning')line(s.player.feedback);
    return;
  }
  const team=s.teams[s.turn];
  if(s.phase==='roll'||s.phase==='route'||s.phase==='landing'){
    line(team.name+' · '+s.driver);
    if(s.phase==='roll'){
      c.append(dieRollControl(s.canDrive));
      line(s.canDrive?'You’re driving this turn. Tap the die to move your team.':'Waiting for '+s.driver+' to roll for '+team.name+'.');
    }else if(s.phase==='route'){
      c.append(dieRollControl(false,s.roll));
      line('Your team rolled '+s.roll+' · '+s.remaining+' spaces left');
      const choices=node('div','','answers');
      s.routes.forEach((id,i)=>choices.append(button((i===0?'Stay in ':'Cross to ')+board.districts[nodes[id].district].name,()=>command('route',{destination:id}),!s.canDrive)));
      c.append(choices);
    }else{c.append(dieRollControl(false,s.roll));line('Rolled '+s.roll+' · '+team.landing+' space · +'+team.reward+' points');}
    return;
  }
  if(s.phase==='round-result')line(s.player?'Mini-game points for your team: '+s.player.lastAward:'Mini-game points are included in the team totals.');
  if(s.phase==='finished'){
    const top=Math.max(...s.teams.map(t=>t.score));
    const leaders=s.teams.filter(t=>t.score===top).map(t=>t.name);
    line(leaders.join(' and ')+(leaders.length===1?' wins':' tie')+' with '+top+' points.');
    if(s.host){
      const list=node('ul');
      s.roster.forEach(p=>list.append(node('li',p.name+' · '+p.correct+'/'+p.total+' correct')));
      c.append(list);
    }
    c.append(button('Return to setup',()=>{sessionStorage.removeItem(savedKey);
      sessionStorage.removeItem('teach-arcade-lobby:'+slot);
      location.assign(slot==='host'?'/multiplayer/':'/join');
    }));
  }
}
function refreshMap(){
  cancelAnimationFrame(mapFrame);
  if(!state||state.phase==='mini'||board3d)return;
  drawMap();
  if(state.teams.some(team=>boardMoving(team.movement,serverNow()))) mapFrame=requestAnimationFrame(refreshMap);
}
function drawMap(){
  const map=$('map');
  if(map.width!==960||map.height!==720){map.width=960;map.height=720;}
  const ctx=map.getContext('2d');ctx.resetTransform();ctx.fillStyle='#137d9a';ctx.fillRect(0,0,map.width,map.height);
  const now=serverNow();
  const active=state.teams[state.turn>=0?state.turn:state.player?.team];
  const focus=active?boardPoint(nodes,active.position,active.movement,now):{x:1200,y:900};
  const zoom=active?1.28:.39;
  ctx.setTransform(zoom,0,0,zoom,map.width/2-focus.x*zoom,map.height/2-focus.y*zoom);
  ctx.fillStyle='#137d9a';ctx.fillRect(0,0,2400,1800);
  for(const d of board.districts){
    ctx.fillStyle='#294b40';ctx.beginPath();ctx.ellipse(d.x,d.y+45,495,388,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=d.color;ctx.beginPath();ctx.ellipse(d.x,d.y,495,388,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#263e44';ctx.font='bold 42px system-ui';ctx.textAlign='center';ctx.fillText(d.name,d.x,d.y+10);
  }
  for(const n of nodes)for(const id of n.next){
    ctx.strokeStyle=n.bridge||nodes[id].bridge?'#885b41':'#fff1bc';ctx.lineWidth=31;ctx.beginPath();ctx.moveTo(n.x,n.y);ctx.lineTo(nodes[id].x,nodes[id].y);ctx.stroke();
  }
  for(const n of nodes){
    ctx.fillStyle={ticket:'#ffc048',surprise:'#a474da',item:'#61badd',scenic:'#88b982'}[n.type];
    ctx.beginPath();ctx.arc(n.x,n.y,24,0,Math.PI*2);ctx.fill();
  }
  state.teams.forEach((t,i)=>{
    const p=boardPoint(nodes,t.position,t.movement,now),same=state.teams.filter(x=>x.position===t.position),idx=same.indexOf(t);
    const x=p.x+(idx-(same.length-1)/2)*70;
    ctx.fillStyle=t.color;ctx.strokeStyle=state.turn===i?'white':'#13233b';ctx.lineWidth=8;ctx.beginPath();ctx.arc(x,p.y,37,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#13233b';ctx.font='bold 38px system-ui';ctx.fillText(i+1,x,p.y+13);
  });
}
setInterval(()=>{
  if(!state)return;
  const remaining=Math.max(0,state.deadline-(Date.now()+clockOffset));
  const label=state.deadline&&['lightning','qualifier','roll','route'].includes(state.phase)?Math.ceil(remaining/1000)+' seconds':'';
  if($('clock').textContent!==label)$('clock').textContent=label;
},150);
function arenaPollInterval(){
  return Math.max(miniHost.interval(),arenaHttp.underPressure()?500:150);
}
const livePolling=createLivePolling(poll,()=>state?.phase==='mini'
  ? arenaPollInterval()
  : state?.phase==='finished' ? 5000 : 225);
for(const type of ['keydown','keyup','pointerdown','pointerup','pointercancel','lostpointercapture','blur']){
  window.addEventListener(type,event=>{
    if(state?.phase!=='mini'||!state.player?.qualified||event.repeat)return;
    if(type.startsWith('key')&&!/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Space)$/.test(event.code))return;
    if(type.startsWith('pointer')&&!event.composedPath().includes($('content')))return;
    setTimeout(()=>sendSteering(true),0);
  });
}
window.addEventListener('pagehide',event=>{if(!event.persisted){livePolling.stop();clearInterval(steeringTimer);}});
if(!credentials)error('Open the multiplayer lobby to enter a room.');
function showBoardFallback(){
  $('world').hidden=true;
  $('map').hidden=false;
  refreshMap();
  $('board-loading').hidden=true;
}
function loadBoard(){
  if(boardLoading)return;
  boardLoading=true;
  if(!window.WebGLRenderingContext){
    showBoardFallback();
    return;
  }
  import('./board3d.js').then(module=>{
    board3d=module.mount($('world'),()=>state,serverNow,()=>{
      $('board-loading').hidden=true;
    });
    $('world').hidden=state?.phase==='mini';
  }).catch(showBoardFallback);
}
