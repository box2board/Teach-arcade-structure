import {chromium} from 'playwright-core'
import c from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const sets=JSON.parse(fs.readFileSync('server.mjs','utf8').split('const sets=')[1].split(';\n')[0])
const bs=[],url=process.argv[2],errors=[]
async function page(){
 const b=await chromium.launch({args:['--disable-gpu','--disable-dev-shm-usage','--no-sandbox','--disable-breakpad'],executablePath:await c.executablePath()});bs.push(b)
 const p=await b.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(6000)
 p.on('pageerror',e=>{if(!errors.length)console.log(e.message);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
 await p.goto(url);await p.waitForFunction(()=>loaded);return p
}
try{
const pages=await Promise.all([page(),page()]),[a,b]=pages
const both=f=>Promise.all(pages.map(f))
for(let j of (process.argv[3]||'1').split('').map(Number)){
 if(j!==Number((process.argv[3]||'1')[0]))await both(async p=>{await p.reload();await p.waitForFunction(()=>loaded)})
 await a.locator('#stages button').nth(j%5).click()
 await both(async(p,i)=>p.locator('#cast button').nth((j*2+i)%12).click())
 await a.click('#confirm');await a.click('#start');await b.click('#join')
 const code=await a.innerText('#pinCode');await b.fill('#pin',code);await b.click('#enter')
 await both(p=>p.click('#ready'))
 for(let i=0;i<3;i++){
 await both(async(p,k)=>{
 await p.waitForFunction(i=>stateNow?.phase==='quiz'&&stateNow.players[seat-1].idx===i,i)
 const title=await p.innerText('#modal h2'),v=sets[0].qs.find(x=>x.q===title).correct
 await p.locator('.choices button').nth(k?(v+1)%4:v).click()
 })
 }
 await both(p=>p.waitForFunction(()=>phase==='count'))
 const perks=await both(p=>p.evaluate(()=>[stage,hero,opponent,...players.map(x=>[x.score,x.shield,x.boost])]))
 assert.deepEqual(perks[0],perks[1]);assert.deepEqual(perks[0],[j%5,j*2,j*2+1,[3,10,true],[0,0,false]])
 await both(p=>p.waitForFunction(()=>phase==='fight'))
 await a.keyboard.down('d');await b.keyboard.down('a')
 await both(p=>p.waitForFunction(()=>players[1].x-players[0].x<74))
 await a.keyboard.up('d');await b.keyboard.up('a')
 await a.keyboard.press('f');await both(p=>p.waitForFunction(()=>players[1].hp===87))
 await b.waitForTimeout(340);await b.keyboard.press('g');await both(p=>p.waitForFunction(()=>players[0].hp===98))
 if(!process.argv[4])await b.keyboard.down('d')
 await both(p=>p.waitForFunction(()=>stateNow.phase==='result',null,{timeout:35000}))
 await b.keyboard.up('d')
 const res=await both(p=>p.evaluate(()=>[stateNow.winner,stateNow.effects.out,stateNow.effects.hits,...stateNow.players.map(x=>[x.hp,x.lives])]))
 assert.deepEqual(res[0],res[1]);assert.equal(res[0][0],1);assert.equal(res[0][4][1],2)
 console.log('PASS',j,JSON.stringify(res[0]),await both(p=>p.innerText('#modal h2')))
}
assert.equal(errors.length,0)
}finally{await Promise.all(bs.map(b=>b.close()))}
