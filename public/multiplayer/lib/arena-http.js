// One budget per browser arena, shared by steering, reads and stream probes.
export function createArenaHttp({fetchImpl=(...args)=>fetch(...args),
  now=()=>performance.now(), wallClock=Date.now, random=Math.random}={}) {
  let until=0, failures=0, generation=0, lastLimit=-Infinity;
  const remaining=()=>Math.max(0,until-now());
  async function request(...args) {
    if (remaining()) return new Response(null,{status:429});
    const started=generation;
    const response=await fetchImpl(...args);
    if (response.status===429) {
      lastLimit=now();
      const hint=response.headers.get('Retry-After')?.trim();
      const retryMs=hint && /^\d+$/.test(hint) ? Number(hint)*1000 : Date.parse(hint)-wallClock();
      if (started===generation) {
        generation++;
        failures=Math.min(failures+1,5);
      }
      const wait=Math.max(Number.isFinite(retryMs)?retryMs:0,500*2**(failures-1));
      until=Math.max(until,now()+wait+random()*250);
    } else if (response.ok && started===generation && now()-lastLimit>=15000) {
      failures=0;
    }
    return response;
  }
  return {request,remaining,underPressure:()=>now()-lastLimit<15000};
}

export const arenaHttp=createArenaHttp();
