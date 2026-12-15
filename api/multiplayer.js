import pg from 'pg';
import {randomInt} from 'node:crypto';
import {snowDay,slimeSlinger} from '../lib/multiplayer/individual.js';

let pool;
const error=(status,message)=>({status,payload:{error:message}});

// Serialize updates for each code across Vercel instances. Reuse the synchronous
// room rules on the locked row and persist only the changes they produce.
async function dispatch(client,input){
  const creating=input.action==='create';
  let row=null;
  if(!creating || input.repeat){
    if(typeof input.code!=='string'||!/^\d{6}$/.test(input.code))return error(400,'Enter a six-digit code.');
    const {rows}=await client.query('SELECT state FROM public.preview_rooms WHERE code=$1 AND expires_at>now() FOR UPDATE',[input.code]);
    if(!rows.length)return error(404,'Room expired or not found.');
    row=JSON.parse(rows[0].state);
  }
  const game=creating?input.game:JSON.parse(row.state).game;
  const adapter=[snowDay,slimeSlinger].find(item=>item.id===game);
  if(!adapter)return error(400,'Select a classroom game.');
  let pending;
  const db={prepare(query){return {bind(...args){return {
    first:()=>row && {...row},
    run(){
      if(query.startsWith('INSERT'))pending={state:args[1],bank:args[3]};
      else if(query.startsWith('UPDATE') && (pending||row).state===args[3])pending={...row,state:args[0]};
      else return {meta:{changes:0}};
      return {meta:{changes:1}};
    }
  }}}}};
  const createCode=creating?String(randomInt(100000,1000000)):null;
  const {status,payload}=adapter.handle({db,input,createCode});
  if(pending && creating){
    await client.query('DELETE FROM public.preview_rooms WHERE expires_at<=now()');
    await client.query('INSERT INTO public.preview_rooms(code,state) VALUES($1,$2)',[createCode,JSON.stringify(pending)]);
  }else if(pending){
    await client.query('UPDATE public.preview_rooms SET state=$2 WHERE code=$1',[input.code,JSON.stringify(pending)]);
  }
  const state=payload.state;
  if(state){
    state.canStart=state.phase==='lobby' && adapter.canStart(state);
    if(state.phase==='lobby' && state.player && !input.insideGame)state.phase='preparing';
  }
  return {status,payload:{...payload,game:adapter.title,gamePath:adapter.gamePath,credentialNamespace:'individual'}};
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
  if(!req.headers['content-type']?.startsWith('application/json') || !req.body?.action || JSON.stringify(req.body).length>250000)return res.status(400).json({error:'Invalid request.'});
  const connectionString=process.env.SLIME_PREVIEW_DATABASE_URL;
  if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='preview/slime-classroom-neon'||!connectionString)return res.status(503).json({error:'Preview database is disconnected.'});
  if(!pool){pool=new pg.Pool({connectionString,max:4,idleTimeoutMillis:5000,connectionTimeoutMillis:5000,statement_timeout:5000});
  pool.on('error',()=>console.warn('Idle preview connection closed'));}
  for(let attempt=0;attempt<3;attempt++){
    let client;
    try{
      client=await pool.connect();
      await client.query('BEGIN');
      const result=await dispatch(client,req.body);
      await client.query('COMMIT');
      return res.status(result.status).json(result.payload);
    }catch(err){
      if(client)await client.query('ROLLBACK').catch(()=>{});
      if(err.code==='23505' && attempt<2)continue;
      console.error('Preview transaction failed',err.code||err.name);
      return res.status(503).json({error:'Could not reach the preview room. Please retry.'});
    }finally{client?.release();}
  }
}
