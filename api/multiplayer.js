import {openRoomDatabase} from '../lib/multiplayer/database/sqlite.js';
import {createLobby} from '../lib/multiplayer/lobby.js';
import {slimeSlinger,snowDay} from '../lib/multiplayer/individual.js';

const lobby=createLobby([slimeSlinger,snowDay]);
let db;
export default async function handler(req,res){
  if(process.env.VERCEL_ENV!=='preview'||req.method!=='POST')return res.status(404).end();
  const url='https://'+req.headers.host+'/api/multiplayer';
  const request=new Request(url,{method:'POST',headers:{origin:req.headers.origin||''},
    body:typeof req.body==='string'?req.body:JSON.stringify(req.body)});
  if(!db)db=openRoomDatabase('/tmp/preview-rooms.sqlite');
  if(req.body?.action==='create')db.expire(Date.now());
  const response=await lobby(request,db,null,{reviewEnabled:true});
  res.setHeader('Cache-Control','no-store');
  return res.status(response.status).json(await response.json());
}
