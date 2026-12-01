// Optional school discoveries: independent of main quest progression.
export const discoveries=[
{id:'trophies',name:'Trophy case',x:587,y:480,description:'Westwood won the regional championship in 1998. One trophy has an unusual key-shaped engraving.'},
{id:'bulletin',name:'Event board',x:451,y:480,description:'The pep rally is today! Sign-ups for chess club and student council open soon.'},
{id:'classboard',name:'Classroom notice',x:250,y:125,description:'Room 101: every great story starts with a question.'},
{id:'gymcrest',name:'Westwood crest',x:343,y:845,description:'The school colors are teal and gold. Go Wildcats!'},
{id:'fountain',name:'Courtyard fountain',x:1340,y:720,description:'An inscription reads: Curiosity opens doors.'}
];
export function discover(state,id){if(!discoveries.some(d=>d.id===id)||state.discovered?.includes(id))return state;return {...state,discovered:[...(state.discovered||[]),id]};}
