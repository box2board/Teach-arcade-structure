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
for(let i=0;i<2;i++){
 await both(p=>p.click('#ready'));
 for(let j=0;j<3;j++){
 await both(async(p,k)=>{
 await p.getByText('QUESTION '+(j+1)+' OF 3',{exact:true}).waitFor();
 const q=await p.innerText('h2'),item=bank.find(x=>x.q===q);
 await p.click('[data-answer="'+((item.correct+(i===k?0:1))%4)+'"]')
 })
 }
 await both(p=>p.waitForSelector('#banner .perks'));
 const scores=await both(p=>p.locator('#banner .lit').count());console.log('perks',scores);assert.deepEqual(scores,i?[0,3]:[3,0]);
 await both(p=>p.waitForSelector('#pad'));console.log(await both(p=>p.innerText('#hud')));
 const win=pages[i],lose=pages[1-i];
 await win.keyboard.down(i?'a':'d');await lose.keyboard.down(i?'d':'a');
 await win.keyboard.down('g');
 await both(p=>p.waitForFunction(index=>document.querySelectorAll("meter")[index].value===78,1-i))
 await both(p=>p.waitForSelector('#ready',{timeout:17000}));
 console.log(await both(p=>p.innerText('#panel')));
 assert.match(await win.innerText('h2'),/You win/);assert.match(await lose.innerText('h2'),/You lost/);
 await both(async p=>{for(const k of ['g','a','d'])await p.keyboard.up(k)});
}
assert.deepEqual(errors,[]);console.log('PASS')
}finally{await Promise.all(browsers.map(b=>b.close()))}
