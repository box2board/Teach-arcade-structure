import {gunzipSync} from 'node:zlib';
import {requireAdmin} from '../../lib/neon';
import {latest} from '../../lib/image-source';
import HqFrame from '../HqFrame';
import {createHash} from 'node:crypto';

import Browser from './Browser';
import './images.css';

export const dynamic='force-dynamic';
export default async function Images(){
  await requireAdmin();
  let snapshot;
  try{ snapshot=await latest() }
  catch{ snapshot=await latest(true) }
  const {encoded,matches,offline}=snapshot;
  const inventory=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')).toString());
  const fresh=createHash('sha256').update(encoded).digest('hex')===matches.snapshot;
  const enabled=!offline&&!!process.env.HQ_IMAGE_GITHUB_TOKEN&&process.env.HQ_IMAGE_STAGING==='enabled';
  const allowPublish=enabled&&process.env.HQ_IMAGE_PUBLISH==='enabled'&&process.env.VERCEL_ENV==='production';
  return <HqFrame current="/images">{offline&&<p>Saved inventory snapshot. GitHub is disconnected. Publishing is disabled.</p>}<Browser allowPublish={allowPublish} enabled={enabled} {...inventory} matches={fresh?matches:null}/></HqFrame>;
}
