// Run in a browser module on the preview origin, e.g. via Playwright evaluate.
// Exercise the same lazy-loaded host and destroy/remount lifecycle Midway uses.
export async function verifyRoom() {
  const {createMiniGameHost}=await import(location.origin+'/multiplayer/lib/minigame-host.js');
  const engine=await import(location.origin+'/multiplayer/mini-games/multiplayer/magnet-mayhem/engine.js');
  const players=Array.from({length:30},(_,i)=>({id:String(i),name:'Student '+i,team:i%4}));
  const state=engine.create({players,now:0,seed:17});
  const container=document.createElement('div');
  document.body.append(container);
  const host=createMiniGameHost({now:performance.now.bind(performance)});
  const context=play=>({snapshot:structuredClone(engine.snapshot(state)),playerId:play?'0':undefined,canPlay:play});
  const check=(pass,msg)=>{if(!pass)throw Error(msg);};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const canvas=()=>container.firstElementChild?.shadowRoot?.querySelector('canvas');
  try{
    for(const play of [true,false]){
      await host.mount(engine.id,container,context(play));
      for(let i=0;i<200 && !canvas()?.dataset.backend;i++)await wait(20);
      check(canvas()?.dataset.backend,'Phaser failed to mount');
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight'}));
      const packet=host.input();
      if(play){
        check(packet?.x===1 && engine.input(state,'0',packet,0,true).accepted,'steering');
        engine.advance(state,200,true);
        host.update(context(true));
        check(host.input()===null,'duplicate acknowledged steering');
      }else check(packet===null,'spectator input');
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowRight'}));
      host.destroy();
      await wait(80);
      check(!container.children.length,'mount cleanup');
    }
    return {players:players.length,x:state.magnets[0].x};
  }finally{host.destroy();container.remove();}
}
