// Only verified standalone routes. Screens are frames captured from the original game renderers.
export const GAMES=Object.freeze([
  {id:'rv',title:'RV Road Trip Mayhem',category:'Driving',description:'Jump roadside junk and boost your loaded RV through scenic routes.',path:'/brain-arcade/rv-road-trip-mayhem/',image:'previews/rv.webp',ready:'#game',color:'#ffc575'},
  {id:'jump',title:'Jump Rush',category:'Racing',description:'Time your jumps, hit ramps, and race three computer opponents.',path:'/mini-games/games/racing/',image:'previews/jump.webp',ready:'#game',color:'#71ccff'},
  {id:'skee',title:'Midway Skee-Ball',category:'Skill',description:'Roll the lane, aim for moving cups, and chase a personal best.',path:'/mini-games/games/ultimate-skeeball/',image:'previews/skee.webp',ready:'#game',color:'#d7a0fa',soloSelector:'#mode',soloValue:'1'}
]);
