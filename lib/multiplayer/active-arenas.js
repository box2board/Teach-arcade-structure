import {channel} from 'node:diagnostics_channel';
const timing=channel('teacharcade.arena.advance');

// One process owns the exclusively locked SQLite file. The parent supplies
// engine selection and round completion. Transport never advances the clock.
export function createActiveArenas({select,initialize,checkpoint,complete,clock=Date.now}){
  const rooms=new Map();
  function start(room,revision){
    const engine=select(room);
    if(!engine || rooms.has(room.code))return rooms.get(room.code);
    initialize?.(room);
    const rates=new Map(), listeners=new Set();
    let lastSave=clock(),lastBroadcast=0,dirty=true,publicState;
    let savedEvents=engine.checkpointKey(room.miniState);
    const entry={
      room,revision:Math.max(revision+1,lastSave),listeners,
      snapshot(now){
        if(dirty){publicState=engine.snapshot(room.miniState,now);dirty=false;}
        return publicState;
      },
      control(member,packet,now){
        if(!member || member.qualified<2 || !packet || JSON.stringify(packet).length>512 || now>=room.deadline)return false;
        const last=rates.get(member.id);
        if(last && now-last.start<1000 && last.count>=35)return false;
        rates.set(member.id,last && now-last.start<1000?{start:last.start,count:last.count+1}:{start:now,count:1});
        const result=engine.input(room.miniState,member.lobbyId,{...packet,lease:true},now,true);
        if(!result.accepted)return false;
        room.miniState=result.state;
        dirty=true;
        entry.revision++;
        return true;
      }
    };
    const timer=setInterval(()=>{
      const now=clock();
      const started=timing.hasSubscribers && performance.now();
      room.miniState=engine.advance(room.miniState,Math.min(now,room.deadline),true);
      if(started!==false)timing.publish(performance.now()-started);
      dirty=true;
      if(engine.finished(room.miniState)||now>=room.deadline){
        complete(room,now);
        checkpoint(room,++entry.revision,now);
        clearInterval(timer);
        rooms.delete(room.code);
        for(const listener of listeners)listener(null);
        return;
      }
      const events=engine.checkpointKey(room.miniState);
      if(now-lastSave>=1000 || events!==savedEvents){
        checkpoint(room,++entry.revision,now);
        savedEvents=events;lastSave=now;
      }
      if(listeners.size && now-lastBroadcast>=48){
        lastBroadcast=now;
        const line=JSON.stringify({now,revision:entry.revision,minigame:entry.snapshot(now)})+'\n';
        for(const listener of listeners)listener(line);
      }
    },1000/30);
    timer.unref();
    rooms.set(room.code,entry);
    return entry;
  }
  return {get:code=>rooms.get(code),start};
}
