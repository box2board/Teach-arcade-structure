import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const sets=JSON.parse(read('sets.json'));
const html=read('index.html').replace('TITLES',JSON.stringify(sets.map(s=>s.title))).replace('DRAW',()=>read('draw.js'));
console.log(read('server.js').replace('SETS',()=>JSON.stringify(sets)).replace('HTML',()=>JSON.stringify(html)))
