// Cosmetic choices never change collision bounds, rewards or equipment ownership.
export const choices={
  build:['Classic','Compact','Tall','Broad'],
  outfit:['Hoodie','Varsity','Rugby','Overshirt'],
  expression:['Smile','Grin','Calm','Surprised']
};
export const proportions={Classic:[1,76],Compact:[1.04,69],Tall:[.91,81],Broad:[1.19,78]};
const cast={
  nora:['Compact','Overshirt','Smile'],sam:['Tall','Rugby','Grin'],
  jordan:['Broad','Varsity','Grin'],maya:['Tall','Overshirt','Smile'],
  eli:['Tall','Varsity','Calm'],avery:['Classic','Rugby','Smile'],
  riley:['Compact','Hoodie','Calm'],morgan:['Broad','Overshirt','Smile'],
  quinn:['Classic','Hoodie','Grin'],gardener:['Tall','Rugby','Smile'],
  principal:['Broad','Blazer','Calm'],lee:['Tall','Cardigan','Smile'],
  patel:['Classic','Blazer','Smile'],chen:['Classic','Cardigan','Calm'],
  'ms-ortiz':['Tall','Cardigan','Smile'],coach:['Broad','Varsity','Grin']
};
export function studentLook(p){
  return Object.fromEntries(Object.entries(choices).map(([k,values])=>[k,values.includes(p[k])?p[k]:values[0]]));
}
export function look(p){
  const spec=cast[p.id];
  if(!Array.isArray(spec))return studentLook(p);
  const [build,outfit,expression]=spec;
  return {build,outfit,expression:p.speaking?(expression==='Calm'?'Smile':'Grin'):expression};
}
