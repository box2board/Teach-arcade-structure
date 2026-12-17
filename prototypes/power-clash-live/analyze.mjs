import fs from 'node:fs'
const files=fs.readdirSync('.').filter(f=>/^round\d+.json$/.test(f)).sort((a,b)=>a.length-b.length||a.localeCompare(b))
const delays=[[],[]],fps=[[],[]],gaps=[[],[]];let mismatch=0,miss=0,hits=0
const quant=(xs,p)=>xs.slice().sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]
for(const f of files){
 const data=JSON.parse(fs.readFileSync(f))
 if(JSON.stringify(data[0].result)!==JSON.stringify(data[1].result))mismatch++
 hits+=data[0].result[2].reduce((a,b)=>a+b)
 data.forEach(({framesLog:frames},i)=>{
 const diff=frames.slice(1).map((a,n)=>a[0]-frames[n][0])
 fps[i].push(Math.round(diff.length*1000/(frames.at(-1)[0]-frames[0][0])))
 gaps[i].push(...diff)
 data.forEach(({pressLog},k)=>{
 for(let [t,key] of pressLog.slice(0,5)){
 const dir=key==='d'?1:-1,prev=frames.filter(a=>a[0]<t).at(-1)?.[k+1]??(k===0?290:670)
 const first=frames.find(a=>a[0]>=t&&a[0]<t+850&&(Math.round(a[k+1])-Math.round(prev))*dir>0)
 if(first)delays[+(i!==k)].push(first[0]-t);else miss++
 }
 })
 })
}
console.log(JSON.stringify({rounds:files.length,mismatch,hits,miss,fps,gaps:gaps.map(x=>[quant(x,.95),Math.max(...x),x.filter(y=>y>100).length]),delays:delays.map(x=>[x.length,Math.min(...x),quant(x,.5),quant(x,.95),Math.max(...x)])}))
