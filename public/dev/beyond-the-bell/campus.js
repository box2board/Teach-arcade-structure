// Data-only definitions: add rooms, objects, NPCs and quests without changing the engine.
export const WORLD={w:1600,h:1000,spawn:{x:800,y:530}};
export const rooms=[
{id:'classroom',name:'Room 101',x:50,y:50,w:430,h:360,color:'#d5c39b',door:260,side:'bottom'},
{id:'library',name:'Library',x:510,y:50,w:560,h:360,color:'#b79e81',door:790,side:'bottom'},
{id:'office',name:'Main Office',x:1100,y:50,w:450,h:360,color:'#a8bcb7',door:1320,side:'bottom'},
{id:'gym',name:'Gymnasium',x:50,y:610,w:590,h:340,color:'#c6a67b',door:350,side:'top'},
{id:'cafeteria',name:'Cafeteria',x:670,y:610,w:440,h:340,color:'#c3c4a4',door:890,side:'top'},
{id:'courtyard',name:'Courtyard',x:1140,y:610,w:410,h:340,color:'#7da58a',door:1340,side:'top',openAir:true}
];
export const people=[
{id:'principal',name:'Principal Rivera',x:1320,y:300,shirt:'#355e7b',skin:'#c78c65',hair:'#362f2b',lines:['Westwood is glad you are here.']},
{id:'jordan',name:'Jordan',x:360,y:762,shirt:'#cc7153',skin:'#a76e51',hair:'#291f24',lines:['Come by the gym anytime.']},
{id:'maya',name:'Maya',x:250,y:314,shirt:'#9b72b4',skin:'#e0ae80',hair:'#62402f',lines:['Welcome! Room 101 is where our adventures usually start. Explore the halls and see who needs a hand.']},
{id:'lee',name:'Mr. Lee',x:960,y:255,shirt:'#507a64',skin:'#e4b283',hair:'#293137',lines:['The library is full of stories. Some of them are not in books. Check the front desk if you are searching for something.']},
{id:'sam',name:'Sam',x:920,y:806,shirt:'#e5b85d',skin:'#b58059',hair:'#33262b',lines:['The school store is not open yet, but I hear school credits will buy some great outfits.']},
{id:'avery',name:'Avery',x:1350,y:805,shirt:'#637cb5',skin:'#edbd9b',hair:'#aa6748',lines:['Ever wonder why there is a locked door behind the old school trophy case?']}
];
export function initialState(){return {v:1,x:WORLD.spawn.x,y:WORLD.spawn.y,stage:0,xp:0,credits:0,rep:0,inventory:[]};}
