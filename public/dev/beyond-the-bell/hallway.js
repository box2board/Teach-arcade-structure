// Illustrated first-floor preview. Crops are in the original 1536 × 1024 atlas.
async function readAtlas(name){
  const img=new Image();
  img.src=new URL(name,import.meta.url).href;
  await img.decode();
  if(img.naturalWidth!==1536||img.naturalHeight!==1024)throw Error('Unexpected hall artwork size');
  return img;
}
function layer(h){
  const a=document.createElement('canvas');a.width=3200;a.height=h*2;
  const c=a.getContext('2d');
  c.scale(2,2);c.translate(0,-300);c.imageSmoothingQuality='high';
  return c;
}

export async function loadHall(rooms){
  const atlas=await readAtlas('westwood-school.webp');
  const c=layer(400);
  const crop=(sx,sy,sw,sh,x,y,w,h)=>c.drawImage(atlas,sx,sy,sw,sh,x,y,w,h);
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const navy='#1d3755',gold='#eabc4c';
  function lettering(x,y,str,size,color){
    c.font='bold '+size+'px system-ui';c.textAlign='center';c.fillStyle=color;c.fillText(str,x,y);
  }
  function sign(x,y,str){
    const w=Math.max(59,str.length*5.8+12);
    fill(x-w/2-1,y-1,w+2,16,'#161f2d');fill(x-w/2,y,w,14,navy);
    fill(x-w/2,y+13,w,1,gold);
    lettering(x,y+10,str,9,'#fffdf4');
  }
  // The far wall is a continuous run of painted block with a school-color stripe.
  for(let x=0;x<1600;x+=300)crop(440,515,640,251,x,342,300,116);
  fill(0,300,1600,42,'#d6d2c7');fill(0,327,1600,3,'#a5a5a1');
  fill(0,330,1600,9,'#f4f1e3');fill(0,339,1600,4,'#9b998e');
  const bank=(x,n,start)=>{
    const width=32*n;
    fill(x-2,360,width+4,98,'#192d41');
    crop(start*96,1,n*96,254,x,363,width,91);
    fill(x,360,width,2,'#7194ad');
    fill(x,454,width,2,'#101e2e');
  };
  bank(31,5,4);bank(320,2,2);bank(646,3,6);bank(848,5,1);bank(1392,6,9);
  crop(536,258,463,251,384,365,125,75);
  crop(29,258,480,252,509,358,136,83);
  crop(1024,258,510,252,1009,350,160,86);
  crop(1100,515,435,251,1170,361,92,97);
  const north = rooms.filter(room=>room.side==='bottom');
  for(const room of north){
    const x=room.door;
    fill(x-48,352,96,106,'#192838');
    fill(x-44,405,88,53,'#3c4e51');
    for(let i=1;i<4;i++)fill(x-44,405+i*13,88,1,'#263c45');
    sign(x,335,room.name.toUpperCase());
  }
  // Vinyl tile and the school's two-color border. Keep the walking lane clear.
  for(let i=0;i<2;i++)crop(1,769,1534,253,i*800,458,800,155);
  for(const y of [466,592]){
    fill(0,y,1600,8,navy);fill(0,y+(y===466?9:-3),1600,2,gold);
  }
  const shade=c.createLinearGradient(0,458,0,481);
  shade.addColorStop(0,'#15253e60');shade.addColorStop(1,'#15253e00');
  fill(0,458,1600,23,shade);
  c.save();c.transform(1,0,-.4,1,1013,458);
  const light=c.createLinearGradient(0,0,0,121);
  light.addColorStop(0,'#fff9de9a');light.addColorStop(1,'#fffaf100');
  for(let i=0;i<3;i++)fill(52*i,0,47,121,light);
  c.restore();
  // Detective Club's dropped folder sits at its original interaction anchor.
  c.save();c.translate(1090,524);c.rotate(-.18);
  fill(-18,-11,40,25,'#37445b45');fill(-20,-15,15,4,'#bd8544');
  fill(-20,-12,40,24,'#b77a3f');fill(-19,-11,38,22,'#edb867');
  fill(-15,-14,29,21,'#fffdf4');
  for(let j=0;j<4;j++)fill(-11,-10+j*4,18-j*2,1,'#99a6bb');
  fill(-20,1,40,10,'#f4c574');fill(9,-10,2,14,navy);c.restore();
  // Near-side wall cutaway, with the three walkable openings left clear.
  const south = rooms.filter(room=>room.side==='top').sort((a,b)=>a.door-b.door);
  let wallStart=0;
  for(const room of [...south,{door:1648}]){
    const width=room.door-48-wallStart;
    crop(429,542,655,223,wallStart,614,width,87);
    fill(wallStart,609,width,6,'#293c50');fill(wallStart,610,width,2,'#8696a0');
    fill(wallStart,615,width,4,'#2a3a5438');
    wallStart=room.door+48;
  }
  for(const room of south){
    const x=room.door;
    crop(200,769,159,253,x-48,613,96,87);
    fill(x-48,613,96,4,'#808382');
    sign(x,601,'▼  '+(room.id==='gym'?'GYM':room.name.toUpperCase()));
  }
  lettering(722,639,'WESTWOOD  HIGH',13,navy);
  return {canvas:c.canvas,atlas,north};
}

export function showHall(c,art,locker,doorOpenness){
  c.save();
  c.imageSmoothingEnabled=true;
  c.drawImage(art.canvas,0,300,1600,400);
  for(const room of art.north){
    const width=Math.max(4,48*Math.cos(1.48*doorOpenness(room.id)));
    const x=room.door;
    if(width>=47.99)c.drawImage(art.atlas,95,520,331,246,x-48,352,96,106);
    else{
      c.drawImage(art.atlas,95,520,165,246,x-48,352,width,106);
      c.drawImage(art.atlas,260,520,166,246,x+48-width,352,width,106);
    }
  }
  if(locker.id!=='plain'){
    c.globalAlpha=.64;c.fillStyle=locker.color;c.fillRect(680,365,28,87);c.globalAlpha=1;
  }
  c.fillStyle='#172e48';c.fillRect(682,366,24,12);
  c.textAlign='center';c.fillStyle='#fff';c.font='bold 8px system-ui';
  c.fillText('108',694,375);
  if(locker.id==='stars'){c.fillStyle='#ffe188';c.fillText('★',694,411);}
  c.restore();
}

// Switch complete presentations at the opening so the walls never overlap.
export function showsIllustratedHall(state){
  return state.zone==='ground'&&state.y>=410&&state.y<=610;
}

// Keep feet on the illustrated floor without changing collision coordinates.
export function illustratedFloorY(y){
  return 458+(y-410)*.76;
}

// Art is higher than the interaction anchor on the floor. Only use this
// hit area after checking that the player can reach the target normally.
const hitAreas=[
  ['personal-locker',680,708,363,458],
  ['trophies',509,646,358,441],
  ['bulletin',384,509,365,440],
  ['detective-notes',1064,1116,503,538]
];
export function hallObjectAt(p){
  return hitAreas.find(([,x1,x2,y1,y2])=>p.x>=x1&&p.x<x2&&p.y>=y1&&p.y<=y2)?.[0];
}
