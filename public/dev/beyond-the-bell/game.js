import {CHART_TITLE,CHART_CLUES,CHART_TARGETS,chartObjective,recordChartClue,restoreChart,paintStarChart} from './star-chart.js';
import {DISCOVERY_SPOTS,spotById,keepsakeForSpot,availableKeepsake,visitSpot,chooseAtSpot,currentSpotChoice,renderSpot} from './discovery-spots.js';
import {displayItem,placeOnShelf,renderLockerDisplay,takeClipping,collectKeepsake} from './locker-display.js';
import {GYM_YARD_DOOR} from './campus-links.js';
import {CROPS, GREENHOUSE, PLANTING_BENCH, cropFor, plant, water, paintPlanter} from './greenhouse.js';
import {actorDirection,loadStudents} from './student-art.js';
import {loadHall,showHall,showsIllustratedHall,illustratedFloorY,hallObjectAt} from './hallway.js';
import {createRoomView,doorwayFor,drawPlanDoor,drawRoomSurroundings,DOOR_HALF_WIDTH,WALL_DEPTH} from './room-view.js';
import {createWalker,mapPoint} from './motion.js';
import {styles} from './character.js';
import {stamp} from './westwood.js';
import {frameDelta,highlightTarget} from './frame.js';
import {WORLD,rooms,people,initialState} from './campus.js';
import {initMascot,mascotEvidence,mascotLead,mascotObjects,mascotInteraction,chooseTrunk,returnMascot,TRUNKS,RETURN_CHOICES} from './mascot.js';
import {makeCampusArt,drawAvatar} from './art.js';
import {discoveries,discover} from './exploration.js';
import {PERIODS,schoolTime,periodAt,tickClock,createSchoolLife,initialDay,notebook,SIDE_STEPS,sideInteraction} from './school-life.js';
import {SKINS,HAIR,CATALOG,STATIONS,FRIENDS,itemById,levelFor,nextLevelXP,initProfile,editProfile,buy,equip,socialize,achievements,attributes,appearance} from './profile.js';
import {ACTIVITIES,initActivities,awardActivity,createActivityUI} from './activities.js';
import {ZONES,GROUND_PORTALS,GROUND_EXIT,CHAPTER_STEPS,initWorld,chapterAction,visitObject,transit,zoneGeometry,paintZone} from './world.js';
import {CLUBS,RANKS,CLUB_STATION,CLUB_POSTS,initClubs,clubRank,nextClubGoal,joinClub,clubActivity,clubMission} from './clubs.js';
import {EVENTS,todayEvent,weekNumber,eventStation,initEvents,finishEvent,SCIENCE_QUESTIONS} from './events.js';
import {selectTarget,routeGuide,drawAtmosphere,setupJournal} from './polish.js';
import {choices,studentLook} from './looks.js';
import {previewStudent,paintPortrait,drawWorldMotion,drawPlayerLabel} from './assets.js';
import {createCampusAudio} from './audio.js';
import {bindMovement} from './input.js';
const $=id=>document.getElementById(id), canvas=$('world'),c=canvas.getContext('2d',{alpha:false}),W=canvas.width,H=canvas.height,KEY='ta.beyond-bell.v1';
let scale=1;
function setDetail(light){
  scale=light ? .75 : 1;
  canvas.width=W*scale;canvas.height=H*scale;
  c.imageSmoothingEnabled=false;
  $('detail').setAttribute('aria-pressed',String(light));
  $('detail').textContent=light?'Graphics: light':'Graphics: full';
}
$('detail').onclick=()=>{setDetail(scale===1);input.focus();};
setDetail(new URLSearchParams(location.search).has('light'));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const benchmark=new URLSearchParams(location.search).has("bench");
function load(){if(benchmark)return initialState();try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.v===1&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=4&&Array.isArray(s.inventory)&&['xp','credits','rep'].every(k=>Number.isFinite(s[k])))return {...s,x:clamp(s.x,20,WORLD.w-20),y:clamp(s.y,20,WORLD.h-20)};}catch{}return initialState();}
let state=initEvents(initClubs(initWorld(initMascot(initActivities(initProfile(initialDay(load()))))))),dialog=false,last=null,saveAt=0,facing='down',walk=0,firstFrame=true,lastRoom='',lastHint='';
state.discovered=Array.isArray(state.discovered)?state.discovered.filter(id=>discoveries.some(d=>d.id===id)):[];
const roomZones={
  ground:{rooms,view:{width:600,fixedY:495},doors:[GROUND_EXIT,GYM_YARD_DOOR]},
  ...ZONES
};
const roomView=createRoomView(WORLD,{w:W,h:H},roomZones),cam=roomView.camera;
const held=new Set(),touch=new Map(),walls=[], furniture=[];let input=null;
// Local, opt-in frame sample for device QA. No network or persistent logging.
const sample=new URLSearchParams(location.search).has('perf')?$('perf'):null;
let samples=[];
function measure(seconds){
  if(!sample)return;
  if(!seconds||document.hidden||panelMode||dialog){samples=[];return;}
  samples.push(seconds);
  const span=samples.reduce((a,b)=>a+b,0);
  if(span<3)return;
  const p95=samples.sort((a,b)=>a-b)[Math.ceil(samples.length*.95)-1];
  sample.textContent=(samples.length/span).toFixed(1)+' FPS · p95 '+Math.round(1000*p95)+' ms';
  samples=[];
}
let minimapAt=-Infinity,mapZone='',guide=null,guideAt=-Infinity,guideZone='',frameTime=0,lastDraw=-Infinity;
const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
const line=(x1,y1,x2,y2,color,width=2)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
const text=(t,x,y,size=14,color='#223a40',align='left')=>{c.font='700 '+size+'px system-ui';c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y);};
const addWall=(x,y,w,h)=>{if(w>0&&h>0)walls.push({x,y,w,h});};
for(const r of rooms){const {x,y,w,h,door,side}=r;const t=WALL_DEPTH;addWall(x,y,t,h);addWall(x+w-t,y,t,h);for(const [s,yy] of [['top',y],['bottom',y+h-t]]){if(s===side){addWall(x,yy,door-DOOR_HALF_WIDTH-x,t);addWall(door+DOOR_HALF_WIDTH,yy,x+w-door-DOOR_HALF_WIDTH,t);}else addWall(x,yy,w,t);}}
const put=(type,x,y,w,h)=>furniture.push({type,x,y,w,h});
for(let a=0;a<3;a++)for(let b=0;b<2;b++)put('desk',115+a*105,132+b*65,70,40);
for(let a=0;a<4;a++)put('books',550+a*120,106,80,105);
put('desk',745,270,90,30);
put('desk',1180,140,140,55);put('plant',1480,85,35,35);put('cabinet',1405,145,88,42);
for(let a=0;a<2;a++)put('table',705+a*185,670,145,52);
put('counter',720,879,340,35);
put('plant',1190,655,55,55);put('plant',1450,655,55,55);put('bench',1180,873,115,34);put('bench',1400,873,115,34);
const obstacles=[...walls,...furniture];
const onCampus=(x,y)=>(x>=25&&x<=1575&&y>=410&&y<=610)||rooms.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);
const collides=(x,y)=>!onCampus(x,y)||obstacles.some(r=>x+11>r.x&&x-11<r.x+r.w&&y+9>r.y&&y-9<r.y+r.h);
const geo=Object.fromEntries(Object.keys(ZONES).map(id=>[id,zoneGeometry(id)]));
function blocked(x,y){return state.zone==='ground'?collides(x,y):geo[state.zone].collides(x,y);}
function currentRooms(){return state.zone==='ground'?rooms:ZONES[state.zone].rooms;}
function currentActors(){return state.zone==='ground'?life.actors:ZONES[state.zone].people;}
if(blocked(state.x,state.y)){const p=state.zone==='ground'?WORLD.spawn:state.zone==='upper'?{x:100,y:555}:{x:800,y:550};state.x=p.x;state.y=p.y;}
const art=makeCampusArt(WORLD,rooms,walls,furniture),zoneArt={};
function currentArt(){if(state.zone==='ground')return art;return zoneArt[state.zone]??=paintZone(state.zone,WORLD.w,WORLD.h,geo[state.zone]);}
let life=createSchoolLife(people,collides,WORLD.w,WORLD.h),lastPeriod=-1,lastClock='',bellUntil=0,bellAudio=null,soundEnabled=false;
const audio=createCampusAudio();let musicEnabled=false;
function ring(){audio.effect('bell');}
$('sound').onclick=async()=>{soundEnabled=await audio.setEnabled(!soundEnabled);if(!soundEnabled){musicEnabled=audio.setMusic(false);$('music').textContent='Music: off';$('music').setAttribute('aria-pressed','false');}$('sound').textContent=soundEnabled?'Sound: on':'Sound: off';$('sound').setAttribute('aria-pressed',String(soundEnabled));};
$('music').onclick=async()=>{if(!musicEnabled&&!soundEnabled){soundEnabled=await audio.setEnabled(true);$('sound').textContent=soundEnabled?'Sound: on':'Sound: off';$('sound').setAttribute('aria-pressed',String(soundEnabled));if(!soundEnabled)return;}musicEnabled=audio.setMusic(!musicEnabled);$('music').textContent=musicEnabled?'Music: on':'Music: off';$('music').setAttribute('aria-pressed',String(musicEnabled));};
let panelMode='',panelReturn=null,eventRun=null,lastEventDay=0;
const activityUI=createActivityUI({body:$('panel-body'),notify:m=>$('panel-message').textContent=m,onFinish:(id,score)=>{if(eventRun){const e=eventRun;const result=finishEvent(state,e.id,score);state=result.state;eventRun=null;hud();save();return {...result,state,event:true};}const result=awardActivity(state,id,score);const club=clubActivity(result.state,id,score);state=club.state;hud();save();return {...result,state,message:result.message+(club.message?' '+club.message:'')};}});
function save(){if(benchmark)return;try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}}
function hud(){guideAt=-Infinity;$('quick-xp').textContent=state.xp+' XP';$('quick-credits').textContent=state.credits+' credits';$('quick-level').textContent='Lv '+levelFor(state.xp);const e=todayEvent(state.day);$('event-today').textContent=e.day+' · '+e.name;$('event-details').textContent=e.description+' '+(state.events[e.id].lastDay===state.day?'Completed today.':'Find the event marker '+(e.zone==='upper'?'upstairs':e.zone==='outside'?'outdoors':'on the first floor')+'.');$('event-records').textContent='Week '+weekNumber(state.day)+' · '+Object.values(state.events).reduce((n,r)=>n+r.entries,0)+' entries · '+Object.values(state.events).reduce((n,r)=>n+r.wins,0)+' first places/check-ins'; $('club-records').textContent=CLUBS.filter(c=>state.clubs[c.id]).map(c=>c.name+' · '+RANKS[clubRank(state.clubs[c.id].points)]+' ('+state.clubs[c.id].points+'/'+nextClubGoal(state.clubs[c.id].points)+')').join(' | ')||'Visit the upstairs club commons to join a club.'; $('chapter2').textContent=CHAPTER_STEPS[state.chapter];$('chapter-title').textContent=state.chapter===0?'Chapter 1: The Missing Mascot':'Chapter 2: The Forgotten Archive';$('zone-discoveries').textContent=state.zoneDiscoveries.length+' additional campus discoveries'; $('activity-records').textContent=ACTIVITIES.map(a=>a.name+': '+state.activities[a.id].best+' best · '+a.skill+' '+state.activities[a.id].skill).join(' | '); $('playername').textContent=state.profile.name;$('level').textContent='Level '+levelFor(state.xp)+' • '+state.xp+' / '+nextLevelXP(state.xp)+' XP';$('skills').textContent=attributes(state).map(a=>a.name+' '+a.value).join(' · ');$('badges').textContent=achievements(state).filter(a=>a.done).map(a=>a.name).join(' · ')||'No achievements yet';$('friends').textContent=Object.entries(state.profile.bonds).map(([id,b])=>(life.actors.find(a=>a.id===id)?.name||id)+' '+b.points+'/5').join(' · ')||'Meet students to build friendships.'; $('xp').textContent=state.xp;$('credits').textContent=state.credits;$('rep').textContent=state.rep;$('objective').textContent=mascotLead(state).text;$('inventory').textContent=state.inventory.join(' · ')||'Empty';$('discoveries').textContent=(state.discovered||[]).length+' / '+discoveries.length+' discoveries';$('found').textContent=discoveries.filter(d=>state.discovered?.includes(d.id)).map(d=>d.name).join(' · ')||'Explore objects around the school.';$('sidequest').textContent=SIDE_STEPS[state.side];
  const clues=mascotEvidence(state);
  $('case-notes').hidden=clues.length===0;
  renderEvidence($('steps'),clues);
  $('route-toggle').setAttribute('aria-pressed',String(state.mascot.guide));
  $('route-toggle').textContent='Route guide: '+(state.mascot.guide?'on':'off');
  const foundSpots=DISCOVERY_SPOTS.filter(spot=>state.spotRecords[spot.id]);
  const chart=state.starChart;
  $('star-chart-journal').hidden=!(chart.seen||chart.log||chart.plate);
  $('star-chart-objective').textContent=chartObjective(chart);
  $('spot-count').textContent=foundSpots.length+' / '+DISCOVERY_SPOTS.length+' close-ups found';
  $('spot-found').textContent=foundSpots.length?foundSpots.map(spot=>spot.name).join(' · '):'Look closely at furniture and displays around Westwood.';
  const crop=cropFor(state.planter);
  $('greenhouse-record').hidden=!crop;
  if(crop)$('greenhouse-record').textContent='Greenhouse planter · '+crop.name+' ('+(state.planter.grown?'grown':'seedlings')+')';
  const decorations=state.lockerDisplay.owned.filter(id=>id!=='westwood-pennant').map(id=>displayItem(id).name);
  $('locker-collection').hidden=decorations.length===0;
  $('locker-collection').textContent=decorations.length?'Locker 108 decorations · '+decorations.join(', '):'';
}
function renderEvidence(list, clues){
  list.replaceChildren(...clues.map(clue=>{
    const item=document.createElement('li');
    const name=document.createElement('strong');
    name.textContent=clue.name;
    item.append(name,document.createTextNode(' · '+clue.text));
    return item;
  }));
}
$('route-toggle').onclick=()=>{
  state={...state,mascot:{...state.mascot,guide:!state.mascot.guide}};
  hud();
  save();
};
function candidates(){
  const normal=state.zone==='ground'
    ? [...life.actors,...discoveries,...STATIONS,...ACTIVITIES,...GROUND_PORTALS,...(state.side===1?[notebook]:[])]
    : [...currentActors(),...ZONES[state.zone].objects,...ZONES[state.zone].portals,...(state.zone==='upper'?[CLUB_STATION]:[])];
  return normal.concat(DISCOVERY_SPOTS.filter(spot=>spot.zone===state.zone),mascotObjects(state,state.zone),CLUB_POSTS.filter(p=>p.zone===state.zone),
    todayEvent(state.day).zone===state.zone?[eventStation(state.day)]:[]);
}
function isQuestTarget(o){
  return mascotLead(state).ids.includes(o.id)
    || ((state.side===0||state.side===2)&&o.id==='riley') || (state.side===1&&o.id==='notebook')
    || (state.chapter===1&&o.id==='archive-door') || (state.chapter===2&&o.id==='founders-journal')
    || (state.chapter===3&&o.id==='principal');
}
function nearby(){return selectTarget(state,candidates(),isQuestTarget,state.zone==='ground'?walls:geo[state.zone].walls);}
function interact(){interactWith(nearby());}
function interactWith(o){if(panelMode)return;if(dialog){close();return;}if(!o)return;if(o.to){const next=transit(state,o);if(next!==state){state=next;audio.effect('portal');input?.reset();held.clear();touch.clear();firstFrame=true;lastRoom='';hud();save();return;}}if(o.station){openPanel(o.station);return;}if(o.club){const result=clubMission(state,o);state=result.state;hud();save();dialog=true;input?.reset();held.clear();touch.clear();paintPortrait($('portrait'),o);audio.effect('interact');$('speaker').textContent=o.name;$('speech').textContent=o.description+' '+result.message;$('dialogue').hidden=false;return;}const priorXP=state.xp;
  const chapter=chapterAction(state,o.id);
  const story=chapter.message?chapter:mascotInteraction(state,o.id);
  if(story?.panel){openPanel(story.panel);return;}
  const side=sideInteraction(state,o.id);
  const line=story?.message||side.message||(o.to?'The archive is locked. Find the key first.':null)||o.description||o.lines?.[0]||'See you around!';
  state=story?.state??(side.message?side.state:o.description?(state.zone==='ground'?discover(state,o.id):visitObject(state,o)):state);
  state=socialize(initWorld(state),o.id);
  hud();save();dialog=true;input?.reset();held.clear();touch.clear();
  paintPortrait($('portrait'),{...o,speaking:true});
  audio.effect(state.xp>priorXP?'quest':'interact');
  $('speaker').textContent=o.name;$('speech').textContent=line;$('dialogue').hidden=false;
}
function close(){dialog=false;$('dialogue').hidden=true;input?.reset();input?.focus();}
function makeButton(label,action,disabled=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.onclick=action;return b;}
function openPanel(mode){activityUI.stop();eventRun=null;panelMode=mode;panelReturn=document.activeElement;input?.reset();held.clear();touch.clear();dialog=true;$('dialogue').hidden=true;$('profile-panel').hidden=false;$('shell').inert=true;renderPanel();$('panel-close').focus();}
function closePanel(){activityUI.stop();eventRun=null;panelMode='';$('profile-panel').hidden=true;$('shell').inert=false;dialog=false;input?.reset();held.clear();touch.clear();input?.focus();}
function renderMascotPanel(){
  const isTrunk=panelMode==='mascot-trunks';
  const body=$('panel-body');
  const prompt=document.createElement('p');
  $('panel-title').textContent=isTrunk?'Which trunk holds the Wildcat?':'How should Westwood welcome back the Wildcat?';
  $('panel-message').textContent='';
  prompt.textContent=isTrunk?'Use the latest checkout time and the official costume emblem.':
    'You can keep the return quiet or help the crew reveal the Wildcat at the rally.';
  body.replaceChildren(prompt);
  if(isTrunk){
    const notes=document.createElement('ul');
    notes.className='case-evidence';
    renderEvidence(notes,mascotEvidence(state));
    body.append(notes);
  }
  const actions=document.createElement('div');
  actions.className='case-actions';
  for(const choice of isTrunk?TRUNKS:RETURN_CHOICES){
    actions.append(makeButton(choice.label,()=>{
      const result=isTrunk?chooseTrunk(state,choice.id):returnMascot(state,choice.id);
      if(result.state!==state){
        state=socialize(initWorld(result.state),isTrunk?'prop-trunks':'principal');
        hud();
        save();
        audio.effect('quest');
        actions.replaceChildren(makeButton('Continue',closePanel));
        actions.firstElementChild.focus();
      }
      $('panel-message').textContent=result.message;
    }));
  }
  body.append(actions);
}
function renderGreenhouse(message=''){
  $('panel-title').textContent='Planting bench';
  $('panel-message').textContent=message;
  const body=$('panel-body');
  const crop=cropFor(state.planter);
  const status=document.createElement('p');
  status.textContent=!crop?'Choose a seed packet for the empty planter.':
    state.planter.grown?crop.name+' is growing in your planter. You can leave it here or grow something else.':
    crop.name+' seedlings are in your planter. Give them some water.';
  body.replaceChildren(status);
  const update=(next,note)=>{
    state=next;
    hud();
    save();
    audio.effect('interact');
    renderGreenhouse(note);
    (body.querySelector('[data-water], [data-clipping]')||$('panel-close')).focus();
  };
  if(crop&&!state.planter.grown){
    const button=makeButton('Water seedlings',()=>update(water(state),crop.name+' has filled out the planter.'));
    button.dataset.water='';
    body.append(button);
  }
  if(crop&&state.planter.grown){
    const collected=state.lockerDisplay.owned.includes(crop.id);
    const note=document.createElement('p');
    note.textContent=collected?'You have a '+crop.name.toLowerCase()+' clipping for Locker 108.':
      'Take a clipping to display in Locker 108 in the main hall.';
    body.append(note);
    if(!collected){
      const button=makeButton('Take a clipping',()=>update(takeClipping(state),crop.name+' clipping collected. Display it in Locker 108.'));
      button.dataset.clipping='';
      body.append(button);
    }
  }
  for(const choice of CROPS){
    const row=document.createElement('div');
    row.className='shop-row seed-row';
    const caption=document.createElement('span');
    const name=document.createElement('strong');
    name.textContent=choice.name;
    const detail=document.createElement('small');
    detail.textContent=choice.detail;
    caption.append(name,detail);
    const label=crop?.id===choice.id?'In planter':crop?'Replace with '+choice.name:'Plant '+choice.name;
    const button=makeButton(label,()=>update(plant(state,choice.id),choice.name+' seedlings planted.'),crop?.id===choice.id);
    row.append(caption,button);
    body.append(row);
  }
}
function renderDiscoverySpot(focusChoice,message=''){
  const spot=spotById(panelMode.slice(5));
  const spotRecords=visitSpot(state.spotRecords,spot.id);
  if(spotRecords!==state.spotRecords){
    state={...state,spotRecords};
    hud();
    save();
  }
  const body=$('panel-body');
  $('panel-title').textContent=spot.name;
  $('panel-message').textContent=message||currentSpotChoice(spotRecords,spot)?.detail||'';
  renderSpot(body,spot,spotRecords,choice=>{
    state={...state,spotRecords:chooseAtSpot(state.spotRecords,spot.id,choice)};
    const chart=recordChartClue(state.starChart,spot.id,choice);
    if(chart!==state.starChart){
      state={...state,starChart:chart};
      hud();
    }
    save();
    audio.effect('interact');
    renderDiscoverySpot(choice);
  },focusChoice);

  const item=keepsakeForSpot(spot.id);
  if(!item)return;
  if(state.lockerDisplay.owned.includes(item.id)){
    const note=document.createElement('p');
    note.className='keepsake-note';
    note.textContent=item.name+' is in your Locker 108 collection.';
    body.append(note);
  }else if(availableKeepsake(spotRecords,spot.id)){
    body.append(makeButton('Collect '+item.name,()=>{
      const next=collectKeepsake(state,spot.id);
      if(next===state)return;
      state=next;
      hud();
      save();
      audio.effect('quest');
      renderDiscoverySpot(null,'Collected '+item.name+'. Display it at Locker 108 in the main hall.');
      $('panel-close').focus();
    }));
  }
}
function renderStarChart(message=''){
  const body=$('panel-body');
  const display=ZONES.upper.objects.find(object=>object.station==='star-chart');
  if(!state.starChart.seen){
    state=visitObject({...state,starChart:{...state.starChart,seen:true}},display);
    hud();
    save();
  }
  const chart=state.starChart;
  $('panel-title').textContent=CHART_TITLE;
  $('panel-message').textContent=message;
  const board=document.createElement('canvas');
  board.width=420;
  board.height=170;
  board.className='star-chart-board';
  board.setAttribute('role','img');
  board.setAttribute('aria-label',chart.restored?'Restored star chart of Orion':'Empty star chart frame');
  paintStarChart(board.getContext('2d'),0,0,board.width,board.height,chart.restored);
  const direction=document.createElement('p');
  direction.textContent=chartObjective(chart);
  const photo=document.createElement('small');
  photo.textContent=display.description;
  body.replaceChildren(board,direction,photo);
  if(chart.restored)return;

  const clues=document.createElement('ul');
  for(const clue of ['log','plate']){
    if(!chart[clue])continue;
    const entry=document.createElement('li');
    entry.textContent=CHART_CLUES[clue];
    clues.append(entry);
  }
  if(clues.children.length)body.append(clues);
  if(!chart.log||!chart.plate)return;

  const actions=document.createElement('div');
  actions.className='case-actions spot-actions';
  for(const target of CHART_TARGETS){
    const button=makeButton(target.name,()=>{
      const next=restoreChart(state.starChart,target.id);
      if(next===state.starChart){
        $('panel-message').textContent='That chart does not match the club’s final observation. Compare the letter on the plate with the list in the log.';
        return;
      }
      state={...state,starChart:next};
      hud();
      save();
      audio.effect('quest');
      renderStarChart('The observatory display lights up with the club’s restored chart.');
      $('panel-close').focus();
    });
    actions.append(button);
  }
  body.append(actions);
}
function renderPanel(message=''){if(panelMode==='star-chart'){renderStarChart(message);return;}if(panelMode.startsWith('spot:')){renderDiscoverySpot();return;}if(panelMode==='greenhouse'){renderGreenhouse(message);return;}if(panelMode.startsWith('mascot-')){renderMascotPanel();return;}if(panelMode==='event'){const e=todayEvent(state.day),body=$('panel-body');body.replaceChildren();$('panel-title').textContent=e.name;$('panel-message').textContent=message;const info=document.createElement('p');info.textContent=e.description;body.append(info);if(state.events[e.id].lastDay===state.day){const done=document.createElement('p');done.textContent='You already entered today. This event returns next school week.';body.append(done);return;}if(!e.activity){body.append(makeButton('Check in',()=>{const r=finishEvent(state,e.id,1);state=r.state;hud();save();renderPanel(r.message);}));return;}const rivals=document.createElement('p');rivals.textContent='Simulated opponents: '+e.rivals.map(r=>r.name+' '+r.score).join(' · ');body.append(rivals,makeButton('Enter competition',()=>{eventRun=e;panelMode='activity:'+e.activity;activityUI.open(e.activity,state.activities[e.activity],{event:true,questions:e.id==='science-fair'?SCIENCE_QUESTIONS:undefined});}));return;}if(panelMode==='clubs'){const body=$('panel-body');body.replaceChildren();$('panel-title').textContent='Westwood clubs';$('panel-message').textContent=message;for(const c of CLUBS){const r=state.clubs[c.id],card=document.createElement('div');card.className='club-card';const heading=document.createElement('h3');heading.textContent=c.name;const desc=document.createElement('p');desc.textContent=c.description;const details=document.createElement('p');details.textContent=r?RANKS[clubRank(r.points)]+' · '+r.points+'/'+nextClubGoal(r.points)+' club points':'Not a member';card.append(heading,desc,details);if(!r)card.append(makeButton('Join club',()=>{state=joinClub(state,c.id);hud();save();renderPanel('Welcome to '+c.name+'!');}));else{const instruction=document.createElement('small');instruction.textContent=c.activity?'Qualifying rounds earn club points (up to three daily).':'Complete the marked club project once daily.';card.append(instruction);}body.append(card);}return;}if(panelMode.startsWith('activity:')){const id=panelMode.split(':')[1],a=ACTIVITIES.find(a=>a.id===id);$('panel-title').textContent=a.name;activityUI.open(id,state.activities[id]);return;}const p=state.profile,body=$('panel-body');body.replaceChildren();$('panel-title').textContent=panelMode==='shop'?'Westwood school store':panelMode==='locker'?'Personal locker 108':'Create your student';$('panel-message').textContent=message;const addText=t=>{const el=document.createElement('p');el.textContent=t;body.append(el);};if(panelMode==='shop'){addText('Available credits: '+state.credits+' • Level '+levelFor(state.xp));for(const i of CATALOG.filter(i=>i.price>0)){const owned=p.owned.includes(i.id),locked=levelFor(state.xp)<i.level;const row=document.createElement('div');row.className='shop-row';const label=document.createElement('span');label.textContent=i.name+' · '+i.price+' credits'+(locked?' · Level '+i.level:'');row.append(label,makeButton(owned?'Owned':'Buy',()=>{const result=buy(state,i.id);state=result.state;hud();save();renderPanel(result.message);},owned||locked||state.credits<i.price));body.append(row);}return;}if(panelMode==='locker'){
  renderLockerDisplay(body,state,(index,id)=>{
    state=placeOnShelf(state,index,id);
    hud();
    save();
    renderPanel(id?displayItem(id).name+' placed.':'Shelf cleared.');
    body.querySelector('[data-shelf="'+index+'"]')?.focus();
  });
  const clothingHeading=document.createElement('h3');
  clothingHeading.textContent='Outfit and locker style';
  body.append(clothingHeading);
  for(const kind of ['shirt','bag','locker']){const row=document.createElement('div');row.className='shop-row';const label=document.createElement('span');label.textContent=kind==='shirt'?'Clothing':kind==='bag'?'Backpack':'Locker style';const select=document.createElement('select');select.setAttribute('aria-label',label.textContent);for(const i of CATALOG.filter(i=>i.kind===kind&&p.owned.includes(i.id))){const opt=document.createElement('option');opt.value=i.id;opt.textContent=i.name;select.append(opt);}select.value=p[kind];select.onchange=()=>{state=equip(state,select.value);hud();save();$('panel-message').textContent='Equipped '+itemById(select.value).name;};row.append(label,select);body.append(row);}body.append(makeButton('Edit student',()=>{panelMode='create';renderPanel();}));return;}addText('Choose an in-game nickname and appearance. No real name is needed.');const name=document.createElement('input');name.maxLength=24;name.value=p.name;name.setAttribute('aria-label','Student nickname');body.append(name);let skin=p.skin,hair=p.hair,style=p.style;
const card=document.createElement('div'),photo=document.createElement('canvas');
photo.width=96;photo.height=96;photo.setAttribute('aria-label','Current appearance');
card.className='id-card';card.append(photo);
const info=document.createElement('div'),student=document.createElement('strong');
info.append('WESTWOOD HIGH',student,'Student ID • Year 1');card.append(info);
const selection=studentLook(p),model=document.createElement('canvas');
model.width=93;model.height=134;model.className='student-model';
model.setAttribute('aria-label','Full body preview');card.append(model);
body.prepend(card);
function preview(){
  student.textContent=name.value.trim()||'New student';
  const actor={...appearance(state),skin,hair,style,...selection};
  paintPortrait(photo,actor);previewStudent(model,actor);
}
name.addEventListener('input',preview);preview();
const options=document.createElement('div');options.className='cuts';
for(const [idx,cut] of styles.entries()){
  const button=makeButton(cut,()=>{
    style=idx;preview();
    for(const peer of options.children)peer.setAttribute('aria-pressed',String(peer===button));
  });
  button.setAttribute('aria-pressed',String(idx===style));options.append(button);
}
body.append(options);
const controls=document.createElement('div');controls.className='student-choices';
for(const [key,values] of Object.entries(choices)){
  const label=document.createElement('label'),select=document.createElement('select');
  label.textContent=key[0].toUpperCase()+key.slice(1);
  for(const value of values)select.add(new Option(value,value));
  select.value=selection[key];
  select.onchange=()=>{selection[key]=select.value;preview();};
  label.append(select);controls.append(label);
}
body.append(controls);
for(const [label,colors,selected,set] of [['Skin tone',SKINS,skin,v=>skin=v],['Hair color',HAIR,hair,v=>hair=v]]){const row=document.createElement('div');row.className='palette';const heading=document.createElement('span');heading.textContent=label;row.append(heading);for(const [idx,color] of colors.entries()){const b=makeButton(String(idx+1),()=>{set(color);preview();for(const peer of row.querySelectorAll('button'))peer.setAttribute('aria-pressed',String(peer===b));});b.style.background=color;b.setAttribute('aria-label',label+' '+(idx+1));b.setAttribute('aria-pressed',String(color===selected));row.append(b);}body.append(row);}body.append(makeButton('Save student',()=>{state=editProfile(state,{name:name.value,skin,hair,style,...selection});hud();save();closePanel();}));}
$('panel-close').onclick=()=>{if(!state.profile.created){state=editProfile(state,{});hud();save();}closePanel();};$('edit-profile').onclick=()=>openPanel('create');
// Only actual visible overlays pause input. Journal focus cannot disable WASD or arrow controls.
function canMove(){return !document.hidden&&!panelMode&&$('profile-panel').hidden&&$('dialogue').hidden;}
for(const surface of [canvas,document.querySelector('.controls')]){
  surface.addEventListener('contextmenu',event=>event.preventDefault());
}
const walker=createWalker(()=>state,blocked);
function movePlayer(){
  if(!canMove()){walker.clear();return;}
  const keys=touch.size?new Set([...held,...touch.values()]):held;
  const result=walker.advance(performance.now(),keys);
  if(!result){walk=0;return;}
  facing=result.facing;
  walk=result.distance>.01?walk+result.distance*.075:0;
}
input=bindMovement({canvas,flush:movePlayer,cancel:walker.clear,buttons:document.querySelectorAll('[data-dir]'),held,touch,canMove:()=>canMove(),onInteract:interact,onEscape:()=>{if(panelMode){$('panel-close').onclick();return true;}if(dialog||!$('dialogue').hidden){close();return true;}return false;},clear:()=>{activityUI.suspend();save();}});
window.addEventListener('keydown',e=>{if(panelMode&&e.key==='Tab'){const nodes=[...$('profile-panel').querySelectorAll('button:not([disabled]),input,select,[tabindex="0"]')];if(nodes.length&&(e.shiftKey&&document.activeElement===nodes[0]||!e.shiftKey&&document.activeElement===nodes.at(-1))){e.preventDefault();nodes[e.shiftKey?nodes.length-1:0].focus();}}});
$('resume').onclick=()=>{if(panelMode){$('panel-close').onclick();return;}close();$('shell').inert=false;firstFrame=true;input.focus();};
$('interact').onclick=interact;$('continue').onclick=close;$('reset').onclick=()=>{if(confirm('Start a new game and erase your saved progress?')){activityUI.stop();eventRun=null;state=initEvents(initClubs(initWorld(initMascot(initActivities(initProfile(initialDay(initialState())))))));state.discovered=[];life=createSchoolLife(people,collides,WORLD.w,WORLD.h);lastPeriod=-1;lastClock='';bellUntil=0;firstFrame=true;input?.reset();held.clear();touch.clear();close();lastEventDay=0;hud();save();openPanel('create');}};
canvas.addEventListener('pointerdown',e=>{
  input.focus();
  if(!canMove())return;
  const p=mapPoint(canvas.getBoundingClientRect(),e.clientX,e.clientY,W,H,cam);
  if(!p)return;
  const id=illustratedHall&&hallObjectAt(p);
  if(id){
    const target=selectTarget(state,candidates().filter(o=>o.id===id),isQuestTarget,walls);
    if(target)interactWith(target);
    return;
  }
  const target=selectTarget(state,candidates().filter(o=>{
    if(!illustratedHall||!o.skin)return dist(o,p)<55;
    return Math.hypot(o.x-p.x,illustratedFloorY(o.y)-p.y)<55;
  }),isQuestTarget,
    state.zone==='ground'?walls:geo[state.zone].walls);
  if(target)interactWith(target);
});
let hallArt=null,illustratedHall=false;
const lowMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function draw(){
const z=cam.zoom||1,viewW=W/z,viewH=H/z;
const cx=Math.round(cam.x*z)/z,cy=Math.round(cam.y*z)/z;
c.setTransform(scale*z,0,0,scale*z,0,0);c.translate(-cx,-cy);
const scene=currentArt();
c.drawImage(scene,cx,cy,viewW,viewH,cx,cy,viewW,viewH);
if(state.zone==='upper'&&roomView.room?.id==='science'){
  paintStarChart(c,878,312,44,24,state.starChart.restored,{label:false});
}
if(state.zone==='upper'&&roomView.room?.id==='auditorium'){
  const light=currentSpotChoice(state.spotRecords,spotById('light-board'));
  if(light){
    c.save();
    c.globalAlpha=.24;
    rect(88,841,514,66,light.color);
    c.restore();
  }
}
if(scale===1&&!lowMotion.matches)drawWorldMotion(c,state.zone,frameTime);if(state.zone==='ground'){const lk=itemById(state.profile.locker);rect(674,423,27,33,'#344e56');rect(677,426,21,27,lk.color);rect(692,438,3,6,'#e9d5a6');if(lk.id==='stars')text('★',687,438,12,'#fff2b3','center');text('108',687,421,11,'#e8d9b5','center');rect(1005,824,66,22,'#315f63');text('STORE',1038,839,12,'#f3dba4','center');for(const a of ACTIVITIES){rect(a.x-32,a.y-18,64,20,'#315f63');text(a.label,a.x,a.y-4,11,'#f3dba4','center');}
if(state.side===1){rect(notebook.x-10,notebook.y-8,20,15,'#875a76');rect(notebook.x-7,notebook.y-6,15,11,'#bd8da8');text('!',notebook.x,notebook.y-15,16,'#805c29','center');}
}for(const a of [...(state.zone==='upper'?[CLUB_STATION]:[]),...CLUB_POSTS.filter(p=>p.zone===state.zone)]){rect(a.x-36,a.y-18,72,22,'#735e88');text(a.id==='club-desk'?'JOIN CLUBS':'CLUB TASK',a.x,a.y-3,11,'#f4e2c6','center');}const e=todayEvent(state.day);if(e.zone===state.zone){rect(e.x-44,e.y-20,88,24,'#b98542');text('TODAY’S EVENT',e.x,e.y-4,10,'#fff2d5','center');}const portals=state.zone==='ground'?GROUND_PORTALS:ZONES[state.zone].portals;for(const p of portals){const locked=p.requires&&state.chapter<p.requires;const half=p.marker?58:36;rect(p.x-half,p.y-18,half*2,25,locked?'#685b57':'#365e67');text(locked?'LOCKED':p.marker??(p.to==='ground'?'RETURN':p.to==='upper'?'STAIRS ↑':p.to==='outside'?'OUTSIDE':'ARCHIVE'),p.x,p.y-2,11,'#f2dfad','center');}if(state.zone!=='ground')for(const o of ZONES[state.zone].objects){if(o.station)continue;rect(o.x-10,o.y-10,20,15,o.chapter?'#b98a4f':'#88a89f');text(o.chapter?'!':'?',o.x,o.y-13,15,'#f3d99b','center');}
if(illustratedHall){
  showHall(c,hallArt,itemById(state.profile.locker),roomView.openness);
  for(const p of GROUND_PORTALS){
    if(p.y<410||p.y>610)continue;
    rect(p.x-34,p.y-17,68,19,'#162c36');text(p.to==='upper'?'STAIRS ↑':'OUTSIDE',p.x,p.y-4,10,'#ffebad','center');
  }
}
for(const room of currentRooms()){
  if(illustratedHall&&room.side==='bottom')continue;
  const door=doorwayFor(room);
  if(door.x<cx-53||door.x>cx+viewW+53||door.y<cy-53||door.y>cy+viewH+53)continue;
  drawPlanDoor(c,door,roomView.openness(room.id),room.openAir);
}
for(const door of roomZones[state.zone].doors??[]){
  drawPlanDoor(c,door,roomView.openness(door.id),door.openAir);
}
if(state.zone==='outside'&&GREENHOUSE.x<cx+viewW&&GREENHOUSE.x+GREENHOUSE.w>cx){
  paintPlanter(c,state.planter);
  const crop=cropFor(state.planter);
  const {x,y}=PLANTING_BENCH;
  rect(x-49,y-22,98,17,'#33584b');
  text(crop?crop.name:'PLANTING BENCH',x,y-10,10,'#fff2cc','center');
}
for(const spot of DISCOVERY_SPOTS){
  if(spot.zone!==state.zone||Math.hypot(state.x-spot.x,state.y-spot.y)>148)continue;
  c.fillStyle=state.spotRecords[spot.id]?'#a5c4aa':'#f3d28c';
  c.beginPath();c.arc(spot.x,spot.y-8,4,0,Math.PI*2);c.fill();
}
for(const clue of mascotObjects(state,state.zone)){
  rect(clue.x-12,clue.y-9,24,17,'#3b3947');
  rect(clue.x-10,clue.y-11,20,15,clue.color);
  line(clue.x-6,clue.y-5,clue.x+6,clue.y-5,'#77654d',2);
  text('!',clue.x,clue.y-16,16,'#ffe19a','center');
}
const playerActor={...appearance(state),id:'player',x:state.x,y:illustratedHall?illustratedFloorY(state.y):state.y};
for(const p of [...currentActors()].sort((a,b)=>a.y-b.y)){
if(illustratedHall&&(p.y<407||p.y>612))continue;
const player=false;if(p.x<cam.x-80||p.x>cam.x+viewW+80||p.y<cam.y-80||p.y>cam.y+viewH+80)continue;
const quest=isQuestTarget(p);
const actor=illustratedHall?{...p,y:illustratedFloorY(p.y)}:p;
drawAvatar(c,actor,{player,dir:actorDirection(p,state),walk:p.walk,quest});
if(!player&&!quest&&dist(state,p)<125&&dist(state,p)>40){c.font='bold 12px system-ui';const width=c.measureText(p.name).width+12;rect(p.x-width/2,actor.y-89,width,16,'#243a40dd');text(p.name,p.x,actor.y-77,12,'#fff4d8','center');}}
drawRoomSurroundings(c,roomView.focus,roomView.focusAmount,{x:cx,y:cy,w:viewW,h:viewH});
const o=nearby();
if(frameTime-guideAt>250||guideZone!==state.zone){guide=state.mascot.guide?routeGuide(state,currentActors(),currentRooms(),portals):null;guideAt=frameTime;guideZone=state.zone;}if(guide&&(!o||guide.target.id!==o.id)){const p=guide.marker;
if(p.x<cx+22||p.x>cx+viewW-22||p.y<cy+23||p.y>cy+viewH-18){
  const x=clamp(p.x,cx+16,cx+viewW-16),y=clamp(p.y,cy+28,cy+viewH-23);
  c.save();c.translate(x,y);c.rotate(Math.atan2(p.y-y,p.x-x));
  c.fillStyle='#152c39';c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fill();
  c.fillStyle='#ffd37a';c.beginPath();c.moveTo(5,0);c.lineTo(-3,-4);c.lineTo(-3,4);c.closePath();c.fill();c.restore();
}else{c.fillStyle='#eac477';c.beginPath();c.moveTo(p.x,p.y-31);c.lineTo(p.x+8,p.y-42);c.lineTo(p.x,p.y-53);c.lineTo(p.x-8,p.y-42);c.closePath();c.fill();}}
if(o&&!o.skin)highlightTarget(c,o);
c.setTransform(scale,0,0,scale,0,0);if(scale===1)drawAtmosphere(c,W,H,state.zone,state.minute);c.save();try{c.scale(z,z);c.translate(-cx,-cy);drawAvatar(c,playerActor,{player:true,dir:facing,walk});if(!currentActors().some(a=>Math.abs(a.x-state.x)<42&&a.y<state.y&&a.y>state.y-94))drawPlayerLabel(c,playerActor);}finally{c.restore();}
const room=roomView.room, name=(state.zone==='ground'?'First floor':ZONES[state.zone].name)+(room?' · '+room.name:state.zone==='ground'?' · Main Hall':''), hint=o?'E · '+o.name:guide?'◆ '+guide.label:'Explore Westwood High';if(name!==lastRoom){
  $('location').textContent=name;lastRoom=name;
  $('room-exit').hidden=!room;
  if(room){
    const exit=state.zone==='outside'?'Garden path':'Hallway';
    $('room-exit').textContent=(room.side==='top'?'↑ ':'↓ ')+exit;
  }
}if(hint!==lastHint){$('hint').textContent=hint;lastHint=hint;}
if(frameTime-minimapAt>=100||mapZone!==state.zone){minimapAt=frameTime;mapZone=state.zone;const m=$('minimap'),mc=m.getContext('2d'),sx=m.width/WORLD.w,sy=m.height/WORLD.h;mc.fillStyle='#273e45';mc.fillRect(0,0,m.width,m.height);mc.fillStyle='#9caea8';if(state.zone==='ground'||state.zone==='upper')mc.fillRect(25*sx,410*sy,1550*sx,200*sy);else if(state.zone==='outside')mc.fillRect(70*sx,70*sy,1460*sx,860*sy);else mc.fillRect(405*sx,205*sy,790*sx,470*sy);for(const r of currentRooms()){mc.fillStyle=r.id===room?.id?'#e1bd77':'#75938b';mc.fillRect(r.x*sx,r.y*sy,r.w*sx,r.h*sy);}mc.strokeStyle='#f2dfab';mc.strokeRect(cam.x*sx,cam.y*sy,viewW*sx,viewH*sy);for(const actor of currentActors()){mc.fillStyle=isQuestTarget(actor)?'#ffe095':'#78d4db';mc.beginPath();mc.arc(actor.x*sx,actor.y*sy,2,0,Math.PI*2);mc.fill();}mc.fillStyle='#172f39';mc.beginPath();mc.arc(state.x*sx,state.y*sy,5,0,Math.PI*2);mc.fill();mc.fillStyle='#fff3bd';mc.beginPath();mc.arc(state.x*sx,state.y*sy,3.5,0,Math.PI*2);mc.fill();if(guide){mc.fillStyle='#ffe095';mc.fillRect(guide.marker.x*sx-2,guide.marker.y*sy-2,4,4);}}
}
let renderFault='';document.addEventListener('visibilitychange',()=>{ last=null; });
function loop(ts){
  if(!benchmark)requestAnimationFrame(loop);
  const {elapsed,motion:dt,steps,step}=frameDelta(last,ts);
  last=document.hidden?null:ts;
  frameTime=ts;measure(elapsed);
  audio.tick(!document.hidden&&!panelMode);
  if(panelMode.startsWith('activity:')&&!document.hidden)activityUI.tick(elapsed);
  if(canMove()){
    state=tickClock(state,elapsed);
    for(let i=0;i<steps;i++) life.update(periodAt(state.minute),state.stage,step);
  }
  if(state.day!==lastEventDay){lastEventDay=state.day;hud();}const period=periodAt(state.minute),clock=todayEvent(state.day).day+' • Day '+state.day+' • '+schoolTime(state.minute);if(clock!==lastClock){$('clock').textContent=clock;lastClock=clock;}if(period!==lastPeriod){$('period').textContent=PERIODS[period].name;$('activity').textContent=PERIODS[period].activity;if(lastPeriod!==-1){bellUntil=ts+3500;ring();}$('bell').textContent='Bell • '+PERIODS[period].name;lastPeriod=period;}$('bell').hidden=ts>=bellUntil||dialog;movePlayer();
illustratedHall=Boolean(hallArt)&&showsIllustratedHall(state);
roomView.update(state,dt,{snap:firstFrame,reduceMotion:lowMotion.matches});
firstFrame=false;if(!document.hidden&&(!panelMode||ts-lastDraw>=200)){try{draw();lastDraw=ts;if(renderFault){renderFault='';$('runtime-status').textContent='';}}catch(error){const msg=String(error?.message||error);if(msg!==renderFault){renderFault=msg;console.error('Beyond the Bell render error',error);$('runtime-status').textContent='Rendering issue: '+msg+' — reload the page if it persists.';}}}if(ts-saveAt>5000){save();saveAt=ts;}}
stamp($('badge').getContext('2d'),'crest',0,0,3);
const expanded=$('expand');
expanded.onclick=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{document.body.classList.toggle('wide');}
  expanded.textContent=document.fullscreenElement||document.body.classList.contains('wide')?'Exit view':'Full screen';
  input.focus();
};
document.addEventListener('fullscreenchange',()=>{expanded.textContent=document.fullscreenElement?'Exit view':'Full screen';});
setupJournal();hud();
const studentsReady=loadStudents().catch(error=>console.warn('Using classic characters',error));
try{hallArt=await loadHall(rooms);}
catch(error){console.warn('Using standard hallway artwork',error);}

await studentsReady;
if(benchmark){
  $('shell').inert=true;
  import('./benchmark.js').then(({compareFrames})=>compareFrames((time,direction)=>{
    held.clear();held.add(direction);loop(time);
  },light=>{
    setDetail(light);
    state=initEvents(initClubs(initWorld(initMascot(initActivities(initProfile(initialDay(initialState())))))));
    life=createSchoolLife(people,collides,WORLD.w,WORLD.h);
    walker.clear();last=null;firstFrame=true;walk=0;facing='down';
  },$('perf')));
}else{
  if(!state.profile.created)openPanel('create');else input.focus();
  requestAnimationFrame(loop);
}
