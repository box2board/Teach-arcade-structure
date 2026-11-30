// Data-only definitions: add rooms, objects, NPCs and quests without changing the engine.
export const WORLD={w:1600,h:1000,spawn:{x:800,y:530}};
export const rooms=[
{id:'classroom',name:'Room 101',x:50,y:50,w:430,h:360,color:'#d5c39b',door:260,side:'bottom'},
{id:'library',name:'Library',x:510,y:50,w:560,h:360,color:'#b79e81',door:790,side:'bottom'},
{id:'office',name:'Main Office',x:1100,y:50,w:450,h:360,color:'#a8bcb7',door:1320,side:'bottom'},
{id:'gym',name:'Gymnasium',x:50,y:610,w:590,h:340,color:'#c6a67b',door:350,side:'top'},
{id:'cafeteria',name:'Cafeteria',x:670,y:610,w:440,h:340,color:'#c3c4a4',door:890,side:'top'},
{id:'courtyard',name:'Courtyard',x:1140,y:610,w:410,h:340,color:'#7da58a',door:1340,side:'top'}
];
export const people=[
{id:'principal',name:'Principal Rivera',x:1320,y:300,shirt:'#355e7b',skin:'#c78c65',hair:'#362f2b',lines:['Welcome to Westwood! Our mascot costume vanished before the pep rally. Could you ask Jordan in the gym what happened?','Jordan usually hangs out near the basketball court.','A library checkout slip? That is our missing costume! Thanks for saving the rally. This old key was tucked inside the envelope. I wonder what it opens...','Westwood is lucky to have you. That key is a mystery for another day.']},
{id:'jordan',name:'Jordan',x:360,y:762,shirt:'#cc7153',skin:'#a76e51',hair:'#291f24',lines:['Hey, new kid! Talk to Principal Rivera if you want to help with the pep rally.','I saw someone carrying the mascot costume toward the library. Check the librarian’s desk for a checkout slip.','Look for the slip on the librarian’s desk, near the front of the library.','Nice work! We might actually have a mascot at the rally.']},
{id:'maya',name:'Maya',x:250,y:314,shirt:'#9b72b4',skin:'#e0ae80',hair:'#62402f',lines:['Welcome! Room 101 is where our adventures usually start. Explore the halls and see who needs a hand.']},
{id:'lee',name:'Mr. Lee',x:960,y:255,shirt:'#507a64',skin:'#e4b283',hair:'#293137',lines:['The library is full of stories. Some of them are not in books. Check the front desk if you are searching for something.']},
{id:'sam',name:'Sam',x:920,y:806,shirt:'#e5b85d',skin:'#b58059',hair:'#33262b',lines:['The school store is not open yet, but I hear school credits will buy some great outfits.']},
{id:'avery',name:'Avery',x:1350,y:805,shirt:'#637cb5',skin:'#edbd9b',hair:'#aa6748',lines:['Ever wonder why there is a locked door behind the old school trophy case?']}
];
export const items=[{id:'slip',name:'Checkout slip',x:790,y:307,color:'#fff0c5'}];
export const QUEST={id:'missing-mascot',steps:['Talk to Principal Rivera in the main office.','Find Jordan in the gymnasium.','Search the library front desk for the checkout slip.','Return the slip to Principal Rivera.','Mystery solved! Explore Westwood or start a new game.']};
export function initialState(){return {v:1,x:WORLD.spawn.x,y:WORLD.spawn.y,stage:0,xp:0,credits:0,rep:0,inventory:[]};}
export function advance(state,target){const s={...state,inventory:[...state.inventory]};if(s.stage===0&&target==='principal'){s.stage=1;s.xp+=10;}else if(s.stage===1&&target==='jordan'){s.stage=2;s.xp+=15;}else if(s.stage===2&&target==='slip'){s.stage=3;s.inventory.push('Checkout slip');s.xp+=20;}else if(s.stage===3&&target==='principal'){s.stage=4;s.inventory=s.inventory.filter(x=>x!=='Checkout slip');s.inventory.push('Mysterious key');s.xp+=55;s.credits+=50;s.rep+=10;}return s;}
export function dialogueFor(stage,target){if(target==='slip')return stage===2?'Found it! The checkout slip shows where the costume was stored. Bring this to Principal Rivera.':stage<2?'A slip of paper sits on the desk. Maybe someone knows what it means.':'Nothing else on the desk.';const p=people.find(a=>a.id===target);if(!p)return '';if(target==='principal')return p.lines[stage===0?0:stage===3?2:stage===4?3:1];if(target==='jordan')return p.lines[stage===0?0:stage===1?1:stage<4?2:3];return p.lines[0];}
