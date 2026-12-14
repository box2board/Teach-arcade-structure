import {bindAnswerChoices} from '../../review-lab/answer-picker.js';
import {isCorrectAnswer} from '../../review-lab/answers.js';
import {poseDefender,poseEnemy,poseFort} from './motion.js';
import * as THREE from '/assets/vendor/three-0.162.0/three.module.js';
import {createFeatures,randomFive,FEATURES} from './features.js';
import {fitBenchmarkCamera} from './camera.js';
import {setupLab} from './lab.js';
import {DEMO_QUESTIONS} from './questions.js';
import {VERSION,qualityFor} from '/teach-arcade-visuals/presets/quality.js';
import {uiCue} from '/teach-arcade-visuals/core/ui.js';
import {createCues} from '/teach-arcade-visuals/core/cues.js';
import {createParticlePool,createWeather} from '/teach-arcade-visuals/core/particles-three.js';
import {buildVillage,buildFort,dressDefender,dressCreature,batchCharacter} from './theme.js';
import {sculptDefender,sculptCreature,snowSurface} from './art.js';
import {softContactTexture,dressSupply,updateSupplyStyle} from './landscape.js';
import {dressFeatureObject,dressIceShield,updateIceShield} from './details.js';
import {bakeGroundShade} from './surfaces.js';
const $=id=>document.getElementById(id), canvas=$('field');
let activeQuestions=window.SNOW_QUESTION_SET||DEMO_QUESTIONS;
const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
let qualityName='standard';
try{const saved=localStorage.getItem('ta-visual-quality');qualityName=['performance','standard','showcase'].includes(saved)?saved:'standard';}catch{}
const cues=createCues({reducedMotion,onAudio:detail=>window.dispatchEvent(new CustomEvent('teach-arcade:audio',{detail}))});
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('cardtitle').textContent='3D graphics unavailable';$('copy').textContent='This browser could not start WebGL. Try enabling hardware acceleration or opening this link in Safari or Chrome.';$('go').hidden=true;$('visual-test').hidden=true;$('boss-test').hidden=true;throw e;}
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;renderer.setClearColor(0xc8e4ef);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0xc8e4ef,65,145);
const particlePool=createParticlePool(scene,cues.random);const weather=createWeather(scene,cues.random);
const camera=new THREE.PerspectiveCamera(43,1,.1,220);
scene.add(new THREE.HemisphereLight(0xc8ddff,0x655b80,1.05));const sun=new THREE.DirectionalLight(0xffdbac,3.3);sun.position.set(-28,28,22);scene.add(sun);
const snowGrain=snowSurface();
const materials=new Map(), sphere=new THREE.SphereGeometry(1,12,9), box=new THREE.BoxGeometry(1,1,1), cone=new THREE.ConeGeometry(1,1,8), cylinder=new THREE.CylinderGeometry(1,1,1,10);
function mat(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,emissive:[0xffd38a,0xffdc91].includes(color)?color:0x000000,emissiveIntensity:.35,roughness:.9,bumpMap:[0xf4f9ff,0xf3f9ff,0xf5faff,0xffffff,0xf6fbff,0xeef6ff].includes(color)?snowGrain:null,bumpScale:.045}));return materials.get(color);}
function mesh(g,color,x,y,z,sx=1,sy=sx,sz=sx,parent=scene){const o=new THREE.Mesh(g,mat(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
const shadowMat=new THREE.MeshBasicMaterial({color:0x3f437b,map:softContactTexture(),transparent:true,opacity:.48,depthWrite:false}),circle=new THREE.CircleGeometry(1,16);
function shadow(parent,r=1){const s=new THREE.Mesh(circle,shadowMat);s.rotation.x=-Math.PI/2;s.position.y=.035;s.scale.set(r,r*.7,1);parent.add(s);}
const village=buildVillage({scene,mesh,box,sphere,cone,cylinder,shadow,random:cues.random});
const groundBake=bakeGroundShade(scene,snowGrain);
// Batch fixed scenery into instanced meshes to reduce Chromebook draw calls.
scene.updateMatrixWorld(true);
const batches=new Map(), fixed=[];
scene.traverse(o=>{if(o.isMesh&&!o.parent?.userData.dynamicVisual){const key=o.geometry.uuid+o.material.uuid;if(!batches.has(key))batches.set(key,[]);batches.get(key).push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()});fixed.push(o);}});
for(const o of fixed)o.parent.remove(o);
for(const entries of batches.values()){const first=entries[0],batch=new THREE.InstancedMesh(first.geometry,first.material,entries.length);entries.forEach((e,i)=>batch.setMatrixAt(i,e.matrix));batch.computeBoundingSphere();scene.add(batch);}
const fortBlocks=buildFort({scene,mesh,box,sphere,cone,cylinder,shadow});
const squadGroup=new THREE.Group();scene.add(squadGroup);squadGroup.position.z=14;
function defender(){return sculptDefender({mesh,sphere,box,shadow});}
const crew=[];function syncSquad(){while(crew.length<S.squad){const g=defender();squadGroup.add(g);crew.push(g);}while(crew.length>S.squad)squadGroup.remove(crew.pop());crew.forEach((g,i)=>{const columns=Math.min(7,Math.ceil(Math.sqrt(S.squad*2.4))),row=Math.floor(i/columns),n=Math.min(columns,S.squad-row*columns);g.scale.setScalar(1.4);g.position.set(((i%columns)-(n-1)/2)*1.4,0,Math.min(row*1.7,4));});}
function creature(type){return sculptCreature(type,{mesh,sphere,box,cone,cylinder,shadow});}
const classOptions=window.frameElement?.classroom?.options||{};
const waveLimit=classOptions.waves||3;
const feedback=classOptions.feedback||'explain';
let retryQuestions=[];
function takeQuestion(){
 if(retryQuestions.length && questionIndex>=retryQuestions[0].after){
   questionIndex++;
   return retryQuestions.shift().question;
 }
 return questionList[questionIndex++%questionList.length];
}
const S={mode:'menu',wave:1,health:100,squad:6,score:0,time:0,x:0,target:0,cooldown:0,burst:0,damage:1,rate:1,difficulty:'normal',elapsed:0,spawn:0,crateTimer:0,bossSpawned:false};
let enemies=[],bullets=[],crates=[],particles=[],clock=0,low=false,toastUntil=0,uiSerial=0;let fortShown=100,fortPrevious=100,visualFrameMs=0;const keys=new Set();let dragging=false,questionList=[],questionIndex=0,earned=0,answered=false,reviewCount=0;
function featureMesh(geo,color,...args){return dressFeatureObject(mesh(geo,color,...args),color,geo===box);}
const fx=createFeatures({S,scene,mesh:featureMesh,sphere,box,mat,label,toast,addEnemy,finish,losePlayer,enemies:()=>enemies,crates:()=>crates,status:t=>{$('module-status').textContent=t;}});let recruitmentDeadline=0,recruitmentCorrect=0;let rebuildProgress=0;let lab;let runConfig={enabled:[],seed:12345,density:1,speed:1,health:1,startWave:1,startSquad:5,randomize:true};
function toast(t){$('toast').dataset.cue=String(++uiSerial);cues.emit('notice',{message:t});$('toast').textContent=t;$('toast').style.opacity=1;toastUntil=clock+2.5;}
function label(text,color='#174963'){const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(10,14,236,98,22);ctx.fill();ctx.fillStyle='white';ctx.font='bold 58px system-ui';ctx.textAlign='center';ctx.fillText(text,128,84);const tex=new THREE.CanvasTexture(c);const material=new THREE.SpriteMaterial({map:tex,depthTest:false});const spr=new THREE.Sprite(material);spr.scale.set(3.4,1.7,1);return spr;}
function addEnemy(x,z,type='normal'){const g=creature(type),scale=type==='boss'?3.8:type==='tank'?1.35:type==='runner'?.8:1;g.position.set(x,0,z);g.scale.setScalar(scale*1.4);scene.add(g);const hp=type==='boss'?500:type==='tank'?12:type==='runner'?3:4;enemies.push({g,type,x,z,hp,max:hp,r:scale*.7,speed:type==='boss'?1.7:type==='runner'?6:3.1+S.wave*.3,phase:fx.random()*6});fx.spawn(enemies.at(-1));dressIceShield(enemies.at(-1));}
function addCrate(){const g=new THREE.Group();g.position.set([-7,0,7][Math.floor(fx.random()*3)],0,-56);scene.add(g);shadow(g,1.6);mesh(box,0xeaa24c,0,1,0,2.5,2,2.2,g);mesh(box,0xffcd77,0,2.05,0,2.65,.25,2.35,g);mesh(box,0xffe5ae,0,1,1.13,.32,2,.06,g);mesh(box,0xffe5ae,0,1,1.13,2.5,.3,.07,g);dressSupply(g,{mesh,box,sphere});const hp=9+S.wave*3;const l=label(String(hp));l.position.y=3.4;g.add(l);const bonus=label('+3','#168c7c');bonus.position.y=5;bonus.scale.set(2.5,1.25,1);g.add(bonus);crates.push({g,hp,max:hp,label:l,bonus,x:g.position.x,z:-56});fx.crate(crates.at(-1));}
function disposeLabel(l){l.material.map.dispose();l.material.dispose();}
function dropCrate(c){scene.remove(c.g);disposeLabel(c.label);disposeLabel(c.bonus);}
function puff(x,y,z,color=0xffffff,count=10){particlePool.burst(x,y,z,color,low?Math.min(count,3):count);}
function shoot(){for(let i=0;i<S.squad;i++){if(!fx.canShoot(i))continue;const c=crew[i];const g=mesh(sphere,0xffffff,S.x+c.position.x,1.35,13.4+c.position.z,.40,.40,.65);bullets.push({g,x:g.position.x,z:g.position.z,life:2.5});fx.bullet(bullets.at(-1),i);c.userData.kick=1;}}
function hitEnemy(e,damage){if(!enemies.includes(e))return;const shieldBefore=e.shield;damage=fx.damage(e,damage);updateIceShield(e);if(shieldBefore>0&&e.shield===0)puff(e.x,1.4,e.z,0x9fe9ff,16);e.hp-=damage;e.visualHit=.18;cues.emit('enemy-hit');puff(e.x,1,e.z,0xffffff,3);if(e.hp<=0){S.score+=e.type==='boss'?100:e.type==='tank'?5:1;puff(e.x,1,e.z,0xe9fbff,e.type==='boss'?50:10);scene.remove(e.g);enemies.splice(enemies.indexOf(e),1);cues.emit('enemy-cleared');fx.death(e);if(e.type==='boss')finish(true);}}
function burst(){if(S.mode!=='play'||S.burst>0)return;S.burst=14;cues.impulse(qualityFor(qualityName).impulse);cues.emit('snow-burst');toast('POWDER POWER!');for(const e of [...enemies])if(e.z>-14)hitEnemy(e,35);puff(S.x,1,9,0xb7ebff,70);}
function hud(){ if(S.health<fortPrevious){cues.impulse(qualityFor(qualityName).impulse);cues.emit('fort-hit');$('hud').dataset.damage=String(++uiSerial);uiCue($('hud'),'damage',reducedMotion);particlePool.burst(S.x,1.8,21,0xc2e5fa,low?3:22);}if(S.health>fortPrevious){cues.emit('fort-repair');uiCue($('health'),'pop',reducedMotion);particlePool.burst(0,2,21,0xbaf2f4,low?3:18);}fortPrevious=S.health;
 document.body.dataset.mode=S.mode;$('lab-open').disabled=['recruit','rebuild','review'].includes(S.mode);
 $('phase').textContent=S.mode==='recruit'?'RECRUIT':S.mode==='rebuild'?'REBUILD':S.mode==='play'?'DEFEND':S.mode==='pause'?'PAUSED':S.mode==='review'?'REVIEW':'SNOW DAY';
 $('countdown').textContent=S.mode==='recruit'?Math.max(0,Math.ceil((recruitmentDeadline-performance.now())/1000))+'s':S.mode==='play'?Math.max(0,Math.ceil(34-S.time))+'s':'—';
 $('health-label').textContent=S.mode==='rebuild'?'REBUILD PROGRESS':'FORT HEALTH'; $('defend').disabled=!fx.on('defense')||S.mode!=='play'; $('health').textContent=Math.max(0,Math.ceil(S.health))+'%';$('healthbar').style.width=S.health+'%';$('healthbar').style.background=S.health<30?'#e7674b':'#36b5a1';$('squad').textContent=String(S.squad).padStart(2,'0');$('score').textContent=S.score;$('wave').textContent=S.wave+' / '+waveLimit;$('mix').textContent=fx.snapshot().features.map(id=>FEATURES.find(f=>f.id===id)?.title||id).join(' · ')||'Baseline';$('wavebar').style.width=Math.min(100,S.time/34*100)+'%';$('burst').disabled=S.mode!=='play'||S.burst>0;$('burst').innerHTML=S.burst>0?'RECHARGING · '+Math.ceil(S.burst)+'s':'SNOW BURST <b>SPACE</b>';const boss=enemies.find(e=>e.type==='boss');$('boss').hidden=!boss;if(boss)$('bossbar').style.width=Math.max(0,boss.hp/boss.max*100)+'%';}
function clearWorld(){cameraPan=0;particlePool.clear();cues.reset();fx.cleanup();keys.delete(' ');enemies.forEach(e=>scene.remove(e.g));bullets.forEach(b=>scene.remove(b.g));crates.forEach(dropCrate);particles.forEach(p=>scene.remove(p.g));enemies=[];bullets=[];crates=[];particles=[];}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function start(){if(runConfig.randomize!==false){const seed=Math.floor(Math.random()*4294967296);runConfig={...runConfig,randomize:true,seed,enabled:randomFive(seed)};}clearWorld();Object.assign(S,{mode:'play',wave:1,health:100,squad:6,score:0,time:0,x:0,target:0,cooldown:0,burst:0,damage:1,rate:1,elapsed:0,spawn:0,crateTimer:3,bossSpawned:false});fx.reset(runConfig);S.wave=runConfig.startWave==='boss'?3:Number(runConfig.startWave||1);S.squad=6;S.difficulty=$('difficulty')?.value||S.difficulty;questionList=shuffle(activeQuestions.questions).map(q=>{const choices=shuffle(q.choices.map((text,i)=>({text,correct:(Array.isArray(q.answer)?q.answer:[q.answer]).includes(i)})));return {...q,choices};});questionIndex=0;retryQuestions=[];syncSquad();beginRecruitment();}
function beginRecruitment(){S.mode='recruit';recruitmentCorrect=0;S.squad=6;recruitmentDeadline=performance.now()+60000;keys.clear();dragging=false;$('pause').disabled=true;syncSquad();recruitmentQuestion();hud();}
function recruitmentTick(){if(S.mode!=='recruit')return;const remaining=Math.max(0,Math.ceil((recruitmentDeadline-performance.now())/1000));$('tag').textContent='BUILD YOUR SQUAD · '+remaining+' SECONDS';$('countdown').textContent=remaining+'s';$('countdown').dataset.urgent=String(remaining<=10);if(remaining===0)finishRecruitment();}
function reviewAnswers(group,q,done){
 $('content').append(group);
 const answer=q.choices.flatMap((ch,i)=>ch.correct?[i]:[]);
 const bankQuestion={choices:q.choices.map(ch=>ch.text),answer:answer.length===1?answer[0]:answer};
 q.choices.forEach((ch,i)=>{const b=document.createElement('button');b.textContent=(i+1)+'. '+ch.text;group.append(b);});
 bindAnswerChoices(group,bankQuestion,selection=>{
  const right=isCorrectAnswer(bankQuestion,selection);
  [...group.children].forEach((b,i)=>{b.disabled=true;if(q.choices[i].correct && (right || feedback==='explain'))b.classList.add('correct');else if((Array.isArray(selection)?selection:[selection]).includes(i))b.classList.add('wrong');});if(!right && feedback==='retry')retryQuestions.push({question:q,after:questionIndex+1});
  done(right);
 });
}
function recruitmentQuestion(){if(S.mode!=='recruit')return;if(performance.now()>=recruitmentDeadline){finishRecruitment();return;}
const original=takeQuestion(),q={...original,choices:shuffle(original.choices)};panel('BUILD YOUR SQUAD · 60 SECONDS','Recruit your defenders',q.prompt);const tally=document.createElement('p');tally.className='recruit-tally';tally.textContent='6 starting defenders + '+recruitmentCorrect+' correct = '+S.squad+' players';$('content').append(tally);const group=document.createElement('div');group.className='answers';let locked=false;
reviewAnswers(group,q,right=>{if(locked||S.mode!=='recruit')return;if(performance.now()>=recruitmentDeadline){finishRecruitment();return;}locked=true;cues.emit(right?'answer-correct':'answer-incorrect');if(right){recruitmentCorrect++;S.squad=6+recruitmentCorrect;syncSquad();}tally.textContent='6 starting defenders + '+recruitmentCorrect+' correct = '+S.squad+' players';$('help').textContent=(right?'+1 defender! ':'No defender added. ')+((right||feedback==='explain')?(q.explanation||''):'');hud();$('go').hidden=false;$('go').textContent='NEXT QUESTION →';$('go').onclick=recruitmentQuestion;$('go').focus();});$('go').hidden=true;$('help').textContent='You have 60 seconds. Each correct answer adds one defender to your starting six. Wrong answers do not remove players.';group.firstChild.focus();recruitmentTick();}
function finishRecruitment(){if(S.mode!=='recruit')return;S.squad=6+recruitmentCorrect;syncSquad();S.mode='play';$('overlay').hidden=true;$('pause').disabled=false;$('pause').textContent='Pause';canvas.focus();if(runConfig.startWave==='boss'){S.time=30;S.bossSpawned=true;addEnemy(0,-36,'boss');}toast('SQUAD READY · '+S.squad+' DEFENDERS');hud();}
function losePlayer(){if(S.mode!=='play'||S.squad<=0)return;cues.emit('squad-loss');uiCue($('squad'),'pop',reducedMotion);cues.impulse(qualityFor(qualityName).impulse*.5);particlePool.burst(S.x,1,14,0xf8bb78,12);S.squad--;syncSquad();toast('SNOWBALL HIT · −1 DEFENDER');hud();if(S.squad===0)beginRebuild();}
function panel(tag,title,copy){$('lab-open').disabled=['recruit','rebuild','review'].includes(S.mode);$('overlay').hidden=false;$('tag').textContent=tag;$('cardtitle').textContent=title;$('copy').textContent=copy;$('content').innerHTML='';$('help').textContent='';$('go').hidden=false;}
function finish(win){if(!win){beginRebuild();return;}S.mode='end';lab?.record();panel(win?'SNOW DAY SAVED':'THE FORT NEEDS YOU',win?'You held the line!':'Snowed under.',`${S.score} snow piles cleared · ${S.squad} defenders · Wave ${S.wave}. ${win?'The Frost King is a snow pile.':'Aim at crowds early and use Snow Burst before they reach the fort.'}`);$('go').textContent='PLAY AGAIN →';$('go').onclick=()=>{runConfig=lab?.config()||runConfig;start();};$('pause').disabled=true;hud();$('go').focus();}
function review(){fx.complete();S.mode='review';earned=0;reviewCount=0;clearWorld();nextQuestion();}
function beginRebuild(){if(S.mode!=='play')return;S.mode='rebuild';S.health=0;rebuildProgress=0;keys.clear();dragging=false;$('pause').disabled=true;hud();rebuildQuestion();}
function rebuildQuestion(){
 const original=takeQuestion();const q={...original,choices:shuffle(original.choices)};
 panel('FORT REBUILD · '+rebuildProgress+'% COMPLETE','Rebuild your snow fort',q.prompt);
 const meter=document.createElement('progress');meter.max=100;meter.value=rebuildProgress;meter.className='rebuild-meter';meter.setAttribute('aria-label','Fort rebuilding completed');$('content').append(meter);
 const group=document.createElement('div');group.className='answers';let locked=false;
 reviewAnswers(group,q,right=>{if(locked)return;locked=true;cues.emit(right?'answer-correct':'answer-incorrect');if(right){rebuildProgress+=10;S.health=rebuildProgress;}meter.value=rebuildProgress;hud();$('tag').textContent='FORT REBUILD · '+rebuildProgress+'% COMPLETE';$('help').textContent=(right?'+10% built. ':'No building progress this time. ')+((right||feedback==='explain')?(q.explanation||''):'');$('go').hidden=false;$('go').textContent=rebuildProgress>=100?'FORT REBUILT · RESUME WAVE →':'CONTINUE REBUILD →';$('go').onclick=rebuildProgress>=100?resumeRebuilt:rebuildQuestion;$('go').focus();});$('go').hidden=true;$('help').textContent='Each correct answer rebuilds 10%. Action is paused. Restore 100% to resume this wave.';group.firstChild.focus();
}
function resumeRebuilt(){if(S.squad===0){S.squad=6;syncSquad();}S.health=100;S.cooldown=0;S.burst=0;for(const e of enemies){e.z=Math.min(e.z,-18);e.g.position.z=e.z;}for(const b of bullets)scene.remove(b.g);bullets=[];fx.wave();S.mode='play';$('overlay').hidden=true;$('pause').disabled=false;$('pause').textContent='Pause';canvas.focus();toast('FORT REBUILT · BACK TO THE SNOW');hud();}
function nextQuestion(){const q=takeQuestion();answered=false;panel('WAVE COMPLETE · REVIEW '+(reviewCount+1)+' / 2','Warm up your brain.',q.prompt);$('go').hidden=true;$('help').textContent='First-try correct answers earn 1 upgrade star. Review the explanation before continuing.';const group=document.createElement('div');group.className='answers';reviewAnswers(group,q,right=>{if(answered)return;answered=true;if(right)earned++;cues.emit(right?'answer-correct':'answer-incorrect');$('help').textContent=(right?'Correct! +1 star. ':'Review: ')+((right||feedback==='explain')?(q.explanation||''):'');$('go').hidden=false;$('go').textContent=reviewCount===0?'NEXT QUESTION →':'CHOOSE UPGRADE →';$('go').onclick=()=>{reviewCount++;if(reviewCount<2)nextQuestion();else upgrades();};$('go').focus();});group.firstChild.focus();}
function upgrades(){panel('SUPPLY STOP · '+earned+' STARS','Pack for the next wave.',earned?'Choose one earned upgrade. More correct answers make it stronger.':'No upgrade stars this round. Your fort still gets a 10% repair before the next wave.');const list=document.createElement('div');list.className='answers';if(earned){const options=[['REINFORCEMENTS',`Add ${earned*2} defenders`,()=>{S.squad=S.squad+earned*2;syncSquad();}],['QUICK MITTENS',`Throw ${earned*15}% faster`,()=>{S.rate+=earned*.15;}],['PACKED SNOW',`Add ${earned} snowball damage`,()=>{S.damage+=earned;}]];for(const [name,desc,apply]of options){const b=document.createElement('button');b.textContent=name+' · '+desc;b.onclick=()=>{apply();nextWave();};list.append(b);}$('go').hidden=true;}else{$('go').textContent='NEXT WAVE →';$('go').onclick=nextWave;}$('content').append(list);if(list.firstChild)list.firstChild.focus();}
function nextWave(){S.wave++;fx.wave();S.time=0;S.spawn=0;S.crateTimer=4;S.burst=0;S.health=Math.min(100,S.health+10);S.mode='play';$('overlay').hidden=true;canvas.focus();cues.emit('wave-intro',{wave:S.wave});toast(S.wave===waveLimit?'FINAL WAVE · THE FROST KING':'WAVE '+S.wave+' · BLIZZARD BRIGADE');}
function togglePause(){if(S.mode==='play'){S.mode='pause';keys.clear();dragging=false;panel('TAKE A BREATHER','Snow day paused.','The battlefield will wait for you.');$('go').textContent='BACK TO THE SNOW →';$('go').onclick=togglePause;$('pause').textContent='Resume';$('go').focus();}else if(S.mode==='pause'){S.mode='play';$('overlay').hidden=true;$('pause').textContent='Pause';canvas.focus();}}
function update(dt){S.time+=dt;S.elapsed+=dt;S.burst=Math.max(0,S.burst-dt);if(keys.has('ArrowLeft')||keys.has('a'))S.target-=dt*13;if(keys.has('ArrowRight')||keys.has('d'))S.target+=dt*13;S.target=THREE.MathUtils.clamp(S.target,-8.3,8.3);S.x=THREE.MathUtils.damp(S.x,S.target,fx.movement(),dt);squadGroup.position.x=S.x;
S.cooldown=Math.max(0,S.cooldown-dt);if(S.cooldown<=0){shoot();S.cooldown=.55/(S.rate*fx.rate());}
const factor=S.difficulty==='easy'?.75:S.difficulty==='hard'?1.25:1;
S.spawn-=dt;if(S.spawn<=0&&S.time<30&&enemies.length<180){const count=fx.group();const center=Math.sin(S.time*.43)*4;for(let i=0;i<count;i++){const x=THREE.MathUtils.clamp(center+(i%6-2.5)*1.25,-9,9);addEnemy(fx.spawnX(i,x),-58-Math.floor(i/6)*2, S.wave===2?(i%5===0?'tank':i%3===0?'runner':'normal'):(S.wave>1&&i%7===0?'tank':i%5===0?'runner':'normal'));}S.spawn=(S.wave===1?2.2:S.wave===2?1.4:1.75)/factor;}
S.crateTimer-=dt;if(S.crateTimer<=0&&S.time<27){addCrate();S.crateTimer=8;}
if(waveLimit>1&&S.wave===waveLimit&&S.time>25&&!S.bossSpawned){S.bossSpawned=true;addEnemy(0,-46,'boss');toast('THE FROST KING HAS ARRIVED');}
for(const e of [...enemies]){e.z+=dt*e.speed*factor*(S.wave===2?1.12:1)*fx.settings().speed;e.x+=Math.sin(S.elapsed*1.2+e.phase)*dt*(e.type==='runner'?.9:.12);e.g.position.set(e.x,Math.abs(Math.sin(clock*5+e.phase))*.12,e.z);e.g.rotation.z=Math.sin(clock*3+e.phase)*.045;if(e.z>17){fx.leak();S.health-=e.type==='boss'?100:e.type==='tank'?9:4;if(e.type==='boss'){e.z=-25;e.g.position.z=e.z;}else{scene.remove(e.g);enemies.splice(enemies.indexOf(e),1);}puff(e.x,.5,18,0x99d4ec,15);if(S.health<=0){finish(false);return;}}}
for(const c of [...crates]){updateSupplyStyle(c);c.z+=dt*5;c.g.position.z=c.z;c.g.rotation.y=Math.sin(clock)*.04;if(c.z>19){dropCrate(c);crates.splice(crates.indexOf(c),1);}}
for(const b of [...bullets]){b.z-=dt*48;b.life-=dt;b.g.position.z=b.z;let hit=false;for(const c of [...crates])if(Math.abs(b.x-c.x)<1.4&&Math.abs(b.z-c.z)<1.6){c.hp-=b.damage;hit=true;if(c.hp<=0){S.squad=S.squad+(c.reward||3);syncSquad();fx.reward();toast('+'+(c.reward||3)+' DEFENDERS · SQUAD UP!');puff(c.x,1,c.z,0xffcb74,22);dropCrate(c);crates.splice(crates.indexOf(c),1);}else{disposeLabel(c.label);c.g.remove(c.label);c.label=label(String(Math.ceil(c.hp)));c.label.position.y=3.4;c.g.add(c.label);}break;}
if(!hit)for(const e of [...enemies])if(Math.abs(b.x-e.x)<e.r+.15&&Math.abs(b.z-e.z)<e.r+.5){if(b.hitIds.has(e.featureId))continue;b.hitIds.add(e.featureId);if(b.freeze)e.slowUntil=S.elapsed+2;hitEnemy(e,b.damage);hit=!b.pierce;break;}
if(hit||b.life<=0||b.z< -80){scene.remove(b.g);bullets.splice(bullets.indexOf(b),1);}if(S.mode!=='play')return;}
if(S.time>34&&enemies.length===0){if(S.wave<waveLimit)review();else finish(true);return;}
$('module-status').textContent='';fx.update(dt);if(S.mode!=='play')return;crew.forEach((g,i)=>{const frozen=!fx.canShoot(i);g.scale.setScalar(frozen?1:1.4);g.userData.kick=Math.max(0,(g.userData.kick||0)-dt*5);poseDefender(g,{time:clock,index:i,kick:g.userData.kick,steering:S.target-S.x,frozen,reduced:reducedMotion});});hud();}
let cameraPan=0;const cameraBase=new THREE.Vector3(),edgePoint=new THREE.Vector3();
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);fitBenchmarkCamera(camera,w,h);cameraBase.copy(camera.position);}window.addEventListener('resize',resize);resize();
function visualTestScene(boss=false){runConfig={enabled:['projectiles','shields'],randomize:false,seed:3187,density:1,speed:1,health:1,startWave:1};start();finishRecruitment();S.squad=9;syncSquad();for(const e of enemies)scene.remove(e.g);enemies=[];for(let i=0;i<15;i++)addEnemy((i%5-2)*3,-5-Math.floor(i/5)*10,i%5===0?'tank':i%4===0?'runner':'normal');if(boss){for(const e of enemies)scene.remove(e.g);enemies=[];addEnemy(0,-15,'boss');}S.spawn=8;S.crateTimer=1;hud();toast(boss?'VISUAL TEST · FROST KING':'VISUAL TEST · NINE DEFENDERS');}
$('visual-test').onclick=()=>visualTestScene();$('boss-test').onclick=()=>visualTestScene(true);
$('go').onclick=start;$('pause').onclick=togglePause;$('burst').onclick=burst;function applyQuality(){const q=qualityFor(qualityName);low=qualityName==='performance'||reducedMotion;renderer.setPixelRatio(Math.min(devicePixelRatio||1,q.pixelRatio));particlePool.setLimit(q.particles);weather.configure(reducedMotion?0:q.weather,reducedMotion?0:q.layers);$('quality').value=qualityName;try{localStorage.setItem('ta-visual-quality',qualityName);}catch{}resize();}
$('quality').onchange=()=>{qualityName=$('quality').value;applyQuality();};applyQuality();
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('app').requestFullscreen();}catch{toast('Use your browser’s full-screen view');}};
window.addEventListener('keydown',e=>{if(!$('lab').hidden)return;if(['ArrowLeft','ArrowRight',' ','ArrowUp','ArrowDown'].includes(e.key)&&S.mode==='play')e.preventDefault();if(e.repeat&&[' ','b','B','Escape','p'].includes(e.key))return;keys.add(e.key.length===1?e.key.toLowerCase():e.key);if((e.key===' '||e.key.toLowerCase()==='b')&&S.mode==='play')burst();if(e.key.toLowerCase()==='f')fx.defend();if(e.key==='Escape'||e.key==='p')togglePause();if((S.mode==='review'||S.mode==='rebuild'||S.mode==='recruit')&&/^[1-4]$/.test(e.key))document.querySelectorAll('.answers button')[+e.key-1]?.click();});window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));window.addEventListener('blur',()=>{keys.clear();dragging=false;if(S.mode==='play')togglePause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.mode==='play')togglePause();});

const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),point=new THREE.Vector3();function steer(e){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,0),camera);ray.ray.intersectPlane(plane,point);S.target=THREE.MathUtils.clamp(point.x,-8.3,8.3);}
canvas.addEventListener('pointerdown',e=>{if(S.mode!=='play')return;dragging=true;canvas.setPointerCapture(e.pointerId);steer(e);});canvas.addEventListener('pointermove',e=>{if(dragging)steer(e);});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>dragging=false);
$('defend').onclick=()=>fx.defend();lab=window.SNOW_RELEASE?null:setupLab({pause:()=>{if(S.mode==='play')togglePause();},start:cfg=>{runConfig=cfg;start();},results:()=>({...fx.snapshot(),difficulty:S.difficulty,wave:S.wave,score:S.score})});
syncSquad();for(let i=0;i<24;i++)addEnemy((i%6-2.5)*1.5,-22-Math.floor(i/6)*4,i%9===0?'tank':'normal');hud();
let last=performance.now();function frame(now){
 if(window.frameElement?.classroom && !window.frameElement.classroom.started()){
   last=now;requestAnimationFrame(frame);return;
 }
 const dt=Math.min((now-last)/1000,.04);last=now;clock+=dt;
 const frameStart=performance.now();if(S.mode==='recruit')recruitmentTick();if(S.mode==='play')update(dt);
 const active=S.mode==='play'||S.mode==='menu';
 if(active){particlePool.update(dt);if(!low){for(const b of bullets.slice(0,32)){b.visualTrail=(b.visualTrail||0)+dt;if(b.visualTrail>.075){b.visualTrail=0;particlePool.burst(b.x,1.3,b.z,0xd6f5ff,1);}}}weather.update(dt,clock,fx.on('weather')?1.8:1);village.update(clock,reducedMotion);
 for(const e of enemies)poseEnemy(e,clock,dt,reducedMotion);
 }
 fortShown=reducedMotion?S.health:THREE.MathUtils.damp(fortShown,S.health,9,dt);
 fortBlocks.forEach((g,i)=>{const amount=THREE.MathUtils.clamp((fortShown-i*10)/10,0,1);poseFort(g,amount,reducedMotion);});
 const impulse=cues.tick(dt);cameraPan=THREE.MathUtils.damp(cameraPan,camera.userData.portraitFollow?S.x:0,8,S.mode==='play'?dt:0);camera.position.copy(cameraBase);camera.position.x+=cameraPan;camera.updateMatrixWorld();
 let edgeLeft=0,edgeRight=0;if(S.mode==='play')for(const e of enemies){if(e.z< -30)continue;edgePoint.set(e.x,1,e.z).project(camera);if(edgePoint.x< -1)edgeLeft++;if(edgePoint.x>1)edgeRight++;}
 $('edge-left').hidden=!edgeLeft;$('edge-left').textContent='◀ '+edgeLeft; $('edge-right').hidden=!edgeRight;$('edge-right').textContent=edgeRight+' ▶';
 if(S.mode==='play'){camera.position.x+=impulse.x;camera.position.y+=impulse.y;}
 if(clock>toastUntil)$('toast').style.opacity=0;renderer.render(scene,camera);visualFrameMs=performance.now()-frameStart;requestAnimationFrame(frame);}requestAnimationFrame(frame);
// Read-only diagnostics for playtest verification.
window.snowDiagnostics=()=>({state:{...S},recruitmentCorrect,recruitmentSeconds:Math.max(0,Math.ceil((recruitmentDeadline-performance.now())/1000)),enemies:enemies.length,crates:crates.length,bullets:bullets.length,modules:fx.snapshot(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,visuals:{version:VERSION,quality:qualityName,reducedMotion,activeParticles:particlePool.active(),frameWorkMs:visualFrameMs,geometryCount:renderer.info.memory?.geometries,textureCount:renderer.info.memory?.textures}});

// Classroom play uses one common challenge and reports only local progress.
export function classroomRun(seed){
  runConfig={...runConfig,randomize:false,seed,enabled:randomFive(seed)};
  $('difficulty').value='normal';
  $('difficulty').disabled=true;
  const stages={recruit:'Recruiting',rebuild:'Rebuilding',review:'Review',pause:'Paused',end:'Completed'};
  return ()=>{
    if(S.mode==='menu')return null;
    return {score:S.score,stage:stages[S.mode] || 'Wave '+S.wave};
  };
}

