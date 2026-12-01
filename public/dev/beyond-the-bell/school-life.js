// School clock, data-driven schedules and collision-aware NPC navigation.
export const PERIODS=[
{start:480,name:'Arrival',activity:'Explore before first period.'},
{start:510,name:'Morning classes',activity:'Students and teachers head to class.'},
{start:690,name:'Lunch',activity:'Meet students in the cafeteria and courtyard.'},
{start:750,name:'Afternoon classes',activity:'Classes resume across campus.'},
{start:900,name:'After school',activity:'Explore, meet friends and finish quests.'}
];
export const DAY_START=480,DAY_END=990;
export function schoolTime(minutes){const m=Math.floor(minutes),h=Math.floor(m/60);return (h%12||12)+':'+String(m%60).padStart(2,'0')+' '+(h>=12?'PM':'AM');}
export function periodAt(minutes){return PERIODS.reduce((a,p,i)=>minutes>=p.start?i:a,0);}
export function tickClock(state,dt){const total=state.minute+Math.max(0,dt)*.5;if(total>=DAY_END)return {...state,minute:DAY_START+(total-DAY_END)%(DAY_END-DAY_START),day:state.day+Math.floor((total-DAY_START)/(DAY_END-DAY_START))};return {...state,minute:total};}
// Named destinations use free walkable floor space, never furniture.
const P={hall:{x:800,y:525},west:{x:320,y:545},east:{x:1220,y:520},classroom:{x:260,y:350},library:{x:960,y:320},office:{x:1320,y:300},gym:{x:350,y:770},cafeteria:{x:900,y:780},yard:{x:1360,y:790},yard2:{x:1250,y:820}};
export const extraPeople=[
{id:'nora',name:'Nora',x:700,y:530,shirt:'#a86b86',skin:'#b98260',hair:'#51322b',lines:['I like to study in the library before lunch.']},
{id:'eli',name:'Eli',x:1040,y:540,shirt:'#557c9c',skin:'#e5b791',hair:'#68523c',lines:['The gym is my favorite place after school.']},
{id:'chen',name:'Ms. Chen',x:250,y:355,shirt:'#746b9b',skin:'#e0b18b',hair:'#293138',lines:['Welcome to Westwood. There is always something new to learn.']},
{id:'riley',name:'Riley',x:1220,y:550,shirt:'#c58b55',skin:'#a36c50',hair:'#322929',lines:['I keep forgetting where I leave my stuff.']}
];
const routines={maya:['west','classroom','cafeteria','library','yard'],lee:['library','library','cafeteria','library','library'],sam:['hall','classroom','cafeteria','classroom','gym'],avery:['east','library','yard2','classroom','yard'],nora:['hall','library','cafeteria','library','yard2'],eli:['east','classroom','cafeteria','classroom','gym'],chen:['west','classroom','library','classroom','office'],riley:['east','classroom','yard','library','gym']};
export function destination(id,period,stage){if(id==='principal')return P.office;if(id==='jordan')return P.gym;const place=routines[id]?.[period],p=P[place];if(!p)return null;const group=Object.keys(routines).filter(k=>routines[k][period]===place),i=group.indexOf(id);const offsets=[[0,0],[-32,0],[32,0],[0,32],[-32,32],[32,32],[0,-32],[-32,-32]];const [dx,dy]=offsets[i]||[0,0];return {x:p.x+dx,y:p.y+dy};}
export function makeNavigator(collides,w,h,step=10){
const cols=Math.ceil(w/step),rows=Math.ceil(h/step),size=cols*rows,free=new Uint8Array(size);
const px=i=>(i%cols)*step,py=i=>Math.floor(i/cols)*step;
for(let i=0;i<size;i++)free[i]=!collides(px(i),py(i));
function snap(p){let best=-1,d=Infinity;const a=Math.round(p.x/step),b=Math.round(p.y/step);for(let y=Math.max(0,b-5);y<=Math.min(rows-1,b+5);y++)for(let x=Math.max(0,a-5);x<=Math.min(cols-1,a+5);x++){const i=y*cols+x,q=Math.hypot(px(i)-p.x,py(i)-p.y);if(free[i]&&q<d&& !collides((px(i)+p.x)/2,(py(i)+p.y)/2)){best=i;d=q;}}return best;}
function route(a,b){const start=snap(a),goal=snap(b);if(start<0||goal<0)return [];const prev=new Int32Array(size);prev.fill(-1);const queue=new Int32Array(size);let head=0,tail=1;queue[0]=start;prev[start]=start;
while(head<tail){const i=queue[head++];if(i===goal)break;const x=i%cols,y=Math.floor(i/cols);for(const n of [x>0?i-1:-1,x<cols-1?i+1:-1,y>0?i-cols:-1,y<rows-1?i+cols:-1]){if(n<0||!free[n]||prev[n]!==-1||collides((px(i)+px(n))/2,(py(i)+py(n))/2))continue;prev[n]=i;queue[tail++]=n;}}
if(prev[goal]===-1)return [];const path=[];for(let i=goal;;i=prev[i]){path.push({x:px(i),y:py(i)});if(i===start)break;}return path.reverse();}
return {route};}
export function createSchoolLife(people,collides,w,h){const nav=makeNavigator(collides,w,h);const actors=[...people,...extraPeople].map(p=>({...p,path:[],targetKey:'',dir:'down',walk:0}));function update(period,stage,dt){for(const a of actors){const dest=destination(a.id,period,stage);if(!dest)continue;const fixed=a.id==='principal'||a.id==='jordan';if(fixed)continue;const key=period+':'+a.id;if(a.targetKey!==key){a.path=nav.route(a,dest);a.targetKey=key;}let budget=dt*80;let moved=false;while(budget>0&&a.path.length){const p=a.path[0],dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy);if(d<.01){a.path.shift();continue;}const n=Math.min(d,budget),x=a.x+dx*n/d,y=a.y+dy*n/d;if(collides(x,y)){a.path=[];break;}a.x=x;a.y=y;a.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');budget-=n;moved=true;if(n===d)a.path.shift();}a.walk=moved?a.walk+dt*13:0;}}return {actors,update,nav};}
export function initialDay(state){return {...state,minute:Number.isFinite(state.minute)&&state.minute>=DAY_START&&state.minute<DAY_END?state.minute:DAY_START,day:Number.isInteger(state.day)&&state.day>=1?state.day:1,side:[0,1,2,3].includes(state.side)?state.side:0};}
export const notebook={id:'notebook',name:'Lost notebook',x:1030,y:350,description:'A notebook with Riley’s name on the cover.'};
export const SIDE_STEPS=['Talk to Riley to find out what is missing.','Find Riley’s notebook in the library.','Return the notebook to Riley.','Notebook returned!'];
export function sideInteraction(state,id){let s={...state,inventory:[...state.inventory]},message=null;if(id==='riley'){if(s.side===0){s.side=1;message='I left my notebook in the library. Could you find it?';}else if(s.side===1)message='I think it is on the east side of the library.';else if(s.side===2){s.side=3;s.xp+=25;s.credits+=15;s.rep+=5;s.inventory=s.inventory.filter(x=>x!=='Riley’s notebook');message='You found it! Thanks. Here are 15 credits.';}else message='Thanks again for finding my notebook!';}if(id==='notebook'&&s.side===1){s.side=2;s.inventory.push('Riley’s notebook');message='You found Riley’s notebook. Find Riley and return it.';}return {state:s,message};}
