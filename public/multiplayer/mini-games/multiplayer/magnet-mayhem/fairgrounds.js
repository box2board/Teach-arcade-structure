// Static fairground geometry is shared by the renderer and room simulation.
export const width = 1800;
export const height = 1080;
export const speed = 300;
export const bounds = [['x', 26, width - 26], ['y', 26, height - 26]];
export const districts = ['Carousel Court','Rocket Row','Lantern Gardens','Coaster Bend','Ferris Plaza','Prize Pier'].map((name,i)=>({
  name, x:300+(i%3)*600, y:270+Math.floor(i/3)*540,
  color:['#245464','#403957','#28574f','#594049','#284862','#544c38'][i]
}));
export const rings = districts.map(({x,y},i)=>({x:x+(i%2?110:-110),y:y-55,r:55}));
export const tickets = districts.flatMap(({x,y})=>[
  {x:x-165,y:y+100},{x:x+160,y:y+115},{x:x+40,y:y-155}
]);
export const golden = {x:width/2,y:height/2};
export const rails = districts.map(({x,y},i)=>({x:x-70,y:y+32,dx:i%2?-1:1}));
export function bumpers(time){
  return districts.map(({x,y},i)=>({x:x+95*Math.sin(time*.9+i),y:y+72,r:22}));
}
export function spawn(i,count){
  const district=districts[i%districts.length];
  const occupants=Math.ceil((count-i%districts.length)/districts.length);
  const angle=Math.floor(i/districts.length)*Math.PI*2/occupants;
  return {x:district.x+138*Math.cos(angle),y:district.y+138*Math.sin(angle)};
}
export function cameraFor(player,aspect){
  const w=player?Math.min(660,420*aspect):Math.max(width,height*aspect);
  const h=w/aspect;
  const origin=(v,span,world)=>span>=world?(world-span)/2:Math.min(world-span,Math.max(0,v-span/2));
  return {x:origin(player?.x??width/2,w,width),y:origin(player?.y??height/2,h,height),w,h};
}
