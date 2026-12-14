// Westwood sprite layers. The same head is used for the map and ID card.
export const styles=['Sweep','Curls','Bob','Ponytail','Cap'];
const face=[
 '....########....',
 '..##hhhhhhhh##..',
 '.#hhhhhhhhhhhh#.',
 '.#hhhhhhhhhhhh#.',
 '#hhhhhhhhhhhhhh#',
 '#hhhhhhhhhhhhhh#',
 '#hhhsssssssshhh#',
 '.#hhsssssssshh#.',
 '.#hssssssssssh#.',
 '#dsseesssseessd#',
 '#dssEessssEessd#',
 '.#ds##ssss##sd#.',
 '..#sbbssssbbs#..',
 '...#sssmmsss#...',
 '....#dssssd#....',
 '.....######.....'
];
const profile=[
 '....########....','..##hhhhhhhh##..','.#hhhhhhhhhhhh#.',
 '.#hhhhhhhhhhhh#.','#hhhhhhhhhhhhhh#','#hhhhhhhhhhhhhh#',
 '#hhhhhhhssssssh#','#hhhhhhsssssssh#','#hhhhhhsssssss#.',
 '#hhhddhsssssee#.','.#hhsdhsssssEe#.', '.#hhdsssssss##s#',
 '..#hdsssbbssss#.','...##sssssssm#..','.....#dddddd#...',
 '......######....'
];
const haircuts=[
 ['...........##...','....##hhhhlhh#..','..#hhllllhhhh#..','..hlllhhhhhhhhhh','..hhhhhhhhhhhhhh','..hhhhhhhhhhdhhh','...hhhhhhd...hh.','...hhhd.........','...hd...........'],
 ['..##..####.###..','.#hl##lhhh#hlh#.','#hlhhhhlhhhhhh#.', '#hhhlhhhhhllhhh#','.#hhhhhllhhhhhh#','#hlhhhhhhhhhhlh#','#hhhhdhhhhdhhhd#','.#hd..dhd...hd#.'],
 ['................','................','....hllllhhh....','..hllhhhhhhllh..','................','................','..hhhhhhhhhhhh..','..hd...hd...hd..'],
 ['......####......','...##hhhhhh##...','..hhlllhhhhhhh..','..hllhhhhhhllh..','..hhhhhhhhhhhh..','..hhhhhdhhhhhh..','..hhhd....dhhh..'],
 ['.....#yyyy#.....','....#aaaaaa#....','..#aaaaawaaaa#..','..#aaaawwwaaa#..','.#aaaaaawaaaaa#.','.#yyyyyyyyyyyy#.','#aaaaaaaaaaaaaa#','..dddddddddddd..']
];
export function head(c,q,dir,shade){
  const side=dir==='left'||dir==='right',back=dir==='up';
  const colors={'#':'#241f35',h:q.hair,l:shade(q.hair,1.55),d:shade(q.skin,.74),s:q.skin,
    b:shade(q.skin,.86),m:'#793e42',e:'#392b3b',E:'#fff8d8',w:'#fff9de',a:'#be3c40',y:'#ffb438'};
  const paint=(rows,x=4,y=0)=>rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      let ch=row[i];
      if(ch==='.')continue;
      if(back&&rows===face&&ch!=='#')ch='h';
      c.fillStyle=colors[ch];c.fillRect(x+i,y+j,1,1);
    }
  });
  if(q.style===3)paint(['.####.','#lhhh#','#hhhhh','#hhhh#','#hhh#.','#hh#..','.hh#..','..#...'],0,2);
  paint(side?profile:face);
  if(back&&q.style===4){
    paint(haircuts[4].slice(0,6));paint(['...aaaa##aaaa...','...aa######aa...'],4,6);
  }else if(!back)paint(haircuts[q.style]);
  else paint(['...llllllll.....','..ll............'],4,3);
  if(q.style===2){
    const lock=['#lh#','#hh#','#hh#','#hh#','#hh#','#hh#','#hh#','###.'];
    paint(lock,3,7);if(!side)paint(lock,17,7);
  }
  if(q.style===4&&side)paint(['#aaaa#','#####.'],17,5);
  if(q.style===3)paint(['yy','aa'],4,5);
}
