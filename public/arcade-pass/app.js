import {createReport,mountReport} from './report.js';
import {QUESTION_SETS,loadQuestionSet} from '../review-lab/catalog.js';
import {matchesSetSearch,matchesSetFields,mountSetFilters} from '../review-lab/set-filters.js';
import {answerIndices,answerText} from '../review-lab/answers.js';
import {availabilityId} from '../assets/scripts/availability-paths.js';
import {Challenge,TimeBank,RULES,formatTime} from './engine.js';
import {GAMES} from './games.js';
import {coverHTML} from '../multiplayer/covers/cover.js';

const $=id=>document.getElementById(id);
let storage;try{storage=sessionStorage;}catch{}
const bank=new TimeBank({storage});
const reportLog=createReport(storage,bank.remaining);
const showReport=mountReport(reportLog,bank);
const sets=QUESTION_SETS.filter(s=>s.questionCount>=RULES.correctRequired&&s.visibility!=='private'&&!s.id.startsWith('teacher:'));
const cards=new Map(),gameStatus=new Map();
let challenge,selectedTopic,loadToken=0,gameToken=0,currentGame=null,iframe=null,loadingTimeout,timer,returnFocus;

function announce(message){$('notice').textContent=message;$('notice').hidden=!message;}
function updateBalance(){
  $('view-report').hidden=!reportLog.available;
  $('balance').textContent=formatTime(bank.remaining);
  $('play-time').textContent=formatTime(bank.remaining);
  $('arcade-status').textContent=bank.remaining>0?'Unlocked · Choose a game':'Locked · Earn a pass to play';
  $('arcade-status').classList.toggle('open',bank.remaining>0);
  $('earn').disabled=!bank.canEarn||!!currentGame;
  $('earn-heading').textContent=bank.remaining?'Earn more play time':'Earn play time';
  $('earn-copy').textContent=bank.canEarn?'10 correct answers = 5 minutes of play.':'Play some of your saved time before earning another pass (15-minute limit).';
  for(const [id,{article,button,lock}] of cards){
    const state=gameStatus.get(id);
    const blocked=state&&state!=='live';
    const locked=bank.remaining<=0||blocked;
    article.classList.toggle('locked',locked);
    button.disabled=!!locked;
    button.textContent=blocked?state==='coming_soon'?'Coming soon':state==='under_improvement'?'Under improvement':'Temporarily unavailable':locked?'Locked':'Play game →';
    lock.hidden=!locked;
    lock.textContent=blocked?'UNAVAILABLE':'LOCKED';
  }
}

for(const game of GAMES){
  const article=$('game-template').content.firstElementChild.cloneNode(true);
  article.style.setProperty('--game-accent',game.color);
  const image=article.querySelector('img');image.src=game.image;image.alt='Gameplay from '+game.title;
  article.querySelector('.category').textContent=game.category;
  article.querySelector('h3').textContent=game.title;
  article.querySelector('p').textContent=game.description;
  const button=article.querySelector('.play');button.addEventListener('click',()=>launch(game,button));
  $('games').append(article);cards.set(game.id,{article,button,lock:article.querySelector('.lock')});
}
updateBalance();
async function refreshAvailability(){
  const response=await fetch('/api/feature-availability',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000)});
  if(![200,503].includes(response.status))throw Error('Game availability could not be checked.');
  const snapshot=await response.json();
  if(!snapshot.features||typeof snapshot.features!=='object')throw Error('Game availability could not be checked.');
  for(const game of GAMES){
    const id=availabilityId(game.path);
    const state=snapshot.features[id]??(snapshot.scope==='sitewide'&&snapshot.mode==='unavailable'?'unavailable':'live');
    gameStatus.set(game.id,state);
  }
  updateBalance();
  return snapshot;
}
refreshAvailability().catch(()=>{/* retry on game launch; never bypass the route's server gate */});

const PAGE_SIZE=12;
let bankLimit=PAGE_SIZE,selectedSetId=null,matchingSets=[],loadingSet=false;
const filters=mountSetFilters($('filters'),sets,['subject','gradeBand','category'],()=>updateSets());

function buildBankTile(set,priority){
  const tile=document.createElement('button');
  tile.type='button';tile.className='bank-card';tile.dataset.bank=set.id;
  tile.insertAdjacentHTML('afterbegin',coverHTML(set,priority));
  const source=document.createElement('small');source.textContent=set.subject;
  const title=document.createElement('strong');title.textContent=set.title;
  const meta=document.createElement('small');
  meta.textContent=[set.category||set.topic,set.questionCount+' questions'].filter(Boolean).join(' · ');
  tile.append(source,title,meta);
  return tile;
}
function updateSelection(){
  const chosen=matchingSets.find(set=>set.id===selectedSetId);
  $('selected-set').textContent=chosen?.title||'Choose a tile to continue';
  $('start').disabled=!chosen||loadingSet||!bank.canEarn;
  $('start').textContent=loadingSet?'Loading questions…':'Start challenge →';
  $('search').disabled=loadingSet;filters.setDisabled(loadingSet);$('bank-more').disabled=loadingSet;
  for(const tile of $('bank-results').children){
    tile.setAttribute('aria-pressed',String(tile.dataset.bank===selectedSetId));
    tile.disabled=loadingSet;
  }
}
function renderTiles({append=false}={}){
  const grid=$('bank-results');
  if(!append)grid.replaceChildren();
  const from=grid.children.length,shown=Math.min(bankLimit,matchingSets.length);
  const fragment=document.createDocumentFragment();
  for(let i=from;i<shown;i++)fragment.append(buildBankTile(matchingSets[i],i===0));
  grid.append(fragment);
  $('result-count').textContent=matchingSets.length+' matching question set'+(matchingSets.length===1?'':'s')+(shown<matchingSets.length?' · Showing '+shown:'');
  $('no-sets').hidden=matchingSets.length!==0;
  $('bank-more').hidden=shown>=matchingSets.length;
  updateSelection();
}
function updateSets(){
  bankLimit=PAGE_SIZE;
  matchingSets=sets.filter(s=>matchesSetFields(s,filters.values())&&matchesSetSearch(s,$('search').value));
  if(!matchingSets.slice(0,bankLimit).some(s=>s.id===selectedSetId))selectedSetId=null;
  $('load-error').hidden=true;
  renderTiles();
}
$('search').addEventListener('input',updateSets);
$('bank-results').addEventListener('click',event=>{
  const tile=event.target.closest('button[data-bank]');
  if(!tile||loadingSet)return;
  selectedSetId=tile.dataset.bank;
  $('load-error').hidden=true;updateSelection();
});
$('bank-more').addEventListener('click',()=>{
  if(loadingSet)return;
  const firstNew=$('bank-results').children.length;
  bankLimit+=PAGE_SIZE;renderTiles({append:true});
  $('bank-results').children[firstNew]?.focus({preventScroll:true});
});

function openLearning(){
  if(!bank.canEarn||currentGame)return;
  returnFocus=document.activeElement;
  $('choose').hidden=false;$('quiz').hidden=true;$('learn-title').textContent='Choose a question set';
  $('load-error').hidden=true;challenge=null;loadingSet=false;
  $('learn-dialog').classList.add('selecting');
  $('learn-dialog').showModal();updateSets();$('picker-scroll').scrollTop=0;$('search').focus();
}
function closeLearning(){
  // Closing an incomplete challenge discards that attempt, not previously earned time.
  loadToken++;challenge=null;loadingSet=false;
  $('learn-dialog').close();updateSelection();
  if(returnFocus instanceof HTMLElement&&!returnFocus.disabled)returnFocus.focus();
}
$('earn').onclick=openLearning;$('close-learn').onclick=closeLearning;
$('learn-dialog').addEventListener('cancel',e=>{e.preventDefault();closeLearning();});
$('start').onclick=async()=>{
  const id=selectedSetId;
  if(!bank.canEarn||!matchingSets.some(s=>s.id===id)||loadingSet||$('start').disabled)return;
  const token=++loadToken;loadingSet=true;updateSelection();$('load-error').hidden=true;
  try{
    const source=await loadQuestionSet(id);
    if(token!==loadToken||!$('learn-dialog').open)return;
    challenge=new Challenge(source);selectedTopic=source.title;
    $('choose').hidden=true;$('quiz').hidden=false;$('learn-dialog').classList.remove('selecting');
    $('learn-title').textContent='Learning challenge';$('topic').textContent=selectedTopic;
    renderQuestion();
  }catch(e){if(token!==loadToken)return;$('load-error').hidden=false;$('load-error').textContent='Could not load this question set. Choose another set or try again.';}
  finally{if(token===loadToken){loadingSet=false;updateSelection();}}
};
function renderQuestion(){
  const q=challenge.question;const multi=answerIndices(q).length>1;
  $('progress').value=challenge.count;$('progress-label').textContent=challenge.count+' / '+RULES.correctRequired+' correct';
  $('question').textContent=q.question;$('instruction').textContent=multi?'Select all correct answers.':'Choose one answer.';
  $('answers').replaceChildren();
  q.choices.forEach((choice,i)=>{
    const label=document.createElement('label');label.className='answer';
    const input=document.createElement('input');input.type=multi?'checkbox':'radio';input.name='answer';input.value=i;
    const copy=document.createElement('span');copy.textContent=choice;
    input.addEventListener('change',()=>{$('submit').disabled=selected().length===0;});
    label.append(input,copy);$('answers').append(label);
  });
  $('submit').hidden=false;$('submit').disabled=true;$('next').hidden=true;$('feedback').hidden=true;$('question').focus();
}
const selected=()=>[...$('answers').querySelectorAll('input:checked')].map(input=>Number(input.value));
$('submit').onclick=()=>{
  if(!challenge||!selected().length)return;
  const result=challenge.submit(selected());if(!result)return;
  const q=result.question;
  const awarded=challenge.complete&&bank.award();
  reportLog.answer({id:selectedSetId,title:selectedTopic},result.correct,challenge.attempts===1,challenge.complete,awarded?RULES.rewardMs:0);
  $('view-report').hidden=false;
  for(const label of $('answers').children){
    const input=label.querySelector('input');input.disabled=true;
    if(answerIndices(q).includes(Number(input.value)))label.classList.add('correct');
    else if(input.checked)label.classList.add('wrong');
  }
  $('progress').value=challenge.count;$('progress-label').textContent=challenge.count+' / '+RULES.correctRequired+' correct';
  $('feedback').hidden=false;$('feedback').classList.toggle('good',result.correct);
  $('feedback').textContent=(result.correct?'Correct!':'Not quite. Correct answer: '+answerText(q)+'.')+(q.explanation?' '+q.explanation:'')+(!result.correct?' You’ll see this question again later if you need more correct answers.':'');
  $('submit').hidden=true;$('next').hidden=false;
  if(challenge.complete){
    
    $('feedback').textContent+=' '+(awarded?'You earned five minutes of play!':'Your time bank is full.');
    $('next').textContent='Back to arcade →';updateBalance();
  }else $('next').textContent='Next question →';
  $('next').focus();
};
$('next').onclick=()=>{
  if(!challenge?.feedback)return;
  if(challenge.complete){closeLearning();announce('Arcade unlocked! Choose any available game.');$('games-heading').scrollIntoView({block:'nearest'});cards.values().next().value?.button.focus();return;}
  challenge.next();renderQuestion();
};

function stopGame(message){
  ++gameToken;clearTimeout(loadingTimeout);clearInterval(timer);timer=null;
  const played=bank.active;if(played)reportLog.finish(bank.stop());
  iframe?.remove();iframe=null;currentGame=null;
  $('player').hidden=true;$('library').hidden=false;$('warning').hidden=true;$('play-time').parentElement.classList.remove('urgent');
  $('frame-slot').replaceChildren();updateBalance();
  if(message)announce(message);
  if(played&&bank.remaining===0){showReport(true);return;}
  if(returnFocus instanceof HTMLElement&&!returnFocus.disabled)returnFocus.focus();else if(!$('earn').disabled)$('earn').focus();
}
const timeExpired='Time’s up! Complete another learning challenge to unlock the arcade.';
function exitGame(){
  if(!currentGame)return;
  stopGame(bank.remaining>0?'Your remaining play time is saved. Choose any available game to resume.':timeExpired);
}
function exitWithEscape(event){
  if(event.key==='Escape'&&currentGame){
    event.preventDefault();event.stopPropagation();exitGame();
  }
}
$('back').onclick=exitGame;
document.addEventListener('keydown',exitWithEscape,true);
function tick(){
  if(!bank.active)return;
  if(bank.remaining<=0){stopGame(timeExpired);return;}
  $('play-time').textContent=formatTime(bank.remaining);$('balance').textContent=formatTime(bank.remaining);
  const urgent=bank.remaining<=30_000;$('warning').hidden=!urgent;$('play-time').parentElement.classList.toggle('urgent',urgent);
}
async function launch(game,trigger){
  if(currentGame||bank.remaining<=0)return;
  const token=++gameToken;currentGame=game;returnFocus=trigger;announce('');
  $('library').hidden=true;$('player').hidden=false;$('playing-title').textContent=game.title;
  $('loading-game').hidden=false;$('loading-game').textContent='Loading '+game.title+'…';
  $('play-time').textContent=formatTime(bank.remaining);$('warning').hidden=true;$('back').focus();
  try{
    await refreshAvailability();if(token!==gameToken)return;
    if(gameStatus.get(game.id)!=='live')throw Error('This game is currently unavailable. Your time was not used.');
    const response=await fetch(game.path,{method:'HEAD',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(7000)});
    if(token!==gameToken)return;
    if(!response.ok)throw Error('This game could not be opened. Your time was not used.');
    iframe=document.createElement('iframe');
    // Allow same-origin game assets/storage; this is a convenience gate, not an isolation/security boundary.
    iframe.setAttribute('sandbox','allow-scripts allow-same-origin');
    iframe.title=game.title;
    iframe.onload=()=>{
      if(token!==gameToken)return;
      try{
        const doc=iframe.contentDocument;
        const path=iframe.contentWindow.location.pathname;
        if(!doc||![game.path,game.path+'index.html'].includes(path)||!doc.querySelector(game.ready))throw Error('Unexpected game page');
        if(game.soloSelector){const mode=doc.querySelector(game.soloSelector);if(mode){mode.value=game.soloValue;mode.disabled=true;}}
        // Route in-game library navigation back to Arcade Pass, not away from the time bank.
        doc.addEventListener('click',event=>{
          const link=event.target.closest?.('a[href]');
          if(link){event.preventDefault();exitGame();}
        },true);
        // Escape also works while keyboard focus is inside the embedded game.
        doc.addEventListener('keydown',exitWithEscape,true);
        clearTimeout(loadingTimeout);$('loading-game').hidden=true;
        if(!bank.active){const before=bank.remaining;if(!bank.start())throw Error('No play time available');reportLog.play(game,before);timer=setInterval(tick,250);}
        tick();
        if(!iframe)return;
        iframe.focus();
      }catch{stopGame('Game could not be loaded or was left. Unused play time is saved.');}
    };
    iframe.src=game.path;$('frame-slot').append(iframe);
    loadingTimeout=setTimeout(()=>{if(token===gameToken)stopGame('Game took too long to load. Your unused time is saved.');},20_000);
  }catch(error){if(token===gameToken)stopGame(error.message||'Game could not load. Your unused time is saved.');}
}
document.addEventListener('visibilitychange',()=>{if(bank.active)tick();else if(!document.hidden&&!currentGame)refreshAvailability().catch(()=>{});});
window.addEventListener('pagehide',()=>{if(bank.active)reportLog.finish(bank.stop());});
window.addEventListener('pageshow',e=>{if(e.persisted&&currentGame)stopGame('Welcome back. Your unused play time is saved.');});
