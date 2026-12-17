export function makeDeck(bank,random=Math.random){
 const all=bank?.questions;
 if(!all?.length)throw Error('This classroom has no questions.');
 let queue=[],last,retry=new Set();
 const shuffle=list=>{
   for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
   return list
 };
 return {
  next(hint=false){
   if(!queue.length){
    queue=shuffle([...all]).sort((a,b)=>Number(retry.has(b))-Number(retry.has(a)));
    retry.clear();
    if(queue.length>1&&queue[0]===last)queue.push(queue.shift());
   }
   const q=last=queue.shift(),keys=[].concat(q.answer);
   const options=shuffle(q.choices.map((label,id)=>({label,id})));
   const wrong=options.findIndex(o=>!keys.includes(o.id));
   if(hint&&wrong>=0)options.splice(wrong,1);
   return {prompt:q.question,options,multi:keys.length>1,hinted:hint&&wrong>=0,
     explanation:q.explanation,solution:keys.map(i=>q.choices[i]).join(' • '),
     check:ids=>ids.size===keys.length&&keys.every(i=>ids.has(i)),
     retry:()=>retry.add(q)}
  }
 }
}
export const countFor=t=>t===0?1:3;
