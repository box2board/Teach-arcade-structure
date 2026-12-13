import {WebSocketServer} from 'ws';

export function attachArenaSockets(server,rooms){
  const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    const scheme=req.headers['x-forwarded-proto']==='https'?'https':'http';
    const sameOrigin=req.headers.origin===scheme+'://'+req.headers.host;
    // The preview web proxy serves HTTPS but does not forward upgrades.
    const reviewOrigin=process.env.MIDWAY_REVIEW==='true' &&
      scheme==='https' && req.headers.origin==='https://preview.teacharcade.com' &&
      req.headers.host==='flagship-scale-40-review-review.up.railway.app';
    if(req.url!=='/api/arena-live'||!(sameOrigin||reviewOrigin)){
      socket.destroy();return;
    }
    sockets.handleUpgrade(req,socket,head,ws=>{
      let active,member,listener;
      const timer=setTimeout(()=>ws.close(1008),3000);
      ws.on('error',()=>ws.terminate());
      ws.on('close',()=>{clearTimeout(timer);active?.listeners.delete(listener);});
      ws.on('message',raw=>{
        let msg;
        try{msg=JSON.parse(raw);}catch{return ws.close(1008);}
        if(!msg || typeof msg!=='object')return ws.close(1008);
        if(!active){
          active=rooms.get(msg.code);
          if(msg.action!=='subscribe'||!active||msg.since!==active.room.since||
            typeof msg.token!=='string'||active.listeners.size>=160)return ws.close(1008);
          member=active.room.players.find(p=>p.id===msg.token);
          if(!member && msg.token!==active.room.host)return ws.close(1008);
          clearTimeout(timer);
          listener=line=>{
            if(line===null)ws.close();
            else if(ws.bufferedAmount<65536)ws.send(line);
          };
          active.listeners.add(listener);
          return;
        }
        if(msg.action==='input' && active.control(member,msg.packet,Date.now()))return;
        ws.close(1008);
      });
    });
  });
}
