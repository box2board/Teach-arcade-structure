const key='arcade-pass.report.1';
const clock=ms=>{const n=Math.ceil(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
const percent=r=>r.answers?Math.round(100*r.correct/r.answers)+'%':'N/A';
export function createReport(storage,balance,now=Date.now){
 let data={start:null,credit:balance,earned:0,sets:[],games:[],active:null};
 try{
  const d=JSON.parse(storage.getItem(key));
  if(d&&Array.isArray(d.sets)&&Array.isArray(d.games)&&[...d.sets,...d.games].every(r=>r&&typeof r.title==='string'))data=d;
 }catch{}
 function save(){try{storage.setItem(key,JSON.stringify(data))}catch{}}
 function finish(left){
  if(!data.active)return;
  const row=data.games.find(g=>g.id===data.active.id);
  if(row)row.used+=Math.max(0,data.active.before-left);
  data.active=null;save();
 }
 finish(balance);
 return {
  get available(){return !!(data.sets.length||data.games.length)},
  answer(set,correct,first,complete,reward){
   data.start??=now();
   let row=data.sets.find(s=>s.id===set.id);
   if(!row){row={id:set.id,title:set.title,answers:0,correct:0,started:0,completed:0};data.sets.push(row)}
   row.answers++;if(correct)row.correct++;if(first)row.started++;if(complete)row.completed++;
   data.earned+=reward;save();
  },
  play(game,before){
   if(data.active)return;
   data.start??=now();
   let row=data.games.find(g=>g.id===game.id);
   if(!row){row={id:game.id,title:game.title,used:0,plays:0};data.games.push(row)}
   row.plays++;data.active={id:game.id,before};save();
  },
  finish,
  summary(left){
   const total=k=>data.sets.reduce((n,r)=>n+r[k],0);
   const answers=total('answers'),correct=total('correct');
   const used=data.games.reduce((n,g)=>n+g.used,0);
   const groups=[
    ['Learning',[['Correct responses',correct+' of '+answers+'  /  '+percent({answers,correct})],['Challenges completed',total('completed')+' of '+total('started')]]],
    ['Play time',[...(data.credit?[['Starting credit',clock(data.credit)]]:[]),['Earned',clock(data.earned)],['Used',clock(Math.floor(used/1000)*1000)],['Remaining',clock(left)]]],
    ['Question sets',data.sets.map(s=>[s.title,s.correct+' of '+s.answers+' correct  /  '+percent(s)])],
    ['Games played',data.games.map(g=>[g.title,g.plays+' launch'+(g.plays===1?'':'es')+'  /  '+clock(Math.floor(g.used/1000)*1000)])]
   ];
   return {groups:groups.filter(g=>g[1].length),start:new Date(data.start).toLocaleString('en-US'),end:new Date(now()).toLocaleString('en-US')};
  }
 };
}
const note='Accuracy includes every submitted answer, including retries. This student-generated report covers activity in this tab only.';
export function pdf(PDF,summary,name){
 const d=new PDF({unit:'pt',format:'letter',compress:true});
 const navy='#17243b',green='#116753';
 function write(t,x,y,size=11,bold=false,color=navy,align='left'){
  d.setFont('helvetica',bold?'bold':'normal');d.setFontSize(size);d.setTextColor(color);d.text(t,x,y,{align});
 }
 let y;
 function header(){
  d.setFillColor(navy);d.rect(0,0,612,85,'F');
  write('TEACH ARCADE     /     ARCADE PASS',40,28,10,true,'#95efd1');
  write('Learning and play report',40,61,23,true,'#ffffff');y=110;
 }
 header();
 write('Student',40,y,11,true);
 const label=name.trim()||'________________________________';
 if(/[^\x20-\xff]/.test(label)){
  const c=document.createElement('canvas');c.width=1400;c.height=60;
  const ctx=c.getContext('2d');ctx.font='36px sans-serif';ctx.fillStyle=navy;ctx.fillText(label,0,42,1390);
  d.addImage(c.toDataURL(),'PNG',100,y-13,420,18);
 }else{
  d.setFontSize(12);write(label,100,y,Math.min(12,5350/Math.max(1,d.getTextWidth(label))));
 }
 write('Started '+summary.start+'     /     Generated '+summary.end,40,y+23,10,false,'#526277');y+=46;
 for(const [title,rows] of summary.groups){
  function head(){d.setFillColor('#e5f5ef');d.rect(40,y,532,26,'F');write(title,50,y+18,12,true,green);y+=26}
  if(y>660){d.addPage();header()}head();
  for(const [key,val] of rows){
   d.setFont('helvetica','normal');d.setFontSize(11);
   const lines=d.splitTextToSize(key.replace(/[–—]/g,'-'),320);
   const h=16+14*lines.length;
   if(y+h>728){d.addPage();header();head()}
   write(lines,50,y+18);write(val,562,y+18,11,true,navy,'right');
   y+=h;d.setDrawColor('#d8e1e8');d.line(40,y,572,y);
  }
  y+=12;
 }
 if(y>695){d.addPage();header()}
 d.setFontSize(10);write(d.splitTextToSize(note,520),40,y+10,10,false,'#526277');
 const pages=d.getNumberOfPages();
 for(let i=1;i<=pages;i++){d.setPage(i);write('teacharcade.com',40,760,10,false,green);write(i+' / '+pages,572,760,10,false,navy,'right')}
 return d;
}
export function mountReport(log,bank){
 const el=id=>document.getElementById(id),dialog=el('report'),download=el('download');
 let summary;
 function show(expired=false){
  summary=log.summary(bank.remaining);
  el('report-title').textContent=expired?'Time’s up! Your Arcade Pass report':'Arcade Pass report';
  el('report-details').replaceChildren();
  for(const [title,rows] of summary.groups){
   const heading=document.createElement('h3');heading.textContent=title;el('report-details').append(heading);
   for(const [label,value] of rows){
    const row=document.createElement('div'),strong=document.createElement('strong');
    row.append(label);strong.textContent=value;row.append(strong);el('report-details').append(row);
   }
  }
  el('report-note').textContent=note;el('report-error').hidden=true;
  dialog.showModal();dialog.scrollTop=0;
 }
 el('view-report').onclick=()=>show();
 el('report-close').onclick=el('report-back').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{el('student').value=''});
 download.onclick=async()=>{
  download.disabled=true;el('report-error').hidden=true;
  const name=el('student').value,report=summary;
  try{
   if(!window.jspdf?.jsPDF)await new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='/assets/vendor/jspdf-2.5.2.umd.min.js';
    script.onload=resolve;script.onerror=reject;document.head.append(script);
   });
   pdf(window.jspdf.jsPDF,report,name).save('Arcade-Pass-'+new Date().toISOString().slice(0,10)+'.pdf');
  }catch{el('report-error').hidden=false}finally{download.disabled=false}
 };
 return show;
}
