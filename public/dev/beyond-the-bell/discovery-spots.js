const option=(id,label,color,detail)=>({id,label,color,detail});
function spot(id,name,zone,x,y,scene,prompt,options){
  return {id,name,zone,x,y,scene,prompt,options,station:'spot:'+id};
}

export const DISCOVERY_SPOTS=[
  spot('class-desk','Puzzle desk','ground',252,258,'desk',
    'A sticky note says: “I have hands but can’t clap. Look under the matching card.”',[
      option('pencil','Pencil','#cf9e57','A pencil makes marks. The riddle is asking about hands.'),
      option('clock','Clock','#687d9e','A clock has hands that point to the time. Under the card is a note from Room 101: “Good eye, detective.”'),
      option('glove','Glove','#9f6c69','A glove fits a hand. Try something that has hands of its own.')
    ]),
  spot('library-bookshelf','Westwood bookshelf','ground',593,229,'books',
    'Pull a book from the local history shelf.',[
      option('yearbook','1958 yearbook','#a56b50','The first Westwood yearbook has a handwritten note: “We picked the Wildcat by one vote.”'),
      option('garden','Garden notebook','#658361','The first school garden started with beans grown in milk cartons on a classroom windowsill.'),
      option('sky','Skywatch log','#637ca7','One fall, the astronomy club drew the evening sky from the gym roof. One sketch shows a silver star on the old observatory door.')
    ]),
  spot('lens-bench','Lens workbench','upper',850,308,'lens',
    'Try a lens over the tiny engraving on a retired telescope plate.',[
      option('clear','Clear pane','#a8bdb9','The engraving is still too small to read.'),
      option('concave','Concave lens','#82a8b9','The plate looks smaller through this lens.'),
      option('convex','Convex lens','#d0ad71','The lens magnifies the plate: “Westwood Astronomy Club · 1958.” A star is engraved below the date.')
    ]),
  spot('print-table','Printmaking table','upper',1184,327,'print',
    'Choose an ink palette for a Wildcat print. Your latest proof stays on the table.',[
      option('school','School colors','#d9a84f','A gold paw on dark blue paper.'),
      option('garden','Garden green','#88ae77','A sage-green paw on deep green paper.'),
      option('festival','Festival pink','#df94ad','A rose-pink paw on plum paper.')
    ]),
  spot('light-board','Stage light board','upper',170,811,'lights',
    'Set the auditorium lights. Walk back toward the stage to see your choice.',[
      option('warm','Warm wash','#f7c474','Amber light brings out the wood on the stage.'),
      option('moon','Moonlight','#86a9f1','A cool blue wash covers the stage.'),
      option('rose','Rose curtain','#e689a7','Soft pink light falls across the stage.')
    ])
];

export const SPOT_KEEPSAKES=[
  {id:'detective-card',spot:'class-desk',choice:'clock',name:'Room 101 detective card',color:'#ebcb87',mark:'101'},
  {id:'yearbook-bookmark',spot:'library-bookshelf',name:'Westwood bookmark',color:'#a9cbb1',mark:'W'},
  {id:'astronomy-pin',spot:'lens-bench',choice:'convex',name:'Astronomy club pin',color:'#e7c776',mark:'✦'},
  {id:'wildcat-print',spot:'print-table',name:'Wildcat print',color:'#ed99b1',mark:'W'},
  {id:'theater-ticket',spot:'light-board',name:'Westwood theater ticket',color:'#9bb4ec',mark:'★'}
];

export function keepsakeForSpot(id){
  return SPOT_KEEPSAKES.find(item=>item.spot===id);
}

export function availableKeepsake(records,id){
  const item=keepsakeForSpot(id);
  const choice=records[id]?.choice;
  if(!item||!choice||!spotById(id)?.options.some(option=>option.id===choice))return null;
  return !item.choice||item.choice===choice ? item : null;
}

export function spotById(id){
  return DISCOVERY_SPOTS.find(spot=>spot.id===id);
}

export function initSpotRecords(saved){
  const records={};
  for(const spot of DISCOVERY_SPOTS){
    const record=saved?.[spot.id];
    if(!record||typeof record!=='object')continue;
    const choice=spot.options.find(option=>option.id===record.choice);
    records[spot.id]={choice:choice?.id??null};
  }
  return records;
}

export function visitSpot(records,id){
  if(!spotById(id)||records[id])return records;
  return {...records,[id]:{choice:null}};
}

export function chooseAtSpot(records,id,choice){
  const spot=spotById(id);
  if(!records[id]||!spot?.options.some(option=>option.id===choice)||records[id].choice===choice)return records;
  return {...records,[id]:{choice}};
}

export function currentSpotChoice(records,spot){
  return spot.options.find(option=>option.id===records[spot.id]?.choice);
}

const sceneLabels={
  desk:['Pencil','Clock','Glove'],books:['1958','GARDEN','SKY LOG'],
  lens:['✦'],print:['●','●','●','●','■'],lights:['WESTWOOD STAGE']
};

export function renderSpot(body,spot,records,onChoice,focusChoice){
  const choice=currentSpotChoice(records,spot);
  const scene=document.createElement('div');
  scene.className='spot-scene';
  scene.dataset.scene=spot.scene;
  if(choice)scene.dataset.choice=choice.id;
  scene.style.setProperty('--spot-color',choice?.color??'#718c93');
  scene.setAttribute('aria-hidden','true');
  for(const label of sceneLabels[spot.scene]){
    const piece=document.createElement('span');
    piece.textContent=label;
    scene.append(piece);
  }
  const prompt=document.createElement('p');
  prompt.textContent=spot.prompt;
  const actions=document.createElement('div');
  actions.className='case-actions spot-actions';
  for(const option of spot.options){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=option.label;
    button.setAttribute('aria-pressed',String(choice?.id===option.id));
    button.onclick=()=>onChoice(option.id);
    actions.append(button);
  }
  body.replaceChildren(scene,prompt,actions);
  if(focusChoice)actions.children[spot.options.findIndex(option=>option.id===focusChoice)]?.focus();
}
