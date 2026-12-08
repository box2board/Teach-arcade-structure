import * as engine from '../../multiplayer/mini-games/multiplayer/magnet-mayhem/engine.js';
import { characters } from '../../multiplayer/lib/characters.js';
const params = new URLSearchParams(location.search);
const view = params.get('view') || 'phaser';
const observer = params.has('spectator');
const arena = document.querySelector('#arena');
const finish = document.querySelector('#finish');
const role = document.querySelector('#role');
const roleParams = new URLSearchParams(params);
if(observer)roleParams.delete('spectator'); else roleParams.set('spectator','1');
role.href = '?' + roleParams;
role.textContent = observer ? 'Player view' : 'Spectator view';
document.querySelector('#restart').onclick = () => location.reload();
document.querySelector('a[href="?view='+(['both','canvas'].includes(view)?view:'phaser')+'"]').setAttribute('aria-current','page');
if(view==='both'){
  finish.textContent='Click inside a game to steer it. Each pane runs its own round. Use a single view for timing comparisons.';
  arena.id='pair';
  for(const renderer of ['canvas','phaser']){
    const pane=document.createElement('iframe');
    pane.title=renderer+' fairground';
    const child=new URLSearchParams(params);
    child.set('view',renderer); child.set('embedded','1');
    pane.src='?'+child;
    arena.append(pane);
  }
}else{
  if(params.has('embedded')) {
    document.querySelector('main>p').textContent=view==='canvas'?'Original Canvas':'Phaser';
    document.querySelector('h1').hidden=true;document.querySelector('nav').hidden=true;
  }
  const client=view==='canvas'?await import('../../multiplayer/mini-games/multiplayer/magnet-mayhem/client.js'):await import('./phaser-client.js');
  const roster=Array.from({length:30},(_,i)=>({id:String(i),name:i?'Player '+(i+1):'You',team:i%4,characterId:characters[i%characters.length].id}));
  const state=engine.create({players:roster,seed:17,now:0});
  let started=null, nextStep=0;
  const context=()=>({playerId:observer?null:'0',canPlay:!observer,snapshot:structuredClone(engine.snapshot(state))});
  // Wait for an actual drawn scene before starting the shared round clock.
  const game=client.mount({container:arena,initial:context(),onFrame(t,pose){
    started??=performance.now();
    window.dispatchEvent(new CustomEvent('pilot-frame',{detail:{t,x:pose.x,y:pose.y}}));
  }});
  const timer=setInterval(()=>{
    if(started===null)return;
    const elapsed=performance.now()-started;
    // Browsers may delay a timer. Apply bot inputs at the same simulation times
    // in both panes, including when several scheduled updates must catch up.
    while(nextStep<=elapsed && !engine.finished(state)){
      engine.advance(state,nextStep,true);
      if(nextStep%800===0){
        const tick=nextStep/800;
        for(let i=1;i<roster.length;i++){
          const angle=i*2.1+tick*.6;
          engine.input(state,String(i),{seq:tick,x:Math.cos(angle),y:Math.sin(angle),attract:i%2===0},nextStep,true);
        }
      }
      nextStep+=100;
    }
    const packet=game.input();
    if(packet){
      const result=engine.input(state,'0',packet,elapsed,true);
      window.dispatchEvent(new CustomEvent('pilot-input',{detail:{packet,accepted:result.accepted}}));
    }
    game.update(context());
    if(engine.finished(state)){
      clearInterval(timer);
      finish.textContent='Round complete · '+state.magnets[0].score+' tickets for Player 1 · '+state.gates+' rings scored.';
    }
  },game.pollInterval);
  window.addEventListener('pagehide',()=>{clearInterval(timer);game.destroy();},{once:true});
}
