import 'server-only';
import bundled from './image-inventory';
import comparisons from './image-matches.json';

// HQ has its own release branch. The public website owns assignments and audit snapshots.
export async function latest(fallback=false){
  const token=process.env.HQ_IMAGE_GITHUB_TOKEN;
  if(fallback||!token)return {encoded:bundled,matches:comparisons,offline:true};
  async function get(path){
    const response=await fetch('https://api.github.com/repos/box2board/Teach-arcade-structure/'+path,{
      headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('Public image inventory unavailable. Check the GitHub connection.');
    return response.json();
  }
  const {sha}=await get('commits/main');
  const load=async name=>Buffer.from((await get('contents/development-hq/app/lib/'+name+'?ref='+sha)).content,'base64').toString('utf8');
  const [raw,index]=await Promise.all([load('image-inventory.js'),load('image-matches.json')]);
  const encoded=raw.match(/export default "([A-Za-z0-9+/=]+)";/)?.[1];
  if(!encoded)throw Error('Unknown image inventory format.');
  return {encoded,matches:JSON.parse(index),offline:false};
}
