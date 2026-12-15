import {chromium} from 'playwright-core';
import binary from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const bank=JSON.parse(fs.readFileSync('sets.json'))[2].qs;
const launch=()=>chromium.launch({args:['--disable-gpu','--disable-dev-shm-usage','--no-sandbox','--disable-breakpad'],executablePath:binaryPath});
const binaryPath=await binary.executablePath(), browsers=await Promise.all([launch(),launch()]);
try{
const pages=await Promise.all(browsers.map(b=>b.newPage({viewport:{width:1366,height:768}})));
const [a,b]=pages, both=f=>Promise.all(pages.map(f)),errors=[];
for(const p of pages){p.setDefaultTimeout(8500);p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,180))})}
await a.goto(process.argv[2]);await a.selectOption('#topic',{index:2});await a.selectOption('#lives','2');await a.click('#create');
await a.waitForSelector('.code');await b.goto(a.url());
for(let i=0;i<1;i++){
 await both(p=>p.click('#ready'));
 for(let j=0;j<3;j++){
 await both(async(p,k)=>{
 await p.getByText('QUESTION '+(j+1)+' OF 3',{exact:true}).waitFor();
 const q=await p.innerText('h2'),item=bank.find(x=>x.q===q);
 await p.click('[data-answer="'+((item.correct+(j<=k?0:1))%4)+'"]')
 })
 }
 await both(p=>p.waitForSelector('#banner .perks'));
 const scores=await both(p=>p.locator('#banner .lit').count());console.log('perks',scores);assert.deepEqual(scores,[1,2]);
 await both(p=>p.waitForSelector('#pad'));console.log(await both(p=>p.innerText('#hud')));

 await both(p=>p.keyboard.press('q'));
 await both(p=>p.waitForFunction(()=>document.querySelector('#hud').innerText.includes('Dash 0.')));
 await a.waitForFunction(()=>document.querySelector('.pink meter') && document.querySelector('#hud .pink').innerText.includes('ready')&&!document.querySelector('#hud .blue').innerText.includes('ready'));
 console.log('Faster dash OK');
 await a.keyboard.down('d');await b.keyboard.down('a');await a.waitForTimeout(900);
 await a.keyboard.press('f');
 await both(p=>p.waitForFunction(()=>document.querySelector('#hud .pink small').innerText.includes('Shield 1 ·')&&document.querySelector('#hud .pink meter').value===100));
 console.log('shield absorbed 9');
 await both(p=>p.waitForSelector('#ready',{timeout:50000}));
 console.log(await both(p=>p.innerText('#panel')));
 await both(async p=>{assert.match(await p.innerText('h2'),/Draw/);assert.equal((await p.innerText('#panel')).match(/2 ♥/g).length,2)})
}
assert.deepEqual(errors,[]);console.log('PASS')
}finally{await Promise.all(browsers.map(b=>b.close()))}
