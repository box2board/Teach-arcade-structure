import {postSession,startSessionPolling} from '../lib/session-network.js';
import {studentJoinUrl} from '../lib/join-link.js';
import {gameUrl} from './content/review-lab/catalog.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const student=params.has('join');
const sessionKey='individual:'+(student?'student':'host');
const frame=$('game');
let retryTimer, watchdog, attempts=0;
let startGame;
let credentials, room, readProgress, pending=false, showScores=false, queuedAction;
try { credentials=JSON.parse(sessionStorage.getItem(sessionKey)); } catch {}
if(params.has('code') && credentials?.code!==params.get('code')) credentials=null;

function notice(message=''){
  $('notice').textContent=message;
  $('notice').hidden=!message;
}
function renderScores(){
  const waiting=room.phase==='lobby';
  const finished=room.phase==='finished';
  const roster=room.roster;
  $('room').hidden=false;
  $('title').textContent=room.title;
  $('phase').textContent=waiting?'WAITING ROOM':finished?'FINAL STANDINGS':'LIVE STANDINGS';
  $('subject').textContent=[room.questionSetTitle,room.individual.ending].filter(Boolean).join(' · ');
  $('heading').textContent=waiting?'Class roster':room.individual.unit || 'Score';
  $('count').textContent=roster.length+' joined · '+(waiting?roster.filter(p=>p.ready).length+' devices ready':['flagship-world','slime-slinger'].includes(room.individual.game)?(finished?'Time over':'Playing for points'):roster.filter(p=>p.done).length+' completed');
  const ready=roster.filter(p=>p.ready).length;
  $('room').classList.toggle('waiting',waiting);
  $('project').hidden=$('copy').hidden=student || !waiting;
  $('projectTitle').textContent=room.title;
  $('projectTopic').textContent=room.questionSetTitle;
  $('projectCount').textContent=$('count').textContent;
  $('projectCode').textContent=room.code;
  $('projectUrl').textContent=location.host+'/join';
  $('qr').hidden=location.hostname!=='play.teacharcade.com';
  if(!waiting && $('projection').open)$('projection').close();
  $('start').textContent=waiting && ready<roster.length?'Start now ('+ready+' of '+roster.length+' ready)':'Start game';
  $('invite').hidden=!waiting;
  $('code').textContent=room.code;
  $('join').href=studentJoinUrl(location.origin,room.code);
  $('join').textContent=location.host+'/join';
  $('start').hidden=student || !waiting;
  $('start').disabled=!room.canStart;
  $('finish').hidden=student || finished;
  $('finish').textContent=waiting?'Close classroom':'End game';
  $('newSetup').hidden=student || !finished;
  $('again').hidden=student || !finished;
  $('return').hidden=!student || !finished;
  $('empty').hidden=roster.length>0;
  const rows=roster.map(p=>{
    const row=document.createElement('li');
    row.classList.toggle('me',p.id===room.player?.id);
    row.classList.toggle('lead',!waiting && p.rank===1 && p.score>0);
    const cell=(tag,value)=>{
      const node=document.createElement(tag);
      node.textContent=value;
      row.append(node);
    };
    if(!waiting)cell('em','#'+p.rank);
    cell('b',p.name);
    if(!finished)cell('span',waiting?(p.ready?'Ready':'Still loading…'):p.stage);
    row.classList.toggle('ready',waiting && p.ready);
    if(!waiting)cell('strong',p.score);
    return row;
  });
  $('scores').replaceChildren(...rows);
}

function startWhenReady(){
  if(!startGame)return;
  const begin=startGame;
  startGame=null;
  begin(room.individual.deadline);
}

function display(){
  const player=room.player;
  const playing=student && room.phase==='playing' && !player.done;
  $('identity').textContent=student?player.name+' · #'+player.rank+' · '+player.score+' points':'Class challenge';
  const personal=student && room.individual.standings==='personal';
  const finalOnly=personal || (student && room.individual.standings==='final' && room.phase==='playing');
  if(finalOnly)$('identity').textContent=player.name+' · '+player.score+' points';
  $('toggle').hidden=!playing || finalOnly;
  $('toggle').textContent=showScores?'Back to game':'Standings';
  document.body.classList.toggle('play',playing && !showScores);
  frame.hidden=!playing || showScores;
  const preparing=student && room.phase==='lobby';
  if((playing || preparing) && !frame.classroom){
    frame.classroom={
      seed:room.individual.seed,options:room.individual.options,
      loadBank:room.individual.bank==='classroom-set'?async()=>{
        const response=await postSession('/api/multiplayer',{...credentials,action:'room-questions'});
        if(!response.ok)throw Error('Classroom questions unavailable.');
        return response.data.bank;
      }:null,
      started:()=>room.phase==='playing',
      initialScore:player.score,
      scoreChanged:()=>sync(),
      connect(read,onStart){
        startGame=onStart;
        clearTimeout(watchdog);
        clearTimeout(retryTimer);
        readProgress=read;
        if(room.phase==='lobby')void sync('ready',{ready:true});
        else if(room.phase==='playing')startWhenReady();
      },
      failed:scheduleRetry
    };
    loadGame();
  }
  if(playing && readProgress){
    startWhenReady();
    const button=frame.contentDocument?.getElementById('go');
    if(button && !readProgress())button.disabled=false;
  }
  if(preparing){
    $('identity').textContent=readProgress?'Game loaded · Waiting for teacher':'Preparing your game…';
  }
  if(!playing && !preparing && frame.classroom){
    clearTimeout(watchdog);
    clearTimeout(retryTimer);
    readProgress=null;
    startGame=null;
    frame.removeAttribute('src');
    delete frame.classroom;
  }
  renderScores();
  if(finalOnly && (player.done || room.phase==='finished')){
    $('phase').textContent='FINISHED';
    $('heading').textContent='Your result';
    $('count').textContent=personal?'Personal results only':'Class standings appear when the round ends.';
    $('scores').textContent=player.name+' · '+player.score+' points';
  }
}

function loadGame(){
  if(readProgress || !frame.classroom)return;
  const url=new URL(room.individual.game==='flagship-world'?'/multiplayer/individual/world/index.html':gameUrl(room.individual.game,room.individual.bank==='classroom-set'?null:room.individual.bank).replace(/\/(?=\?|$)/,'/index.html'),location.origin);
  if(attempts)url.searchParams.set('retry',attempts);
  attempts++;
  frame.src=url.href;
  watchdog=setTimeout(scheduleRetry,120000);
}

function scheduleRetry(){
  clearTimeout(watchdog);
  clearTimeout(retryTimer);
  if(readProgress || !frame.classroom)return;
  const wait=Math.min(30000,1500*2**Math.min(attempts-1,5))+Math.random()*1500;
  retryTimer=setTimeout(loadGame,wait);
}

frame.addEventListener('load',()=>{
  if(!readProgress && frame.classroom && !frame.contentDocument?.querySelector('#field, #stage'))scheduleRetry();
});

function forget(){
  sessionStorage.removeItem(sessionKey);
  if(student){
    const key='teach-arcade-lobby:student';
    if(JSON.parse(sessionStorage.getItem(key))?.code===credentials?.code)sessionStorage.removeItem(key);
  }
}

async function sync(action='state',fields={}){
  if(pending){
    if(action==='start' || action==='finish')queuedAction=action;
    return;
  }
  if(action==='state' && (!credentials || room?.phase==='finished'))return;
  pending=true;
  try{
    if(action==='state' && student && room?.phase==='lobby' && Boolean(readProgress)!==room.player.ready){
      action='ready';
      fields={ready:Boolean(readProgress)};
    }
    if(action==='state' && readProgress && room?.phase==='playing'){
      const update=readProgress();
      const current=room.individual.scorePolicy==='current';
      if(update && (current || update.score>=room.player.score) &&
         (room.player.score!==update.score || room.player.stage!==update.stage)){
        action='progress';
        fields=current?{...update,scoreVersion:room.player.scoreVersion}:update;
      }
    }
    const response=await postSession('/api/multiplayer',{...credentials,action,...fields,insideGame:true});
    if(!response.ok){
      if(credentials && [403,404].includes(response.status) && ['state','progress'].includes(action)){
        forget();
        location.replace(student?'/join':location.pathname);
      }
      notice(response.data.error || 'Unable to reach the classroom.');
      return false;
    }
    const {state,token,game}=response.data;
    if(action==='create'){
      credentials={code:state.code,token};
      sessionStorage.setItem(sessionKey,JSON.stringify(credentials));
      history.replaceState(null,'',location.pathname+'?code='+encodeURIComponent(state.code));
    }
    notice();
    if(action==='create' || !room || state.revision>room.revision){
      room={...state,title:game};
      display();
    }
    return true;
  }catch{
    notice(credentials?'Connection interrupted. Reconnecting…':'Could not open the classroom. Try again.');
    return false;
  }finally{
    pending=false;
    if(queuedAction){
      const next=queuedAction;
      queuedAction=null;
      void sync(next);
    }
  }
}

$('toggle').onclick=()=>{
  showScores=!showScores;
  display();
  if(!showScores)frame.contentWindow.focus();
};
$('project').onclick=()=>$('projection').showModal();
$('exitProject').onclick=()=>$('projection').close();
$('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('join').href);
    $('copy').textContent='Link copied';
    setTimeout(()=>{$('copy').textContent='Copy join link';},2000);
  }catch{prompt('Copy the student join link', $('join').href);}
};
$('again').onclick=async()=>{
  $('again').disabled=true;
  await sync('create',{game:room.individual.game,repeat:true});
  $('again').disabled=false;
};
setInterval(()=>{
 const active=room?.phase==='playing' && room.individual.deadline;
 $('clock').hidden=!active;
 if(active){
  const left=Math.max(0,Math.ceil((room.individual.deadline-Date.now())/1000));
  $('clock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 }
},250);
$('return').onclick=forget;
$('start').onclick=()=>sync('start');
$('finish').onclick=()=>{
  if(confirm('End this classroom for everyone and freeze the current scores?'))sync('finish');
};
if(!credentials && student){
  location.replace('/join');
}else if(!credentials){
  location.replace('studio.html?classroom=1');
}
startSessionPolling(()=>sync(),{interval:()=>student?1800:1400});
