import {postSession,startSessionPolling} from '../lib/session-network.js';
import {studentJoinUrl} from '../lib/join-link.js';
import {setsForGame,gameUrl} from './content/review-lab/catalog.js';
import {matchesSetSearch} from './content/review-lab/set-filters.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const student=params.has('join');
const sessionKey='individual:'+(student?'student':'host');
const gameId=document.body.dataset.game;
const frame=$('game');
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
  $('setup').hidden=true;
  $('room').hidden=false;
  $('title').textContent=room.title;
  $('phase').textContent=waiting?'WAITING ROOM':finished?'FINAL STANDINGS':'LIVE STANDINGS';
  $('subject').textContent=room.questionSetTitle;
  $('heading').textContent=waiting?'Class roster':document.body.dataset.unit;
  $('count').textContent=roster.length+' joined · '+(waiting?roster.filter(p=>p.ready).length+' ready':roster.filter(p=>p.done).length+' completed');
  $('invite').hidden=!waiting;
  $('code').textContent=room.code;
  $('join').href=studentJoinUrl(location.origin,room.code);
  $('join').textContent=location.host+'/join';
  $('start').hidden=student || !waiting;
  $('start').disabled=!room.canStart;
  $('finish').hidden=student || finished;
  $('finish').textContent=waiting?'Close classroom':'End game';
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
    if(!finished)cell('span',waiting?(p.ready?'Ready':'Joined'):p.stage);
    if(!waiting)cell('strong',p.score);
    return row;
  });
  $('scores').replaceChildren(...rows);
}

function display(){
  const player=room.player;
  const playing=student && room.phase==='playing' && !player.done;
  $('identity').textContent=student?player.name+' · #'+player.rank+' · '+player.score+' points':'Class challenge';
  $('toggle').hidden=!playing;
  $('toggle').textContent=showScores?'Back to game':'Standings';
  document.body.classList.toggle('play',playing && !showScores);
  frame.hidden=!playing || showScores;
  if(playing && !frame.classroom){
    frame.classroom={seed:room.individual.seed,connect(read){readProgress=read;}};
    frame.src='./content'+gameUrl(room.individual.game,room.individual.bank).replace('/?', '/index.html?');
  }
  if(!playing && frame.classroom){
    readProgress=null;
    frame.removeAttribute('src');
    delete frame.classroom;
  }
  renderScores();
}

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
    if(action==='state' && readProgress){
      const update=readProgress();
      if(update && update.score>=room.player.score && (room.player.score!==update.score || room.player.stage!==update.stage)){
        action='progress';
        fields=update;
      }
    }
    const response=await postSession('/api/multiplayer',{...credentials,action,...fields});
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
    }
    notice();
    if(!room || state.revision>room.revision){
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
$('again').onclick=()=>{forget();location.reload();};
$('return').onclick=forget;
$('start').onclick=()=>sync('start');
$('finish').onclick=()=>{
  if(confirm('End this classroom for everyone and freeze the current scores?'))sync('finish');
};
if(!credentials && student){
  location.replace('/join');
}else if(!credentials){
  const sets=setsForGame(gameId);
  const filter=()=>{
    const options=sets.filter(set=>matchesSetSearch(set,$('search').value))
      .map(set=>new Option(set.subject+' · '+set.title,set.id));
    $('topic').replaceChildren(...options);
  };
  $('search').oninput=filter;
  filter();
  $('setup').hidden=false;
  document.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    sync('create',{game:gameId,bank:$('topic').value});
  };
}
startSessionPolling(()=>sync(),{interval:()=>student?1800:1400});
