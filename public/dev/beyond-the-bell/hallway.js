// Illustrated first-floor preview. Crops are in the original 1536 × 1024 atlases.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function hallBlend(zone,y){
  if(zone!=='ground')return 0;
  const t=clamp(Math.min((y-345)/95,(675-y)/90),0,1);
  return t*t*(3-2*t);
}

export function hallCamera(cam,state,weight,dt,first,reduced){
  const k=first||reduced?1:1-Math.exp(-dt*14);
  const zoom=1+.6*weight;
  const w=960/zoom,h=540/zoom;
  const x=state.x,y=state.y+(495-state.y)*weight;
  // Ease around the camera center so a change in zoom doesn't shift the player sideways.
  const oldX=cam.x+480/(cam.zoom||1),oldY=cam.y+270/(cam.zoom||1);
  cam.x=clamp(oldX+(x-oldX)*k-w/2,0,1600-w);
  cam.y=clamp(oldY+(y-oldY)*k-h/2,0,1000-h);
  cam.zoom=zoom;
}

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

export async function loadHall(){
  const [wall,props]=await Promise.all([readAtlas('westwood-hall.webp'),readAtlas('westwood-props.webp')]);
  const c=layer(400);
  const crop=(sx,sy,sw,sh,x,y,w,h)=>c.drawImage(wall,sx,sy,sw,sh,x,y,w,h);
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const prop=(sx,sy,sw,sh,x,y,w,h)=>c.drawImage(props,sx,sy,sw,sh,x,y,w,h);
  const plant=(x,y,size)=>prop(90,480,560,530,x,y,size,size*.95);
  function plaque(x,y,name,w){
    fill(x-w/2-2,y-2,w+4,19,'#40202a');
    fill(x-w/2,y,w,15,'#f4be67');
    fill(x-w/2+1,y+1,w-2,13,'#10323e');
    c.fillStyle='#fff0bf';c.font='bold 9px Georgia,serif';c.textAlign='center';
    c.fillText(name,x,y+10.6);
  }
  fill(0,300,1600,400,'#241525');
  // Tiles align along repeating diamond joints. Walking coordinates stay in world units.
  for(let i=0;i<2;i++)crop(2,775,1532,245,800*i,453,800,165);
  for(const y of [476,584]){
    fill(0,y,1600,7,'#703e36');fill(0,y+1,1600,5,'#214748');
    fill(0,y+3,1600,1,'#d59449');
    for(let x=0;x<1600;x+=40)fill(x-1,y+2,3,3,'#ffdf88');
  }
  const bank=(x,w,offset,count)=>crop(offset,2,count,250,x,337,w,121);
  const glass=(x,w)=>crop(1005,513,527,251,x,337,w,121);
  const door=(x,name)=>{
    crop(530,513,465,253,x-58,337,116,121);
    plaque(x,369,name,78);
    fill(x-40,456,80,3,'#874428');fill(x-39,456,78,1,'#ffe3a0');
  };
  glass(0,119);bank(119,83,780,246);door(260,'ROOM 101');
  bank(318,65,1120,172);
  crop(4,514,519,249,383,337,126,121);
  crop(350,259,830,248,509,337,146,121);
  bank(655,77,261,255);
  door(790,'LIBRARY');
  bank(848,157,2,428);
  glass(1005,171);
  bank(1176,86,688,257);door(1320,'MAIN OFFICE');
  bank(1378,126,952,340);glass(1504,96);
  // A continuous wood cornice ties the separately painted elevations together.
  for(const [y,h,tone] of [[322,15,'#542538'],[327,4,'#9e4d2c'],[332,2,'#f4af53'],[335,4,'#351d29']])fill(0,y,1600,h,tone);
  for(const x of [119,202,318,383,509,655,732,848,1005,1176,1262,1378,1504]){
    fill(x-3,335,6,123,'#321d2a');fill(x-2,338,2,118,'#995029');fill(x-2,337,1,117,'#e5a854');
    fill(x-4,451,8,7,'#543031');
  }
  const shade=c.createLinearGradient(0,457,0,491);
  shade.addColorStop(0,'#351226a8');shade.addColorStop(1,'#35122600');fill(0,457,1600,34,shade);
  for(const x of [0,1006,1505]){
    c.save();c.transform(1,0,-.58,1,x,458);
    const rays=c.createLinearGradient(0,0,0,152);rays.addColorStop(0,'#fffed6c0');rays.addColorStop(1,'#fff99e18');
    c.beginPath();c.rect(-10,0,172,152);c.clip();
    for(let i=0;i<3;i++)for(const y of [0,43,88])fill(4+i*55,y,46,y===88?64:37,rays);
    c.restore();
  }
  for(const x of [124,372,512,855,1000,1174,1383,1500]){
    c.fillStyle='#57233761';c.beginPath();c.ellipse(x,462,23,5,0,0,Math.PI*2);c.fill();
    plant(x-28,413,56);
  }
  prop(48,96,672,326,679,491,220,88);
  prop(785,531,683,440,1064,503,52,34);
  for(const [x,w] of [[0,302],[398,444],[938,354],[1388,212]]){
    const n=Math.round(w/155);
    for(let i=0;i<n;i++)prop(786,80,732,368,x+i*w/n-3,595,w/n+6,82);
  }
  for(const [x,label] of [[350,'GYM'],[890,'CAFETERIA'],[1340,'COURTYARD']]){
    crop(539,511+111,450,144,x-48,611,96,78);
    plaque(x,605,'▼  '+label,84);
  }
  for(const x of [286,414,824,957,1277,1403])plant(x-29,592,58);
  return c.canvas;
}

export function showHall(c,art,weight,locker,t,animate){
  c.save();
  c.globalAlpha=weight;
  c.imageSmoothingEnabled=true;
  c.drawImage(art,0,300,1600,400);
  if(locker.id!=='plain'){
    c.globalAlpha=weight*.65;c.fillStyle=locker.color;c.fillRect(682,368,23,87);c.globalAlpha=weight;
  }
  c.fillStyle=locker.color;c.fillRect(683,385,21,14);
  c.fillStyle='#142a3a';c.fillRect(684,386,19,12);
  c.textAlign='center';c.fillStyle='#fff4ce';c.font='bold 8px system-ui';
  c.fillText('108',693.5,395);
  if(locker.id==='stars'){c.fillStyle='#ffdf65';c.fillText('★',694,412);}
  if(animate){
    for(let i=0;i<14;i++){
      const x=960+i*13+5*Math.sin(i+t/1800),y=445+(i*47+t/95)%122;
      c.fillStyle='rgba(255,255,220,'+(.46+.38*Math.sin(i+t/640))+')';
      c.fillRect(x,y,1.6,1.6);
    }
    for(const [x,y,i] of [[576,381,0],[614,425,1],[533,409,2]]){
      const v=Math.max(0,Math.sin(t/800+i*2.1)-.78)*15;
      if(v>0){c.fillStyle='#fff9d0';c.fillRect(x-v,y,v*2,1);c.fillRect(x,y-v,1,v*2);}
    }
  }
  c.restore();
}

// Separate a short time-based transition from camera position. Stopping
// anywhere at a threshold must leave exactly one finished scene visible.
export function sceneOpacity(previous,state,dt,instant){
  const goal=state.zone==='ground'&&state.y>=410&&state.y<=610?1:0;
  if(instant||state.zone!=='ground')return goal;
  return previous+clamp(goal-previous,-dt*6,dt*6);
}

// Art is higher than the interaction anchor on the floor. Only use this
// hit area after checking that the player can reach the target normally.
const hitAreas=[
  ['personal-locker',680,708,363,458],
  ['trophies',509,655,338,458],
  ['bulletin',383,509,338,458],
  ['detective-notes',1064,1116,503,538]
];
export function hallObjectAt(p){
  return hitAreas.find(([,x1,x2,y1,y2])=>p.x>=x1&&p.x<x2&&p.y>=y1&&p.y<=y2)?.[0];
}
