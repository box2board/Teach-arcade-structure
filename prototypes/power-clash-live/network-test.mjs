import {chromium} from 'playwright-core'
import c from '@sparticuz/chromium'
import fs from 'node:fs'
const sets=JSON.parse(fs.readFileSync('server.mjs','utf8').split('const sets=')[1].split(';\n')[0])
const start=Date.now(),browsers=[],log=(...a)=>console.log(Math.round((Date.now()-start)/1000),...a)
async function open(i){
 const b=await chromium.launch({args:['--disable-gpu','--disable-dev-shm-usage','--no-sandbox','--disable-breakpad'],executablePath:await c.executablePath()});browsers.push(b)
 const p=await b.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(15000)
 p.on('pageerror',e=>log('err',i,e.message));p.on('websocket',w=>{log('socket',i);w.on('close',()=>log('closed',i))})
 const cd=await p.context().newCDPSession(p);await cd.send('Emulation.setCPUThrottlingRate',{rate:3})
 if(process.argv[3]==='block')await p.routeWebSocket('**/api/duel',ws=>ws.close({code:1008,reason:'blocked'}))
 if(process.argv[3]==='slow')await p.addInitScript(()=>{
 const WS=WebSocket
 window.WebSocket=class extends WS{
 send(data){setTimeout(()=>{if(this.readyState===1)super.send(data)},40)}
 set onmessage(fn){super.onmessage=e=>setTimeout(()=>fn(e),40)}
 }
 })
 p.on('response',r=>{if(r.status()>=400)log('http',r.status())})
 await p.goto(process.argv[2]);await p.waitForFunction(()=>loaded)
 await p.evaluate(()=>{
 window.framesLog=[];window.pressLog=[];const draw=paint;paint=function(){draw();if(phase==='fight')framesLog.push([Date.now(),...players.map(x=>x.x)])}
 addEventListener('keydown',e=>{if(phase==='fight')pressLog.push([Date.now(),e.key])},true)
 });log('loaded',i);return p
}
try{
const pp=await Promise.all([open(0),open(1)]),[a,b]=pp,both=f=>Promise.all(pp.map(f))
await a.locator('#stages button').nth(1).click()
await b.locator('#cast button').nth(1).click()
await a.click('#confirm');await a.selectOption('#lives','5');await a.click('#start');await b.click('#join')
await b.fill('#pin',await a.innerText('#pinCode'));await b.click('#enter')
for(let r=1;r<=Number(process.argv[4]||10);r++){
 await both(p=>p.click('#ready'))
 for(let j=0;j<3;j++)await both(async(p,k)=>{
 await p.waitForFunction(j=>stateNow?.phase==='quiz'&&stateNow.players[seat-1].idx===j,j)
 let title=await p.innerText('#modal h2'),v=sets[0].qs.find(x=>x.q===title).correct
 await p.locator('.choices button').nth(k===r%2?(v+1)%4:v).click()
 })
 await both(p=>p.waitForFunction(()=>phase==='fight'));log('fight',r,await both(p=>p.evaluate(()=>transport)))
 for(let t=0;t<4;t++){
 await both(async(p,k)=>{let key=(k===0)===(t%2===0)?'d':'a';await p.keyboard.down(key);await p.waitForTimeout(220);await p.keyboard.up(key)})
 await a.waitForTimeout(700)
 }
 await both(async(p,k)=>{let key=k?'a':'d';await p.keyboard.down(key);await p.waitForTimeout(700);await p.keyboard.up(key)})
 for(let j=0;j<18;j++){
 const p=pp[(j+r+1)%2];await p.keyboard.press(j%4===3?'g':'f');await p.waitForTimeout(680);if(process.argv[3]==='cut'&&j===4&&r===1)await a.evaluate(()=>socket.close())
 if(await a.evaluate(()=>phase!=='fight'))break
 if(j%4===3)await both(async(p,k)=>{const key=await p.evaluate(()=>players[seat-1].x<players[2-seat].x?'d':'a');await p.keyboard.down(key);await p.waitForTimeout(230);await p.keyboard.up(key)})
 }
 await both(p=>p.waitForFunction(()=>['result','final'].includes(stateNow.phase),null,{timeout:42000}))
 const data=await both(p=>p.evaluate(()=>{const data={framesLog,pressLog,result:[stateNow.round,stateNow.winner,stateNow.effects.hits,stateNow.players.map(x=>[x.hp,x.lives])],title:document.querySelector('#modal h2').innerText};window.framesLog=[];window.pressLog=[];return data}))
 fs.writeFileSync('round'+r+'.json',JSON.stringify(data));log('result',r,JSON.stringify(data.map(x=>[x.result,x.title,x.framesLog.length])))
 if(Date.now()-start>330000)break
}
}finally{await Promise.all(browsers.map(b=>b.close()))}
