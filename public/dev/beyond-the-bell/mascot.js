export const MASCOT_OBJECTS = [
  {id:'slip', name:'Checkout slip', zone:'ground', x:790, y:307, color:'#fff0c5'},
  {id:'rack-tag', name:'Costume rack tag', zone:'ground', x:490, y:795, color:'#dec6a3'},
  {id:'prop-trunks', name:'Prop trunks', zone:'upper', x:504, y:804, color:'#ddb475'}
];

const evidence = {
  jordan: {name:'Jordan’s statement', text:'At 2:10, Jordan saw a blue-patched costume on a cart headed to the auditorium.'},
  lee: {name:'Mr. Lee’s statement', text:'Mr. Lee sent a spare costume to the gym at 1:40. The checkout slip on his desk records the later loan.'},
  slip: {name:'Checkout slip', text:'2:10 p.m. · Auditorium prop crew · One costume sent for repairs.'},
  'rack-tag': {name:'Costume rack tag', text:'Official Westwood Wildcat · Blue patch · Silver paw.'}
};
const outcomes = {
  quiet: 'Rivera thanks you for returning the Wildcat quietly. The prop crew can finish their surprise.',
  reveal: 'Rivera gives the crew credit over the PA. The Wildcat will open the pep rally.'
};

export const TRUNKS = [
  {id:'gold', label:'Gold star · 2:10 p.m.'},
  {id:'paw', label:'Silver paw · 2:10 p.m.'},
  {id:'early', label:'Silver paw · 1:40 p.m.'}
];
export const RETURN_CHOICES = [
  {id:'quiet', label:'Return it quietly'},
  {id:'reveal', label:'Plan a pep rally reveal'}
];

const has = (state, id) => state.mascot?.clues.includes(id) ?? false;

export function initMascot(state) {
  const saved = state.mascot;
  const legacyClues = state.stage >= 3 ? ['jordan','slip'] : state.stage === 2 ? ['jordan'] : [];
  const clues = Array.isArray(saved?.clues) ? Object.keys(evidence).filter(id=>saved.clues.includes(id)) : legacyClues;
  return {...state, mascot:{
    clues,
    ending: state.stage === 4 && RETURN_CHOICES.some(choice=>choice.id===saved?.ending) ? saved.ending : null,
    guide: saved?.guide !== false
  }};
}

export function mascotEvidence(state) {
  return Object.entries(evidence).filter(([id])=>has(state,id)).map(([,clue])=>clue);
}

export function mascotLead(state) {
  if(state.stage===0) return {ids:['principal'], zone:'ground', text:'Talk to Principal Rivera in the main office.'};
  if(state.stage===1) return {
    ids:['jordan','lee'].filter(id=>!has(state,id)), zone:'ground',
    text:'Interview Jordan in the gym and find Mr. Lee. Use the case notes to compare their accounts.'
  };
  if(state.stage===2) {
    const missing=['slip','rack-tag'].filter(id=>!has(state,id));
    if(missing.length) return {ids:missing, zone:'ground', text:'Inspect the library checkout slip and the costume rack tag in the gym.'};
    return {ids:['prop-trunks'], zone:'upper', text:'Match your clues to a prop trunk in the upstairs auditorium.'};
  }
  if(state.stage===3) return {ids:['principal'], zone:'ground', text:'Report back to Principal Rivera in the main office.'};
  return {ids:[], zone:'ground', text:'Case closed. The key is your lead for The Forgotten Archive.'};
}

export function mascotObjects(state, zone) {
  return MASCOT_OBJECTS.filter(object=>object.zone===zone &&
    (object.id==='prop-trunks' ? mascotLead(state).ids.includes(object.id) : state.stage===2 && !has(state,object.id)));
}

function addClue(state, id) {
  return {...state, mascot:{...state.mascot, clues:[...state.mascot.clues,id]}};
}

export function mascotInteraction(state, id) {
  if(id==='principal'){
    if(state.stage===0) return {state:{...state,stage:1,xp:state.xp+10}, message:'Our Wildcat costume vanished before the rally. Jordan saw a cart near the gym. Ask Jordan and Mr. Lee what they remember.'};
    if(state.stage===3) return {state, panel:'mascot-return'};
    if(state.stage<3) return {state, message:mascotLead(state).text};
    if(state.mascot.ending) return {state, message:outcomes[state.mascot.ending]};
  }
  if(state.stage===1 && ['jordan','lee'].includes(id)){
    if(has(state,id)) return {state,message:evidence[id].text};
    const next=addClue(state,id);
    const interviewedBoth=has(next,'jordan')&&has(next,'lee');
    return {state:{...next,stage:interviewedBoth?2:1,xp:state.xp+(interviewedBoth?15:0)},message:evidence[id].text};
  }
  if(state.stage===2 && ['slip','rack-tag'].includes(id)){
    return {state:has(state,id)?state:addClue(state,id),message:evidence[id].text};
  }
  if(state.stage===2 && id==='prop-trunks' && has(state,'slip') && has(state,'rack-tag')){
    return {state,panel:'mascot-trunks'};
  }
  return null;
}

export function chooseTrunk(state, id) {
  if(mascotLead(state).ids[0]!=='prop-trunks' || !TRUNKS.some(trunk=>trunk.id===id)) return {state,message:''};
  if(id!=='paw') return {
    state,
    message:'This trunk holds rehearsal props. Compare the later checkout time and the emblem on the official costume tag.'
  };
  return {
    state:{...state,stage:3,xp:state.xp+20,inventory:[...state.inventory,'Repaired Wildcat costume']},
    message:'You found the repaired Wildcat costume. Take it to Principal Rivera.'
  };
}

export function returnMascot(state, ending) {
  if(state.stage!==3 || !Object.hasOwn(outcomes,ending)) return {state,message:''};
  const inventory = state.inventory.filter(item=>!['Checkout slip','Repaired Wildcat costume','Mysterious key'].includes(item));
  return {
    state:{...state,stage:4,xp:state.xp+55,credits:state.credits+50,rep:state.rep+10,
      inventory:[...inventory,'Mysterious key'],mascot:{...state.mascot,ending}},
    message:outcomes[ending]+' Rivera gives you an old key found with the costume.'
  };
}
