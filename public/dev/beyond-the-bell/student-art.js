import {proportions} from './looks.js';
// Westwood's three views share one palette per costume. Left mirrors right.
const staff=new Set(['principal','lee','chen','patel','ms-ortiz','coach']);
const cuts=[[0,256,512,772,1029,1280,1536],[0,256,508,755,1024,1290,1536],[0,256,512,768,1024,1280,1536]];
const rows=[0,348,666,1024];
const faces=new Map();
let atlas;
export const hasArt=()=>!!atlas;
export function stride(walk){
  return walk>0&&Number.isFinite(walk)?1+Math.floor(walk*4/Math.PI)%8:0;
}
export function actorDirection(p,player){
  if(p.walk)return p.dir;
  const dx=player.x-p.x,dy=player.y-p.y;
  if(Math.hypot(dx,dy)<82&&Math.abs(dx)>Math.abs(dy)+10)return dx>0?'right':'left';
  return 'down';
}
export async function loadStudents(){
  const image=new Image();
  image.src=new URL('westwood-faces.webp',import.meta.url);
  await image.decode();
  if(image.naturalWidth!==1536||image.naturalHeight!==1024)throw Error('Unexpected face sheet');
  const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  c.canvas.width=1536;c.canvas.height=1024;c.drawImage(image,0,0);
  atlas=cuts.map((row,j)=>row.slice(0,-1).map((x,i)=>{
    const tile=c.getImageData(x,rows[j],row[i+1]-x,rows[j+1]-rows[j]);
    const {width:w,height:h,data:d}=tile;
    let top=h,left=w,right=0,bottom=0;
    for(let k=0;k<d.length;k+=4){
      const r=d[k],g=d[k+1],b=d[k+2];
      if(g>r+12&&g>b+12){d[k+3]=0;continue;}
      const u=k/4%w,v=Math.floor(k/4/w);
      left=Math.min(left,u);right=Math.max(right,u);
      top=Math.min(top,v);bottom=Math.max(bottom,v);
    }
    return {tile,left,top,w:right-left+1,h:bottom-top+1};
  }));
}
function rgb(hex){return hex.slice(1).match(/../g).map(s=>parseInt(s,16));}
function face(q,row){
  const key=[q.style,row,q.skin,q.hair].join('/');
  if(faces.has(key))return faces.get(key);
  const {tile,left,top,w,h}=atlas[row][q.style];
  const c=document.createElement('canvas').getContext('2d');
  c.canvas.width=tile.width;c.canvas.height=tile.height;
  const out=c.createImageData(tile.width,tile.height),d=out.data;
  d.set(tile.data);
  const hair=rgb(q.hair),skin=rgb(q.skin);
  for(let k=0;k<d.length;k+=4){
    const r=d[k],g=d[k+1],b=d[k+2];
    // Preserve ink, glasses, eye whites, ribbons and the red school cap.
    if(!d[k+3]||r<41||b>g+8||g>r-13||g<r*.32)continue;
    const flesh=r>210&&g>109;
    const base=flesh?skin:hair;
    const value=flesh?g/186:.28+r/151;
    const shine=flesh?Math.max(0,g-189):Math.max(0,r-148)*.47;
    for(let i=0;i<3;i++)d[k+i]=base[i]*value+shine;
  }
  c.putImageData(out,0,0);
  const result={image:c.canvas,left,top,w,h};
  if(faces.size>=72)faces.delete(faces.keys().next().value);
  faces.set(key,result);
  return result;
}

export function dress(c,id,q,dir,frame,shade){
  const adult=staff.has(id),side=dir==='left'||dir==='right',back=dir==='up';
  const varsity=q.outfit==='Varsity',rugby=q.outfit==='Rugby';
  const open=q.outfit==='Overshirt'||q.outfit==='Cardigan';
  const pack=!adult&&!['sam','jordan','avery'].includes(id);
  const ink='#201d2b',cream='#fff2d9',s=q.shirt,dark=shade(s,.6),light=shade(s,1.32);
  const denim=adult?'#383445':varsity?'#343652':open?'#334563':rugby?'#806249':'#435879';
  const phase=(frame-1)*Math.PI/4,step=frame?Math.sin(phase):0;
  const bob=frame?Math.round(3*Math.abs(step)):0;
  if(dir==='left'){c.translate(96,0);c.scale(-1,1);}
  c.lineJoin='round';c.lineCap='round';
  function path(color,w,...points){
    c.beginPath();c.moveTo(...points[0]);for(const pt of points.slice(1))c.lineTo(...pt);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function box(x,y,w,h,color,r=2,border=0){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
    if(border){c.strokeStyle=ink;c.lineWidth=border;c.stroke();}
  }
  function leg(sign){
    const t=sign*step,lift=frame?Math.max(0,sign*Math.cos(phase))*7:0;
    const hip=48+sign*(side?2:9),foot=48+(side?16*t:sign*11);
    const y=133-lift+(side?0:4*t);
    const pts=[[hip,96+bob],[(hip+foot)/2+(side?lift:0),115],[foot,y]];
    path(ink,18,...pts);path(side&&sign<0?'#30344a':denim,12,...pts);
    path(shade(denim,1.38),3,[hip-4,103],[foot-4,y-5]);
    const x=foot+(side?4:sign);
    box(x-10,y-4,20,10,adult?'#473836':dark,4,3);
    if(!adult){box(x-9,y+2,18,4,cream);box(x-4,y-3,8,3,cream);}
  }
  function arm(sign){
    const x=48+(side?0:sign*18),end=x+(side?-sign*step*17:sign*6);
    const y=96+bob-(side?5*Math.abs(step):sign*step*6);
    const pts=[[x,71+bob],[(x+end)/2+(side?-3:sign*2),83+bob],[end,y-4]];
    box(end-6,y-4,12,14,q.skin,6,3);
    path(ink,17,...pts);path(varsity?cream:s,11,...pts);
    if(rugby)path(cream,5,[pts[1][0]-5,pts[1][1]],[pts[1][0]+5,pts[1][1]]);
    path(varsity?s:dark,4,[end-5,y-4],[end+5,y-4]);
  }
  c.save();c.translate(48,0);c.scale(proportions[q.build][0],1);c.translate(-48,0);
  leg(-1);leg(1);
  if(side)arm(-1);
  c.save();c.translate(0,bob);
  const w=side?32:42;
  box(48-w/2,60,w,42,dark,9,3);
  box(49-w/2,62,w-5,34,s,7);
  box(51-w/2,69,4,21,light);
  if(!back&&!side){
    if(open){
      box(40,64,16,34,cream);
      for(const i of [-1,1]){
        const x=48+i*9;
        path(dark,3,[x,67],[x,98]);
        path(light,5,[48+i*5,66],[48+i*12,72],[x,75]);
      }
      if(adult){path('#33485a',2,[40,66],[48,82],[56,66]);box(43,81,10,12,'#65adc1',2,1);box(45,87,6,3,cream);}
      else {box(41,79,14,5,'#315986');box(41,85,14,3,'#dc8b49');}
    }else if(rugby){
      box(31,76,34,9,cream,0);box(31,86,34,5,dark,0);
      path(cream,5,[38,65],[48,72],[58,65]);box(54,77,6,7,dark);
    }else if(adult||varsity){
      path(cream,5,[40,65],[48,75],[56,65]);path(ink,2,[48,75],[48,99]);
      if(adult&&!varsity){path('#b34345',5,[48,74],[48,90]);box(54,78,9,12,cream);box(54,78,9,4,'#479bb4');}
      else path(cream,2.5,[53,76],[55,82],[57,78],[59,82],[61,76]);
    }else{
      path(dark,7,[35,66],[48,72],[61,66]);
      for(const i of [-1,1])path(cream,2,[48+i*5,71],[48+i*6,81]);
      path(dark,3,[37,93],[41,87],[55,87],[59,93]);
    }
    if(varsity)box(30,94,36,3,cream);
  }else if(rugby){box(49-w/2,76,w-3,9,cream,0);box(49-w/2,86,w-3,5,dark,0);}
  if(pack&&(side||back)){
    const x=side?18:30,bw=side?18:36;
    box(x,65,bw,36,shade(q.bag,.73),7,3);
    box(x+2,67,bw-5,26,q.bag,6);
    box(x+2,82,bw-4,15,q.bag,4,2);
    box(x+5,85,bw-10,3,cream);
    if(!side)box(44,72,8,6,cream);
  }
  box(42,55,12,12,shade(q.skin,.8));
  c.restore();
  if(!side)arm(-1);
  arm(1);
  if(pack&&!side&&!back)for(const x of [35,61]){
    path(ink,7,[x,65+bob],[x,81+bob],[x+(x<48?-4:4),91+bob]);
    path(q.bag,4,[x,65+bob],[x,81+bob],[x+(x<48?-4:4),91+bob]);
    box(x-3,80+bob,6,4,ink);
  }
  c.restore();
  const f=face(q,side?1:back?2:0);
  const height=q.style===3?64:60,width=Math.round(height*f.w/f.h);
  const offset=side?(q.style===3?-6:q.style===4?6:1):0;
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(f.image,f.left,f.top,f.w,f.h,48+offset-Math.round(width/2),65-height+bob,width,height);
  if(side||back||q.expression==='Smile')return;
  // The atlas has a common jaw line. Keep the original eyes and nose.
  const y=54+bob;
  box(40,y-2,16,5,q.skin,2);
  if(q.expression==='Grin'){
    box(41,y-1,14,6,'#552832',3);
    box(42,y-1,12,3,cream,1);
  }else if(q.expression==='Surprised'){
    box(45,y-2,6,7,'#502534',3);
    box(46,y+2,4,2,'#e78979');
  }else path('#482332',1.6,[44,y+1],[52,y+1]);
}
