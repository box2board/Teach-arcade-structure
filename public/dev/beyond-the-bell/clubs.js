export const CLUBS=[
{id:'athletics',name:'Athletics Club',activity:'hoops',min:6,description:'Train in the gym.'},
{id:'academic',name:'Academic Team',activity:'quiz',min:4,description:'Compete in classroom challenges.'},
{id:'theater',name:'Theater Club',activity:'memory',min:6,description:'Practice memorization in the library.'},
{id:'detective',name:'Detective Club',description:'Investigate campus mysteries.'},
{id:'art',name:'Art Club',description:'Study the student gallery.'},
{id:'garden',name:'Gardening Club',description:'Care for the school garden.'}];
export const RANKS=['New Member','Active Member','Specialist','Club Officer','Club President'];
const GOALS=[0,2,5,9,14];
export const CLUB_STATION={id:'club-desk',name:'Club registration desk',x:895,y:820,station:'clubs'};
export const CLUB_POSTS=[
{id:'detective-notes',name:'Detective research',zone:'ground',x:1090,y:540,club:'detective',description:'Review evidence from the school mystery.'},
{id:'art-study',name:'Gallery study',zone:'upper',x:1450,y:320,club:'art',description:'Study and sketch the gallery composition.'},
{id:'garden-care',name:'Garden care',zone:'outside',x:1180,y:650,club:'garden',description:'Inspect the garden beds and record care needs.'}];
export function initClubs(s){const clubs={};for(const c of CLUBS){const r=s.clubs?.[c.id];if(r&&Number.isInteger(r.points)&&r.points>=0)clubs[c.id]={points:Math.min(14,r.points),day:Number.isInteger(r.day)?r.day:0,daily:Number.isInteger(r.daily)?Math.max(0,Math.min(3,r.daily)):0};}return {...s,clubs};}
export function clubRank(points){return GOALS.reduce((rank,g,i)=>points>=g?i:rank,0);}
export function nextClubGoal(points){return GOALS.find(g=>g>points)??14;}
export function joinClub(s,id){if(!CLUBS.some(c=>c.id===id)||s.clubs[id])return s;return {...s,clubs:{...s.clubs,[id]:{points:0,day:0,daily:0}}};}
function credit(s,c){const r=s.clubs[c.id];if(!r)return {state:s,message:'Join '+c.name+' upstairs first.'};const daily=r.day===s.day?r.daily:0;if(daily>=3||r.points>=14)return {state:s,message:r.points>=14?'Highest rank reached.':'Daily club limit reached.'};const points=r.points+1,oldRank=clubRank(r.points),rank=clubRank(points);let next={...s,clubs:{...s.clubs,[c.id]:{points,day:s.day,daily:daily+1}}},message=c.name+': +1 club point.';if(rank>oldRank){next={...next,xp:next.xp+rank*10,credits:next.credits+rank*5,rep:next.rep+rank};message+=' Promoted to '+RANKS[rank]+'! +'+rank*10+' XP, +'+rank*5+' credits.';if(rank===4){next={...next,profile:{...next.profile,owned:[...new Set([...next.profile.owned,'club-'+c.id])]}};message+=' Exclusive club jacket unlocked.';}}return {state:next,message};}
export function clubActivity(s,id,score){const c=CLUBS.find(c=>c.activity===id&&score>=c.min);return c&&s.clubs[c.id]?credit(s,c):{state:s,message:''};}
export function clubMission(s,post){const c=CLUBS.find(c=>c.id===post.club);if(!c)return {state:s,message:''};if(!s.clubs[c.id])return {state:s,message:'Join '+c.name+' upstairs first.'};const ready=c.id==='detective'?s.stage===4:c.id==='art'?(s.zoneDiscoveries||[]).includes('art-gallery'):(s.zoneDiscoveries||[]).includes('garden-sign');if(!ready)return {state:s,message:c.id==='detective'?'Solve the mascot mystery first.':c.id==='art'?'Inspect the student gallery first.':'Inspect the community garden sign first.'};const r=s.clubs[c.id];if(r.day===s.day&&r.daily>=1)return {state:s,message:'Today’s project is complete. Return tomorrow.'};return credit(s,c);}
