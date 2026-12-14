// Local comparison. No storage or network calls. Repeat in reverse order to
// expose changes in browser scheduling that depend on time since navigation.
export function compareFrames(run,reset,status){
  const reverse=new URLSearchParams(location.search).has('reverse');
  const labels=reverse?['Light','Empty','Full']:['Full','Empty','Light'];
  let phase=0,start=null,previous,work=[],gaps=[],results=[];
  const percentile=a=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1].toFixed(1);
  const note=document.createElement('div');
  note.className='bench-note';
  document.body.append(note);
  function show(){
    note.textContent=[...results,labels[phase]?labels[phase]+' · measuring…':'Finished · no save changes'].join(' | ');
  }
  document.addEventListener('visibilitychange',()=>{start=null;work=[];gaps=[];});
  function frame(t){
    if(document.hidden){requestAnimationFrame(frame);return;}
    const mode=labels[phase];
    if(start===null){
      start=previous=t;show();
      document.body.classList.toggle('control',mode==='Empty');
      if(mode!=='Empty')reset(mode==='Light');
    }else gaps.push(t-previous);
    previous=t;
    const begin=performance.now();
    if(mode!=='Empty')run(t,t-start<2000?'right':'left');
    work.push(performance.now()-begin);
    if(t-start>=4000){
      const rate=(1000*gaps.length/(t-start)).toFixed(1);
      results.push(mode+' '+rate+' FPS, p95 gap '+percentile(gaps)+' ms, JS '+percentile(work)+' ms');
      phase++;start=null;work=[];gaps=[];
      if(phase===labels.length){
        document.body.classList.remove('control');show();
        status.textContent=results.join(' | ');
        return;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
