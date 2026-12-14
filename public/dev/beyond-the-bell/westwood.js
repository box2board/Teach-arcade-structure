// Original indexed pixel tiles. Stamp only during zone construction.
const tiles={
  fern:[
    '.....gg..l.....','..ll..hg.lg..g.','...hl.hgglg.gl.',
    '.gg.hhhglg.lhg.','..ghhhgghhlhg..','ll.gghhghhgg.ll',
    '.hlggghggg.llg.','..hhlghggllhg..','....hgggghg....',
    '...ooooooooo...','...oyyyyyyro...','....orrrrro....',
    '....oyrrrdo....','....oyrrrdo....','.....ooooo.....'],
  cup:[
    '..ooooooooo..','..oyyyyyyyo..','ooowyyyaaaooo','oyoyyyaaaaoao',
    'oyowyyyaaaoao','.oooyyaaaaoo.','...oyyaaao...','....oyyao....',
    '.....oyo.....','.....oao.....','....oyyyo....','..ooooooooo..',
    '..oddaaaddo..','..ooooooooo..'],
  crest:[
    'yyyyyyyyyyyyyyyyy','ybbbbbbbbbbbbbbby','ybbbbbbbbbbbbbbby',
    'ybwwwbbbwbbbwwwby','ybwwwbbwwwbbwwwby','ybbwwbbwwwbbwwbby',
    'ybbwwbwwwwwbwwbby','ybbwwbwwbwwbwwbby','ybbwwwwwbwwwwwbby',
    '.ybbwwwbbbwwwbby.','.ybbwwwbbbwwwbby.','..ybbbbbbbbbbby..',
    '...yybbbybbbyy...','.....yybbbyy.....','.......yyy.......']
};
const palette={o:'#28253b',b:'#224263',w:'#fff3c7',y:'#ffcd5c',a:'#d88a38',d:'#653d39',r:'#ce6946',g:'#16534a',h:'#31956a',l:'#9ad765'};
export function stamp(c,key,x,y,s=2){
  tiles[key].forEach((row,j)=>[...row].forEach((v,i)=>{
    if(v!=='.'){c.fillStyle=palette[v];c.fillRect(x+i*s,y+j*s,s,s);}
  }));
}
export function dressCampus(c,zone,rooms,props){
  const ink='#222b44',navy='#204060',gold='#f4b854',cream='#fff0bc';
  const box=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
  const label=(x,y,str,size,color)=>{c.font='900 '+size+'px system-ui';c.textAlign='center';c.fillStyle=color;c.fillText(str,x,y)};
  function beam(x,y,width,height){
    const grad=c.createLinearGradient(x,y,x-50,y+height);
    grad.addColorStop(0,'#fff5b763');grad.addColorStop(1,'#ffec9800');
    for(let i=0;i<height;i+=3){
      const a=x-3*Math.floor(i/6);
      box(a,y+i,width,3,grad);box(a+width+5,y+i,9,3,grad);
    }
  }
  function rug(x,y,w,h,base){
    box(x+3,y+4,w,h,'#35213942');box(x,y,w,h,ink);
    box(x+3,y+3,w-6,h-6,base);box(x+7,y+7,w-14,h-14,gold);
    box(x+9,y+9,w-18,h-18,base);
    for(let i=13;i<w-10;i+=13)for(const j of [4,h-6])box(x+i,y+j,5,2,cream);
    for(let i=17;i<w-12;i+=16)for(let j=17;j<h-10;j+=16)box(x+i,y+j,3,3,'#ffcf742f');
  }
  function locker(x,i){
    const f=['#267590','#267590','#246982','#347d91','#276586'][i%5];
    box(x,405,32,59,ink);box(x+2,407,29,53,f);
    box(x+3,409,2,48,'#72bbbf');box(x+4,407,26,3,'#99d6ce');
    box(x+27,410,3,49,'#174660');box(x+3,456,25,4,'#174660');
    for(let k=0;k<3;k++)box(x+9,414+k*4,13,2,'#143c55');
    box(x+20,431,6,10,ink);box(x+21,433,4,5,cream);
    box(x+7,449,12,3,'#8acace');
    if(i%7===0){box(x+6,425,11,13,cream);box(x+7,427,9,6,'#eb7771');box(x+8,434,5,2,navy);}
    if(i%8===1)label(x+11,444,'★',13,gold);
  }
  c.save();
  if(zone==='ground'||zone==='upper'){
    // Inlaid tile corridor and a woven school runner.
    box(25,410,1550,200,'#e8cd94');
    for(let y=410;y<610;y+=20)for(let x=25;x<1575;x+=20){
      box(x,y,19,19,((x+y-435)%40===0)?'#ffe8ba':'#f5dcaa');
      box(x,y,19,2,'#fff2d2');
    }
    box(25,410,1550,54,'#86503a');box(25,453,1550,9,ink);
    box(25,464,1550,9,'#46234d4a');box(25,473,1550,4,'#63374820');
    for(const y of [480,566]){
      box(25,y,1550,10,navy);box(25,y+4,1550,2,gold);
      for(let x=40;x<1570;x+=40)box(x,y+2,6,6,cream);
    }
    for(let x=30;x<1560;x+=40)box(x,525,5,5,'#a75b3955');
    rug(655,492,290,72,'#246071');
    stamp(c,'crest',671,505,3);label(819,530,'WESTWOOD',25,cream);label(819,548,'H I G H   S C H O O L',11,gold);
    const top=rooms.filter(v=>v.side==='bottom');
    for(let i=0;i<48;i++){
      const x=32+i*32;
      if(top.some(v=>Math.abs(v.door-x-16)<62))continue;
      locker(x,i);
    }
    for(const x of [400,1040]){
      box(x,403,84,61,ink);box(x+3,406,78,54,'#d88849');box(x+6,409,72,48,'#844332');
      for(let i=0;i<6;i++){
        const a=x+10+i%3*22,b=414+Math.floor(i/3)*20;
        box(a,b,18,16,[cream,'#82dad1','#ff9b83'][i%3]);
        box(a+7,b,4,3,ink);box(a+3,b+6,12,2,'#58324099');box(a+3,b+10,9,2,'#58324077');
      }
    }
    box(532,400,112,65,ink);box(535,403,106,58,'#ae5932');box(538,406,100,43,navy);
    box(539,407,98,3,cream);
    for(let i=0;i<3;i++)stamp(c,'cup',544+31*i,417);
    label(588,459,'HALL OF FAME',10,cream);
    for(const x of [116,364,488,633,938,1140,1420])stamp(c,'fern',x,415,3);
    for(const room of rooms){
      const upper=room.side==='bottom',x=room.door,y=upper?409:580;
      if(upper){box(x-47,410,94,54,'#ebc18a');box(x-41,410,82,54,'#ffde9b');}
      for(const dx of [-51,44]){
        box(x+dx,y,7,upper?55:30,ink);box(x+dx+1,y,4,upper?53:27,gold);
      }
      const w=Math.max(94,room.name.length*9+12);
      box(x-w/2,y+1,w,22,ink);box(x-w/2+2,y+3,w-4,18,navy);
      label(x,y+17,room.name.toUpperCase(),12,cream);
      if(upper)beam(x-35,432,66,162);
    }
  }
  for(const room of rooms){
    const {x,y,w,h,id}=room;
    if(id==='courtyard'){
      for(let i=0;i<92;i++){
        const a=x+20+i*71%(w-40),b=y+18+i*29%(h-40);
        if(Math.abs(a-room.door)<55||b>730&&b<827)continue;
        box(a,b,3,8,'#327046');box(a-3,b,9,3,i%2?'#ff9866':'#fff7b0');
      }
      continue;
    }
    for(let i=0;i<4;i++){
      box(x+14+i*5,y+14,5,h-28,'#241b4024');
      box(x+14,y+68+i*6,w-28,6,'#241b4015');
    }
    if(id==='office'||id==='library'){
      const office=id==='office';
      rug(office?1240:710,office?240:228,office?160:200,office?100:92,office?'#9e3e48':'#23566a');
      if(office)stamp(c,'crest',1296,268,3);
    }
    if(id==='cafeteria'){
      for(let i=0;i<8;i++)box(810+i*20,630,20,8,i%2?cream:'#da5643');
    }
    if(id==='gym')stamp(c,'crest',316,754,3);
    for(const dx of [30,w-92])beam(x+dx,y+60,55,Math.min(200,h-75));
    if(room.side==='bottom'){
      // Mounted shelves along the far wall leave the center of the room clear.
      for(const a of [x+18,x+w-104]){
        box(a,y+h-51,86,37,ink);box(a+3,y+h-48,80,31,'#693d39');
        for(let i=0;i<12;i++){
          const height=16+(i*7%9);
          box(a+6+i*6,y+h-20-height,5,height,['#fbac54','#e36950','#65bcb4','#d5e3be','#5581ab'][i%5]);
          box(a+6+i*6,y+h-25,5,2,cream);
        }
        box(a+1,y+h-53,84,5,'#dc9553');box(a+2,y+h-19,82,4,'#cf7a41');
        if(id!=='classroom'&&id!=='library')stamp(c,'fern',a+26,y+h-79);
      }
    }
  }
  if(zone==='archive'){
    rug(620,240,360,310,'#73354b');stamp(c,'crest',749,405,6);
    for(const x of [425,1110])beam(x,240,60,380);
  }
  if(zone==='outside'){
    for(let i=0;i<50;i++){
      const x=84+i*29;
      box(x,80,25,12,'#286150');box(x+4,75,18,9,'#579b56');box(x+7,76,7,3,'#afd76c');
    }
  }
  for(const p of props)box(p.x+6,p.y+6,p.w,p.h,'#39204336');
  c.restore();
}

// Details are baked into the zone once, using existing furniture footprints.
export function finishRooms(c,zone,rooms,props){
  const ink='#24253b',brass='#ffcb60',paper='#fff2c8',oak='#8d452e';
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  function lamp(x,y){
    const light=c.createRadialGradient(x,y,3,x,y,59);
    light.addColorStop(0,'#fff59a99');light.addColorStop(1,'#ffad3000');
    r(x-60,y-60,120,120,light);
    r(x-8,y+10,16,5,ink);r(x-5,y+10,10,2,brass);
    r(x-2,y-3,4,14,ink);r(x-1,y-3,2,14,brass);
    for(let i=0;i<5;i++){
      r(x-7-i,y-11+2*i,14+2*i,2,ink);
      r(x-5-i,y-11+2*i,10+2*i,2,i===4?paper:'#26836b');
    }
    r(x-5,y-10,3,6,'#74cf9b');
  }
  function stack(x,y){
    for(let i=0;i<3;i++){
      const a=x+(i%2)*3,b=y-i*6;
      r(a,b,20,7,ink);r(a+1,b+1,18,5,['#c14744','#357e87','#d38134'][i]);
      r(a+4,b+2,15,2,paper);
    }
  }
  c.save();
  for(const {type,x,y,w,h} of props){
    if(type==='desk'||type==='club'){
      r(x+2,y+h-10,w-4,8,oak);r(x+4,y+h-10,w-8,2,'#ffb964');
      for(let i=x+6;i<x+w-20;i+=24)r(i,y+h-6,16,2,'#5b3133');
      if(w>=90){lamp(x+w-14,y+9);stack(x+w-52,y+13);}
      if(w>100){
        r(x+12,y+16,26,20,ink);r(x+14,y+17,22,16,'#326279');
        r(x+16,y+19,18,2,'#79c9be');r(x+16,y+24,11,2,paper);
        r(x+10,y+35,30,4,'#dad9bf');
      }
    }
    if(type==='table'){
      for(let i=0;i<4;i++){
        const a=x+12+i*33;
        r(a,y+h-23,25,13,'#764736');r(a+1,y+h-22,23,10,'#afcfbf');
        r(a+3,y+h-20,10,6,i%2?'#edb248':'#cc5b3a');
        r(a+16,y+h-20,6,6,'#508b43');
        r(a+20,y+h-32,6,10,'#f6efe0');r(a+21,y+h-29,4,5,'#3687b4');
      }
    }
    if(type==='shelf'||type==='books'){
      r(x+2,y-2,w-4,5,'#f5b65a');
      r(x+3,y+3,3,h-8,'#eda458');
      if(x%3===0)stack(x+10,y-5);
      else stamp(c,'fern',x+w-34,y-25);
    }
  }
  for(const room of rooms){
    const {x,y,w,id}=room;
    if(id==='courtyard')continue;
    for(const u of [x+25,x+w-97]){
      r(u,y+19,72,4,oak);
      for(const a of [u,u+60]){
        r(a,y+22,12,35,'#863349');r(a+2,y+22,3,34,'#d66450');
        r(a,y+42,12,3,brass);
      }
    }
    if(room.side==='bottom'){
      for(const u of [x+20,x+w-45]){
        const v=y+room.h-110;
        r(u-2,v-1,30,5,ink);
        for(let i=0;i<7;i++)r(u+2*i,v+4+i*5,26-i*4,5,'#1a4c65');
        r(u,v+4,26,3,brass);
        c.font='900 13px system-ui';c.fillStyle=paper;c.textAlign='center';c.fillText('W',u+13,v+19);
      }
    }
  }
  if(zone==='ground'){
    // Chalk scoreboard and painted free throw lines.
    r(160,642,102,42,ink);r(163,645,96,36,'#194258');
    c.textAlign='center';c.font='bold 10px monospace';c.fillStyle=paper;c.fillText('HOME   GUEST',211,657);
    c.fillStyle=brass;c.font='bold 17px monospace';c.fillText('24   18',211,675);
    c.strokeStyle='#ffedbd';c.lineWidth=3;
    for(const [x,start] of [[186,-.5],[501,.5]]){
      c.beginPath();c.arc(x,780,58,start*Math.PI,(start+1)*Math.PI);c.stroke();
    }
    for(let i=0;i<4;i++){
      const a=1172+i*100;
      r(a,728,76,8,'#3b7551');r(a+5,722,63,9,'#599946');
      for(let j=0;j<7;j++)r(a+8+j*9,721+j%3*3,5,5,j%2?'#fff4ba':'#fa8261');
    }
  }
  c.restore();
}
