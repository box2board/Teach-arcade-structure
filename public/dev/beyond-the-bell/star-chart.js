export const CHART_TITLE='The Missing Star Chart';
export const CHART_CLUES={
  log:'The Skywatch log lists three trials. A was the Moon, B was the North Star, and C was Orion. The chart for the final observation is missing.',
  plate:'The telescope plate reads “Westwood Astronomy Club · 1958.” Beside the engraved star is a smaller note: “Final observation: C.”'
};

export const CHART_TARGETS=[
  {id:'moon',name:'Moon'},
  {id:'north-star',name:'North Star'},
  {id:'orion',name:'Orion'}
];

export function initStarChart(saved){
  const log=saved?.log===true,plate=saved?.plate===true;
  return {seen:saved?.seen===true,log,plate,restored:log&&plate&&saved?.restored===true};
}

export function recordChartClue(chart,spot,choice){
  if(spot==='library-bookshelf'&&choice==='sky'&&!chart.log)return {...chart,log:true};
  if(spot==='lens-bench'&&choice==='convex'&&!chart.plate)return {...chart,plate:true};
  return chart;
}

export function chartObjective(chart){
  if(chart.restored)return 'The restored Orion chart is on display in the science lab.';
  if(!chart.log&&!chart.plate)return 'Read the Skywatch log in the library and inspect the lens workbench in the science lab.';
  if(!chart.log)return 'Find the Skywatch log on the Westwood bookshelf in the library.';
  if(!chart.plate)return 'Read the telescope plate at the lens workbench upstairs in the science lab.';
  return 'Use both clues to restore the chart at the observatory display upstairs.';
}

export function restoreChart(chart,target){
  if(chart.restored||!chart.log||!chart.plate||!CHART_TARGETS.some(entry=>entry.id===target))return chart;
  return target==='orion'?{...chart,restored:true}:chart;
}

// Illustrative star placement for the restored classroom display.
const stars=[[24,21],[73,16],[39,47],[50,51],[61,55],[28,82],[72,85]];
const segments=[[0,2],[1,4],[2,3],[3,4],[2,5],[4,6]];

export function paintStarChart(ctx,x,y,width,height,revealed,{label=true}={}){
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle='#5c755f';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#152941';ctx.fillRect(3,3,width-6,height-6);
  if(revealed){
    const px=i=>stars[i][0]*width/100,py=i=>stars[i][1]*height*.008;
    ctx.strokeStyle='#87a7bb';
    ctx.lineWidth=Math.max(1,width/180);
    ctx.beginPath();
    for(const [a,b] of segments){ctx.moveTo(px(a),py(a));ctx.lineTo(px(b),py(b));}
    ctx.stroke();
    ctx.fillStyle='#ffe4a8';
    for(let i=0;i<stars.length;i++){
      ctx.beginPath();ctx.arc(px(i),py(i),Math.max(1,width/88),0,Math.PI*2);ctx.fill();
    }
  }
  if(label){
    ctx.fillStyle='#f7dfa7';
    ctx.font='700 '+Math.max(9,Math.round(width*.045))+'px system-ui';
    ctx.textAlign='center';
    ctx.fillText(revealed?'ORION · WESTWOOD SKY WATCH':'MISSING CHART',width/2,height*.91);
  }
  ctx.restore();
}
