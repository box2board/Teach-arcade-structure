import {postSession,startSessionPolling} from '../lib/session-network.js';
import {studentJoinUrl} from '../lib/join-link.js';
import {QUESTION_SETS,gameUrl,loadQuestionSet} from './content/review-lab/catalog.js';
import {matchesSetSearch} from './content/review-lab/set-filters.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const student=params.has('join');
const sessionKey='individual:'+(student?'student':'host');
const frame=$('game');
let retryTimer, watchdog, attempts=0;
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
  $('heading').textContent=waiting?'Class roster':room.individual.unit || 'Score';
  $('count').textContent=roster.length+' joined · '+(waiting?roster.filter(p=>p.ready).length+' devices ready':roster.filter(p=>p.done).length+' completed');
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

function display(){
  const player=room.player;
  const playing=student && room.phase==='playing' && !player.done;
  $('identity').textContent=student?player.name+' · #'+player.rank+' · '+player.score+' points':'Class challenge';
  const finalOnly=student && room.individual.standings==='final' && room.phase==='playing';
  if(finalOnly)$('identity').textContent=player.name+' · '+player.score+' points';
  $('toggle').hidden=!playing || finalOnly;
  $('toggle').textContent=showScores?'Back to game':'Standings';
  document.body.classList.toggle('play',playing && !showScores);
  frame.hidden=!playing || showScores;
  const preparing=student && room.phase==='lobby';
  if((playing || preparing) && !frame.classroom){
    frame.classroom={
      seed:room.individual.seed,
      started:()=>room.phase==='playing',
      connect(read){
        clearTimeout(watchdog);
        clearTimeout(retryTimer);
        readProgress=read;
        if(room.phase==='lobby')void sync('ready',{ready:true});
      },
      failed:scheduleRetry
    };
    loadGame();
  }
  if(playing && readProgress){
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
    frame.removeAttribute('src');
    delete frame.classroom;
  }
  renderScores();
  if(finalOnly && player.done){
    $('phase').textContent='FINISHED';
    $('heading').textContent='Your result';
    $('count').textContent='Class standings appear when the round ends.';
    $('scores').textContent=player.name+' · '+player.score+' points';
  }
}

function loadGame(){
  if(readProgress || !frame.classroom)return;
  const url=new URL(gameUrl(room.individual.game,room.individual.bank).replace('/?', '/index.html?'),location.origin);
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
  if(!readProgress && frame.classroom && !frame.contentDocument?.getElementById('field'))scheduleRetry();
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
      if(update && update.score>=room.player.score && (room.player.score!==update.score || room.player.stage!==update.stage)){
        action='progress';
        fields=update;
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
$('project').onclick=()=>$('projection').showModal();
$('exitProject').onclick=()=>$('projection').close();
$('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('join').href);
    $('copy').textContent='Link copied';
    setTimeout(()=>{$('copy').textContent='Copy join link';},2000);
  }catch{prompt('Copy the student join link', $('join').href);}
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
  const response=await postSession('/api/multiplayer',{action:'individual-modes'}).catch(()=>null);
  const modes=response?.data?.modes || [];
  const available=new Set(modes.flatMap(mode=>mode.topics));
  const sets=QUESTION_SETS.filter(set=>available.has(set.id));
  let mode, step=0;
  const panels=['questionsStep','gamesStep','optionsStep'];
  function showStep(next){
    step=next;
    panels.forEach((id,index)=>{$(id).hidden=index!==step;});
    document.querySelectorAll('#setup nav span').forEach((item,index)=>{
      if(index===step)item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    });
    $(panels[step]).querySelector('h2').focus();
  }
  function chooseMode(){
    const topic=$('topic').value;
    const label=$('setTitle').textContent;
    $('gamesStep').querySelector('.selection').textContent=label;
    $('modes').replaceChildren(...modes.filter(item=>item.topics.includes(topic)).map(item=>{
      const button=document.createElement('button');
      button.type='button';
      const image=document.createElement('img');
      image.src=item.image;
      image.alt='';
      const content=document.createElement('div');
      const title=document.createElement('strong');
      title.textContent=item.title;
      const detail=document.createElement('p');
      detail.textContent=item.description;
      content.append(title,detail);
      button.append(image,content);
      button.onclick=()=>{
        mode=item;
        $('optionsStep').querySelector('.selection').textContent=label+' · '+mode.title;
        showStep(2);
      };
      return button;
    }));
    showStep(1);
  }
  $('nextGame').onclick=chooseMode;
  $('backQuestions').onclick=()=>showStep(0);
  $('backGames').onclick=()=>showStep(1);
  let questions=[], expanded=false, selection=0;
  function renderPreview(){
    const list=expanded?questions:questions.slice(0,3);
    $('samples').replaceChildren(...list.map(q=>{
      const item=document.createElement('li');
      item.textContent=q.question;
      if($('answers').checked){
        const answer=document.createElement('p');
        const indices=Array.isArray(q.answer)?q.answer:[q.answer];
        answer.textContent='Answer: '+indices.map(i=>q.choices[i]).join(' • ');
        item.append(answer);
      }
      return item;
    }));
    $('more').textContent=expanded?'Show three samples':'Browse all '+questions.length+' questions';
    $('reviewControls').hidden=!questions.length;
  }
  async function choose(){
    const revision=++selection;
    const set=sets.find(set=>set.id===$('topic').value);
    expanded=false;
    questions=[];
    $('answers').checked=false;
    $('nextGame').disabled=true;
    $('setTitle').textContent=set?.title||'';
    $('meta').textContent=set?[set.subject,set.gradeBand && 'Grades '+set.gradeBand,set.questionCount+' questions'].filter(Boolean).join(' · '):'';
    renderPreview();
    if(!set)return;
    $('samples').textContent='Loading sample questions…';
    try{
      const bank=await loadQuestionSet(set.id);
      if(revision!==selection)return;
      questions=bank.questions;
      renderPreview();
      $('nextGame').disabled=false;
    }catch{
      if(revision===selection){
        const retry=document.createElement('button');
        retry.type='button';
        retry.textContent='Retry loading questions';
        retry.onclick=choose;
        $('samples').replaceChildren(retry);
      }
    }
  }
  function filter(){
    const current=$('topic').value;
    const options=sets.filter(set=>matchesSetSearch(set,$('search').value))
      .map(set=>new Option(set.title+' · '+set.subject,set.id));
    $('topic').replaceChildren(...options);
    $('topic').selectedIndex=Math.max(0,options.findIndex(opt=>opt.value===current));
    $('matches').textContent=options.length?options.length+' matching sets':'No matching sets. Try another topic or subject.';
    choose();
  }
  $('topic').onchange=choose;
  $('answers').onchange=renderPreview;
  $('more').onclick=()=>{expanded=!expanded;renderPreview();};
  $('search').oninput=filter;
  filter();
  $('setup').hidden=false;
  if(!modes.length){
    $('matches').textContent='The game list is unavailable.';
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent='Reload game list';
    retry.onclick=()=>location.reload();
    $('questionsStep').append(retry);
  }
  document.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    if(step===0 && questions.length){chooseMode();return;}
    if(step!==2 || pending || !mode)return;
    $('openRoom').disabled=$('backGames').disabled=true;
    sync('create',{game:mode.id,bank:$('topic').value,standings:$('standings').value}).finally(()=>{
      $('openRoom').disabled=$('backGames').disabled=false;
    });
  };
}
startSessionPolling(()=>sync(),{interval:()=>student?1800:1400});
