import {createServer} from 'node:http';
import {WebSocketServer} from 'ws';
import {readFileSync} from 'node:fs';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),rand=Math.random;
const maps=[
 ['Mistfall','Balanced',[[85,875,426],[119,281,231],[679,841,231],[314,646,296]]],
 ['Magma Core','Flat floor',[[48,912,426]]],
 ['Frostpeak','Ice steps',[[64,896,426],[102,284,312],[375,585,238],[679,859,174]]],
 ['Neon Heights','Center control',[[65,895,426],[88,244,193],[716,872,193],[262,698,298]]],
 ['Sky Ruins','Open center',[[85,875,426],[192,375,220],[585,768,220]]]
];
const sets=[{"title": "World War II", "qs": [{"q": "Which invasion led Britain and France to declare war on Germany in 1939?", "a": ["Invasion of Poland", "Invasion of the Soviet Union", "Invasion of Norway", "Invasion of Greece"], "correct": 0}, {"q": "Which three countries were the principal Axis powers?", "a": ["Britain, France, and Poland", "United States, Canada, and Australia", "Germany, Italy, and Japan", "Soviet Union, China, and Brazil"], "correct": 2}, {"q": "Which battle involved German air attacks against Britain in 1940?", "a": ["Battle of Midway", "Battle of Britain", "Battle of Kursk", "Battle of El Alamein"], "correct": 1}, {"q": "What was Operation Barbarossa?", "a": ["The Allied landing in Normandy", "Japan's attack on Pearl Harbor", "The British evacuation from Dunkirk", "Germany's invasion of the Soviet Union"], "correct": 3}, {"q": "Where did Allied forces land on D-Day in June 1944?", "a": ["Normandy", "Sicily", "Crete", "Norway"], "correct": 0}, {"q": "Which battle was a major turning point against Japan in 1942?", "a": ["Verdun", "Waterloo", "Midway", "Gallipoli"], "correct": 2}, {"q": "What was the Holocaust?", "a": ["The German occupation of France alone", "The Nazi-led persecution and murder of six million Jews", "The Allied bombing of military targets alone", "The Soviet invasion of Finland alone"], "correct": 1}, {"q": "What did appeasement seek to accomplish in the late 1930s?", "a": ["Establish a joint Allied invasion of Germany", "Immediately overthrow every European dictatorship", "Replace the League of Nations with NATO", "Avoid war by making concessions to aggressor states"], "correct": 3}, {"q": "How did Germany's invasion of the Soviet Union change the war?", "a": ["It opened a vast eastern front", "It caused Britain to join the Axis", "It ended fighting in Eastern Europe", "It made Germany and the Soviet Union permanent allies"], "correct": 0}, {"q": "Why was the Battle of Stalingrad significant?", "a": ["It resulted in the immediate surrender of Japan", "It prevented Allied landings in North Africa", "It ended with a major German defeat on the eastern front", "It ended German occupation of France"], "correct": 2}, {"q": "Why did the Allies seek to secure Atlantic shipping routes?", "a": ["Only civilian tourism depended on Atlantic shipping", "Ships carried troops and supplies needed for the war", "Germany had no ability to attack merchant ships", "Atlantic routes connected only neutral countries"], "correct": 1}, {"q": "What was a major purpose of Japan's expansion in Asia?", "a": ["To restore European colonial rule throughout Asia", "To create equal voting rights in every occupied territory", "To withdraw from all mainland conflicts", "To gain territory, resources, and regional power"], "correct": 3}, {"q": "How did war production affect civilians in many countries?", "a": ["Governments mobilized labor and rationed scarce goods", "Military needs eliminated all civilian work", "Rationing guaranteed unlimited supplies to every household", "Factories stopped producing military equipment"], "correct": 0}, {"q": "Why did the Normandy invasion matter strategically?", "a": ["It ended all fighting on the eastern front immediately", "It secured Japan's surrender before Germany's", "It opened a major Allied front in Western Europe", "It returned North Africa to Axis control"], "correct": 2}, {"q": "What institution was established in 1945 to promote international cooperation?", "a": ["European Union", "United Nations", "Warsaw Pact", "North Atlantic Treaty Organization"], "correct": 1}, {"q": "Which sequence places these World War II events in chronological order?", "a": ["Normandy landings, invasion of Poland, invasion of Soviet Union", "Invasion of Soviet Union, Normandy landings, invasion of Poland", "Invasion of Poland, Normandy landings, invasion of Soviet Union", "Invasion of Poland, invasion of Soviet Union, Normandy landings"], "correct": 3}, {"q": "Which comparison of the European and Pacific wars is accurate?", "a": ["Both involved military campaigns and extensive civilian suffering", "Only Europe experienced occupation", "Only the Pacific required industrial mobilization", "Neither theater involved naval warfare"], "correct": 0}, {"q": "Which evidence best challenges the claim that the war affected only soldiers?", "a": ["Countries signed military alliances", "Armies developed battlefield tactics", "Bombing, genocide, forced labor, and displacement harmed civilians", "Commanders planned offensives"], "correct": 2}, {"q": "Why is Germany's surrender in May 1945 not the end of World War II worldwide?", "a": ["Germany had not actually surrendered", "The war against Japan continued", "The war in Europe began in June 1945", "Britain continued fighting against France"], "correct": 1}, {"q": "Which conclusion about the war's consequences is well supported?", "a": ["It immediately ended every colonial empire", "It removed every source of international conflict", "It restored the prewar political map without change", "It weakened many European powers and strengthened U.S. and Soviet influence"], "correct": 3}]}, {"title": "Ecology & Food Webs", "qs": [{"q": "What makes up an ecosystem?", "a": ["An organism community and its physical environment", "Only one species", "Only nonliving factors", "One organism's inherited traits"], "correct": 0}, {"q": "What is a producer in ecology?", "a": ["An organism that eats only animals", "The largest consumer", "An organism that makes organic food from nonliving sources", "An organism that needs no energy"], "correct": 2}, {"q": "How does a consumer obtain organic nutrients?", "a": ["By making all food directly from sunlight", "By eating organisms or their products", "By using minerals as its only food", "By receiving no external matter"], "correct": 1}, {"q": "How do decomposers support ecosystems?", "a": ["They turn all used energy into sunlight", "They stop nutrient cycling", "They provide sunlight to producers", "They break down dead matter and help recycle nutrients"], "correct": 3}, {"q": "In the usual food-web convention, arrows point toward which organism?", "a": ["The largest organism", "The source of sunlight", "The organism eaten", "The receiver of energy through feeding"], "correct": 3}, {"q": "Which is an abiotic factor?", "a": ["A predator population", "Temperature", "A parasite-host relationship", "A plant's inherited color"], "correct": 1}, {"q": "What is an ecological niche?", "a": ["Only its sleeping location", "Its scientific name", "A species' role and environmental requirements", "The total ecosystem mass"], "correct": 2}, {"q": "Why is less energy available at higher trophic levels?", "a": ["Organisms use energy and disperse much of it as heat", "Consumers return all energy to sunlight", "Feeding destroys energy completely", "Producers contain no stored energy"], "correct": 0}, {"q": "How is a food web broader than a food chain?", "a": ["It has only one transfer path", "It includes interconnected feeding paths", "It excludes producers", "It records species ages"], "correct": 1}, {"q": "How do matter cycling and energy flow differ?", "a": ["Both cycle completely back into sunlight", "Only energy cycles; atoms cannot be reused", "Heat creates new nutrient atoms", "Matter cycles; energy flows and disperses as heat"], "correct": 3}, {"q": "What causes ecological competition?", "a": ["Demand for the same limited resource", "A relationship that benefits both species", "Interactions only between unrelated species", "Any interaction requiring physical fighting"], "correct": 0}, {"q": "What is mutualism?", "a": ["One benefits and the other is harmed", "Both are harmed", "Both interacting species benefit", "Neither is affected"], "correct": 2}, {"q": "Which description fits typical parasitism?", "a": ["Both partners benefit equally", "The host eats the parasite for food", "A parasite benefits while harming a host, often without immediately killing it", "The parasite must be larger than its host"], "correct": 2}, {"q": "Why can losing one species affect several others?", "a": ["Food webs link populations directly and indirectly", "Each species has an unrelated food source", "Different feeding levels never interact", "Competition cannot occur within a food web"], "correct": 0}, {"q": "What distinguishes a keystone species?", "a": ["It always has the most individuals", "It is always the only producer", "Its importance depends only on body size", "Its community influence is large relative to its abundance"], "correct": 3}, {"q": "Grass → grasshopper → frog → snake. Which organism is a secondary consumer?", "a": ["Grass", "Frog", "Grasshopper", "Snake"], "correct": 1}, {"q": "Fish eat insects that depend on algae. Insects decline, with other conditions unchanged. What is plausible?", "a": ["The fish have less available food", "Fish food necessarily increases", "The fish become producers", "The fish stop requiring energy"], "correct": 0}, {"q": "A bee receives nectar and helps a plant reproduce. Which interaction fits?", "a": ["Parasitism", "Mutualism", "Predation", "Competition"], "correct": 1}, {"q": "Deer and rabbits depend on limited plant food. Which interaction can follow?", "a": ["Mutualism", "Decomposition", "Parasitism", "Competition"], "correct": 3}, {"q": "A persistent chemical becomes more concentrated at successive trophic levels. What is this called?", "a": ["Photosynthesis", "Primary succession", "Biomagnification", "Nitrogen fixation"], "correct": 2}]}, {"title": "Linear Equations", "qs": [{"q": "What value solves x + 7 = 12?", "a": ["19", "5", "−5", "84"], "correct": 1}, {"q": "What value solves 4x = 28?", "a": ["24", "7", "112", "−7"], "correct": 1}, {"q": "What value solves x − 9 = −2?", "a": ["−11", "11", "−7", "7"], "correct": 3}, {"q": "What value solves x/3 = 5?", "a": ["15", "5/3", "8", "2"], "correct": 0}, {"q": "What value solves 2x + 3 = 11?", "a": ["7", "5.5", "4", "−4"], "correct": 2}, {"q": "What value solves 5x − 6 = 9?", "a": ["15", "0.6", "−3", "3"], "correct": 3}, {"q": "What is a solution of an equation?", "a": ["Any number occurring in the equation", "A value that makes the equation true when substituted", "Only the coefficient of the variable", "A value that makes both sides zero in every case"], "correct": 1}, {"q": "Why is the same number added to both sides of an equation?", "a": ["It makes the variable disappear in every case", "It changes the original solution", "It preserves equality", "Only the larger side needs adjustment"], "correct": 2}, {"q": "What value solves 3(x − 2) = 15?", "a": ["7", "3", "5", "11"], "correct": 0}, {"q": "What value solves 4x + 1 = 2x + 9?", "a": ["4", "5", "2", "−4"], "correct": 0}, {"q": "How many real solutions does 2x + 3 = 2x + 8 have?", "a": ["One", "Two", "None", "Infinitely many"], "correct": 2}, {"q": "How many real solutions does 3(x + 2) = 3x + 6 have?", "a": ["None", "Infinitely many", "One", "Exactly two"], "correct": 1}, {"q": "What value solves −2x = 10?", "a": ["5", "−20", "8", "−5"], "correct": 3}, {"q": "What value solves 0.5x + 2 = 7?", "a": ["2.5", "18", "10", "5"], "correct": 2}, {"q": "Why is substitution useful after solving an equation?", "a": ["It guarantees every equation has one solution", "It removes all constants from the equation", "It replaces the need for equality", "It checks whether the proposed value satisfies the original equation"], "correct": 3}, {"q": "A club collects a $12 fee plus $4 per visit. A member pays $36. How many visits were purchased?", "a": ["9", "6", "12", "8"], "correct": 1}, {"q": "A rectangle has width 5 cm and perimeter 26 cm. What is its length?", "a": ["8 cm", "13 cm", "16 cm", "21 cm"], "correct": 0}, {"q": "Three consecutive integers sum to 48. What is the middle integer?", "a": ["15", "17", "16", "24"], "correct": 2}, {"q": "A student solves 2x + 8 = 18 by dividing 18 by 2 first and reporting x = 9. What was omitted?", "a": ["Subtracting 8 before dividing the remaining value by 2", "Multiplying both sides by 8", "Changing the coefficient from 2 to 8", "Adding 18 to both sides"], "correct": 0}, {"q": "Two numbers have a sum of 30, and one is twice the other. What is the smaller number?", "a": ["15", "20", "12", "10"], "correct": 3}]}, {"title": "Plot & Story Structure", "qs": [{"q": "In a story, which part usually introduces the characters and situation before the main problem?", "a": ["climax", "resolution", "exposition", "falling action"], "correct": 2}, {"q": "A brief event disrupts the main character’s routine and starts the central problem. What is it?", "a": ["inciting incident", "denouement", "subplot", "exposition"], "correct": 0}, {"q": "Several obstacles make the protagonist’s goal harder to reach. Which plot phase is this?", "a": ["exposition", "resolution", "flashback", "rising action"], "correct": 3}, {"q": "At the story’s decisive turning point, the protagonist confronts the central problem. What is this moment?", "a": ["falling action", "climax", "exposition", "frame narrative"], "correct": 1}, {"q": "After the climax, the story shows consequences and moves toward an ending. Which phase is this?", "a": ["inciting incident", "falling action", "rising action", "exposition"], "correct": 1}, {"q": "Which term names the events that bring the central conflict to a close?", "a": ["exposition", "foreshadowing", "subplot", "resolution"], "correct": 3}, {"q": "A story begins with an event from years earlier, then returns to the present. Which device is used?", "a": ["flashback", "foreshadowing", "climax", "in medias res"], "correct": 0}, {"q": "Before the archive is entered, the narrator hints that an old key fits its lock. Which device hints at a later event?", "a": ["exposition", "resolution", "foreshadowing", "pacing"], "correct": 2}, {"q": "A novel opens in the middle of a storm and explains the earlier journey afterward. What opening technique is used?", "a": ["in medias res", "linear chronology", "denouement", "frame narrative"], "correct": 0}, {"q": "A story about a family’s move includes a smaller conflict about a sibling’s audition. What is the smaller storyline?", "a": ["climax", "exposition", "subplot", "resolution"], "correct": 2}, {"q": "A traveler tells a present-day listener a story that contains another character’s diary. What structure is this?", "a": ["linear plot", "frame narrative", "rising action", "cliffhanger"], "correct": 1}, {"q": "A novel follows separate episodes in a character’s life, each with a mostly self-contained problem. Which structure fits?", "a": ["single climax", "frame narrative", "flashback", "episodic structure"], "correct": 3}, {"q": "Events are presented in the order they happened, from first to last. What structure is used?", "a": ["nonlinear narrative", "frame narrative", "in medias res", "linear narrative"], "correct": 3}, {"q": "A story moves between past and present scenes rather than following time order. Which structure is this?", "a": ["linear narrative", "nonlinear narrative", "episodic structure", "resolution"], "correct": 1}, {"q": "The author slows down a brief moment with detailed description. Which craft choice is most directly affected?", "a": ["setting", "point of view", "pacing", "theme"], "correct": 2}, {"q": "The final scene briefly shows how the characters live after the main conflict ends. What is this closing section often called?", "a": ["denouement", "inciting incident", "exposition", "subplot"], "correct": 0}, {"q": "A chapter ends just as a character opens a mysterious letter, leaving the result unknown. What device is this?", "a": ["resolution", "cliffhanger", "flashback", "exposition"], "correct": 1}, {"q": "Two storylines follow different characters and intersect at the climax. What best describes their relationship?", "a": ["frame narrative", "episodic structure", "parallel plots", "linear chronology"], "correct": 2}, {"q": "A scene shows a character packing a suitcase before readers learn why the trip matters. What function can that early detail serve?", "a": ["setup", "resolution", "falling action", "denouement"], "correct": 0}, {"q": "After learning a friend has left, a cautious character decides to travel alone. What plot moment is the decision most likely to mark?", "a": ["exposition", "subplot", "frame narrative", "turning point"], "correct": 3}]}];
const now=Date.now;
function phase(r,name,ms){
  r.phase=name;r.end=now()+ms;r.last=0;
  for(const p of r.players){p.keys='';p.tap=''}
}
function round(r){
  r.round++;

  game(r);r.acc=0;
  for(const p of r.players)Object.assign(p,{score:0,idx:0,feedback:'',ready:false,redeemed:false});
  r.questions=Array.from({length:3},()=>{
    if(!r.deck.length){
      r.deck=sets[r.set].qs.slice();
      for(let i=r.deck.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[r.deck[i],r.deck[j]]=[r.deck[j],r.deck[i]]}
    }
    return r.deck.pop()
  });
  phase(r,'quiz',60000)
}
function finish(r){
  const [a,b]=r.players;
  r.winner=a.hp===b.hp?0:a.hp>b.hp?1:2;
  for(const p of r.players){
    p.streak=p.id===r.winner?p.streak+1:0;
    if(r.winner&&p.id!==r.winner)p.lives--;
    p.redeemed=p.streak===3;
    if(p.redeemed){p.streak=0;p.lives=Math.min(r.limit,p.lives+1)}
    p.ready=false
  }
  phase(r,r.players.some(p=>!p.lives)?'final':'result',120000)
}

function game(r,restore=false){
 let freeze=0,kickCam=0,sparks=[],flash=[],hits=[0,0],out=false,ledges=maps[r.stage][2],players=r.players;
 const score=0;
 const fresh=[0,1].map(i=>({id:i+1,x:i?670:290,y:426,ground:0,jumps:2,stride:0,slide:0,stun:0,queue:0,window:0,chain:0,move:'',buffer:'',w:58,h:112,face:i?-1:1,vx:0,vy:0,attack:0,attackKind:'',hitFlash:0,invuln:0,dash:0,cd:0,hp:100,shield:i||!score?0:10,score:i?0:score,boost:!i&&score===3,keys:'',tap:'',color:i?'#ff718e':'#55e6ff',dark:i?'#ac3459':'#2265af'}));
 if(!restore)players.forEach((p,i)=>Object.assign(p,fresh[i]));
 if(restore&&r.sim)({hits,freeze,out}=r.sim);
 const moves={
 jab:[.05,.20,80,5,32,65],cross:[.05,.21,91,6,48,90],
 rise:[.07,.43,106,13,245,720],burst:[.10,.5,119,17,590,345],
 kick:[.14,.49,104,12,365,270],air:[.05,.27,94,8,205,300],dive:[.09,.41,109,14,350,420]
};
function burst(x,y,color,n){sparks.push({x,y,color,n});return;}
function launch(p,k){
 const light=k==='f',air=p.ground<0;
 const type=air?(light?'air':'dive'):light?['jab','cross','rise'][p.chain]:p.chain===2?'burst':'kick';
 const m=moves[type];p.move=type;p.cd=m[1];p.done=false;p.buffer='';p.chain=0;
 if(!air)p.vx=p.face*(type==='burst'?244:232);
 if(type==='dive')p.vy=490;
}
function contact(p,o){
 const [delay,dur,reach,dmg,push,lift]=moves[p.move];
 const dx=(o.x-p.x)*p.face;
 if(p.done||o.invuln||dur-p.cd<delay||dur-p.cd>delay+.105||dx< -12||dx>reach||Math.abs(o.y-p.y)>(p.move==='dive'?98:76))return;
 p.done=true;hits[p.id-1]++;
 const stage=p.move==='jab'?1:p.move==='cross'?2:0,fin=['rise','burst'].includes(p.move);
 p.chain=stage;p.window=.55;
 const raw=dmg+(p.boost?8:0),absorbed=Math.min(o.shield,raw),damage=raw-absorbed;
 p.boost=false;o.shield-=absorbed;o.hp=Math.max(0,o.hp-damage);
 const force=stage?1:1+(100-o.hp)*.008;
 o.vx=p.face*push*force;o.vy=-lift*(stage?1:Math.sqrt(force));o.ground=-1;o.hitFlash=.12;o.stun=stage?.235:fin?.30:.18;
 o.cd=o.chain=o.slide=0;o.move='';o.buffer='';o.jumps=1;
 freeze=fin?.085:stage?.035:.055;kickCam=fin?8:3;
 const label=fin?(p.move==='rise'?'3× SKY LIFT':'3× BLITZ'):stage===2?'2× CROSS':p.move==='dive'?'DIVE':'';
 flash.push({x:clamp(o.x,105,855),y:Math.max(165,o.y-100),life:.52,value:label+' '+(damage?'−'+damage:'BLOCK')});
 burst(o.x,o.y-46,fin?'#ffce42':p.color,fin?28:12)
}
function fight(r,dt){
 if(freeze>0){freeze-=dt;return}

 const [a,b]=players;
 for(const p of players){
 const o=p===a?b:a;
 for(const k of ['cd','window','dash','slide','stun','invuln','hitFlash','queue'])p[k]=Math.max(0,p[k]-dt);
 if(!p.window)p.chain=0;
 if(!p.cd)p.move='';
 const input=p.keys+p.tap,dir=+input.includes('d')-input.includes('a');
 // Follow steering, then square up at rest. Keep each dash and strike committed.
 if(!p.cd&&!p.stun&&!p.slide){
  if(dir)p.face=dir;
  else if(Math.abs(o.x-p.x)>4)p.face=Math.sign(o.x-p.x);
 }
 for(const k of p.tap)if(k==='f'||k==='g'){p.buffer=k;p.queue=.22}
 if(!p.stun){
 if(p.tap.includes('s')&&p.ground>0){p.ground=-1;p.y+=5;p.vy=160;p.jumps=1}
 if(p.tap.includes('w')&&p.jumps&&(!p.cd||p.move==='rise'&&p.done)){
 p.vy=p.ground>=0?-731:-630;p.jumps--;p.ground=-1;p.cd=0;p.move='';burst(p.x,p.y,p.color,7)
 }
 if(p.tap.includes('q')&&!p.dash&&!p.cd){
 p.slide=.155;p.invuln=.14;p.dash=p.score>=2?.8:1.6;p.vx=(dir||p.face)*705;p.vy=Math.min(0,p.vy)
 }
 if(!p.slide&&!p.cd&&p.queue&&p.buffer)launch(p,p.buffer);
 if(!p.slide&&!(p.move&&p.cd>moves[p.move][1]-.066)){
 const target=dir*(p.move?172:320);
 p.vx+=clamp(target-p.vx,-dt*(p.ground>=0?2600:1750),dt*(p.ground>=0?2600:1750))
 }
 }
 p.tap='';const old=p.y;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=1900*dt;if(p.y<108){p.y=108;p.vy=Math.max(0,p.vy)}
 if(p.ground>=0)p.jumps=1;
 p.ground=-1;
 for(let i=ledges.length-1;i>=0;i--){
 const [l,h,y]=ledges[i];
 if(old<=y&&p.y>=y&&p.vy>=0&&p.x>=l&&p.x<=h){p.y=y;p.vy=0;p.ground=i;p.jumps=2;break}
 }
 if(p.x< -25||p.x>985||p.y>562){p.hp=0;out=true}
 p.stride+=Math.abs(p.vx)*dt*.046;
 }
 if(Math.abs(a.y-b.y)<65&&Math.abs(a.x-b.x)<46&&!a.slide&&!b.slide){
 const n=(46-Math.abs(a.x-b.x))*.5*(a.x<=b.x?1:-1);a.x-=n;b.x+=n
 }
 for(const p of players)if(p.move)contact(p,p===a?b:a)
}

 return {step(){fight(r,1/60)},effects(){const e={freeze,sparks,flash,hits,out,kickCam};sparks=[];flash=[];kickCam=0;return e}}
}
import pg from 'pg';
import {randomInt,randomUUID} from 'node:crypto';
const pool=new pg.Pool({connectionString:process.env.DUEL_DATABASE_URL,max:5,idleTimeoutMillis:15000,connectionTimeoutMillis:6500});
pool.on('error',()=>console.warn('Idle connection closed'));
const cache=new Map(),subscribers=new Map();
function cacheState(code,rev,body){
 if((cache.get(code)?.rev||0)<=rev)cache.set(code,{rev,body,at:Date.now()});
 if(cache.size>64)cache.delete(cache.keys().next().value)
}
async function read(code,force){
 const old=cache.get(code);
 if(!force&&old&&Date.now()-old.at<(subscribers.get(code)?.size===2?250:39))return old;
 const {rows:[row]}=await pool.query('select rev, case when rev=$2 then null else body end as body from duel_rooms where code=$1 and expires>$3',[code,old?.rev||0,Date.now()]);
 if(!row)return null;
 cacheState(code,row.rev,row.body||old.body);return cache.get(code)
}
function advance(r,t){
 if(r.phase==='quiz'&&(t>=r.end||r.players.every(p=>p.idx===3))){
  for(const p of r.players){p.shield=p.score?10:0;p.boost=p.score===3}
  phase(r,'count',3000)
 }
 if(r.phase==='count'&&t>=r.end){r.prev=r.end;phase(r,'fight',30000);r.end=r.prev+30000}
 if(r.phase!=='fight')return;
 const engine=game(r,true);
 let steps=Math.floor((Math.min(t,r.end)-r.prev)*.06);
 for(let i=0;i<steps;i++){
  r.prev+=1000/60;
  for(const p of r.players)if(r.prev-p.lastKey>1500)p.keys='';
  engine.step();
  if(r.players.some(p=>!p.hp))break
 }
 r.sim=engine.effects();
 if(r.sim.flash.length||r.sim.sparks.length)r.fx={...r.sim,at:r.prev};
 if(t>=r.end||r.players.some(p=>!p.hp))finish(r)
}
function visible(r,p,rev){
 const q=r.phase==='quiz'&&r.questions[p.idx],t=Date.now();
 const players=r.players.map(({token,feedback,lastKey,...x})=>r.phase==='quiz'?{id:x.id,lives:x.lives,idx:x.idx,seq:x.seq}:x);
 const fx=r.fx&&t-r.fx.at<220?r.fx:{sparks:[],flash:[],kickCam:0};
 return {rev,ts:t,code:r.code,id:p.id,round:r.round,phase:r.phase,stage:r.stage,title:sets[r.set].title,players,score:p.score,feedback:p.feedback,question:q&&{q:q.q,a:q.a},winner:r.winner,sec:Math.max(0,Math.ceil((r.end-t)/1000)),effects:{...fx,hits:r.sim?.hits||[0,0],out:r.sim?.out||false}}
}
const valid=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
async function sync(m){
 if(!m||!/^([0-9a-f-]{36})$/.test(m.token))return {error:'Please reload'};
 if(m.create){
  if(!valid(m.hero,12)||!valid(m.stage,maps.length)||!valid(m.set,sets.length)||![1,2,3,5].includes(m.lives))return {error:'Check options'};
  const t=now(),r={code:String(randomInt(100000,1000000)),stage:m.stage,set:m.set,limit:m.lives,players:[{hero:m.hero,id:1,token:m.token,lives:m.lives,ready:false,streak:0,seq:0}],deck:[],round:0,prev:t,expires:t+1800000};
  phase(r,'waiting',1800000);
  await pool.query('delete from duel_rooms where expires<$1',[t]);
  const body=JSON.stringify(r);
  const ins=await pool.query('insert into duel_rooms select $1,1,$2,$3 where (select count(*) from duel_rooms)<50 on conflict do nothing',[r.code,r.expires,body]);
  if(!ins.rowCount)return {error:'Room unavailable. Try again.'};
  cacheState(r.code,1,body);return visible(r,r.players[0],1)
 }
 if(!/^\d{6}$/.test(m.code))return {error:'Check code'};
 for(let n=0;n<8;n++){
  const row=await read(m.code,n>0||m.join);
  if(!row)return {error:'Room not found. Check the code.'};
  const r=JSON.parse(row.body),t=now();
  if(t>=r.expires)return {error:'Room expired'};
  let p=r.players.find(x=>x.token===m.token),dirty=false;
  if(!p){
   if(!m.join||!valid(m.hero,12)||r.players.length!==1)return {error:'Seat unavailable'};
   p={id:2,hero:m.hero,token:m.token,lives:r.limit,ready:false,streak:0,seq:0};
   r.players.push(p);phase(r,'ready',120000);dirty=true
  }
  const previous=r.phase,stamp=r.prev;
  advance(r,t);
  if(previous!==r.phase||r.prev-stamp>450)dirty=true;
  for(const a of (Array.isArray(m.actions)?m.actions.slice(0,24):[])){
   if(!Number.isSafeInteger(a.seq)||a.seq<=p.seq)continue;
   dirty=true;p.seq=a.seq;
   if(a.round!==r.round||a.phase!==r.phase)continue;
   if(['ready','result','final'].includes(r.phase)&&a.ready){
    p.ready=true;
    if(r.players.every(x=>x.ready)){
     if(r.phase==='final'){r.round=0;for(const x of r.players){x.lives=r.limit;x.streak=0}}
     r.sim=r.fx=null;round(r)
    }
   }else if(r.phase==='quiz'&&a.idx===p.idx&&p.idx<3&&valid(a.answer,4)){
    const q=r.questions[p.idx++],ok=a.answer===q.correct;if(ok)p.score++;
    p.feedback=ok?'Correct!':'Answer • '+q.a[q.correct]
   }else if(r.phase==='fight'&&typeof a.keys==='string'&&/^[adwsqfg]{0,7}$/.test(a.keys)){
    for(const k of a.keys)if(!p.keys.includes(k)&&!p.tap.includes(k))p.tap+=k;
    p.keys=a.keys;p.lastKey=t
   }
  }
  if(!dirty)return visible(r,p,row.rev);
  const body=JSON.stringify(r);
  const saved=await pool.query('update duel_rooms set rev=rev+1,body=$1 where code=$2 and rev=$3',[body,r.code,row.rev]);
  if(saved.rowCount){cacheState(r.code,row.rev+1,body);return visible(r,p,row.rev+1)}
 }
 throw Error('Retry')
}
const originOK=req=>{try{return new URL(req.headers.origin).host===req.headers.host}catch{return false}};
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'||!originOK(req))return res.writeHead(403).end();
 try{
 let data='';for await(const chunk of req){data+=chunk;if(data.length>8192)return res.writeHead(413).end()}
 const state=await sync(JSON.parse(data));res.setHeader('Content-Type','application/json');res.end(JSON.stringify(state))
 }catch{res.writeHead(503).end()}
});
const wss=new WebSocketServer({server,path:'/api/duel',maxPayload:8192,verifyClient:({req})=>originOK(req)});
wss.on('connection',ws=>{
 let auth,timer,working=false,requests=[],since=now(),n=0;
 async function pump(){
  if(working||ws.readyState!==1)return;
  clearTimeout(timer);working=true;
  try{
   const m=requests.shift()||auth;if(!m)return;
   const s=await sync(m);
   if(ws.readyState!==1)return;
   if(s.error){ws.send(JSON.stringify(s));ws.close();return}
   if(!auth){
    if(!subscribers.has(s.code))subscribers.set(s.code,new Set());
    subscribers.get(s.code).add(pump)
   }
   auth={token:m.token,code:s.code};
   if(m.actions?.length)for(const wake of subscribers.get(s.code))if(wake!==pump)queueMicrotask(wake);
   if(ws.bufferedAmount<32768)ws.send(JSON.stringify(s));
   timer=setTimeout(pump,requests.length?0:s.phase==='fight'?32:250)
  }catch{ws.close(1011)}finally{working=false}
 }
 ws.on('message',d=>{
  if(now()-since>1000){since=now();n=0}
  if(++n>70||requests.length>24)return ws.close(1008);
  try{requests.push(JSON.parse(d));pump()}catch{ws.close(1008)}
 });
 ws.on('close',()=>{
  clearTimeout(timer);if(!auth)return;
  const subs=subscribers.get(auth.code);subs?.delete(pump);
  if(!subs?.size)subscribers.delete(auth.code)
 });ws.on('error',()=>ws.terminate())
});
export default server;
