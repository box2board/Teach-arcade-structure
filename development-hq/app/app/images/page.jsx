import {gunzipSync} from 'node:zlib';
import {requireAdmin} from '../../lib/neon';
import encoded from '../../lib/image-inventory';
import {createHash} from 'node:crypto';
import matches from '../../lib/image-matches.json';
import Browser from './Browser';
import './images.css';

export const dynamic='force-dynamic';
export default async function Images(){
  await requireAdmin();
  const inventory=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')).toString());
  const fresh=createHash('sha256').update(encoded).digest('hex')===matches.snapshot;
  const enabled=!!process.env.HQ_IMAGE_GITHUB_TOKEN&&process.env.HQ_IMAGE_STAGING==='enabled';
  const allowPublish=enabled&&process.env.HQ_IMAGE_PUBLISH==='enabled'&&process.env.VERCEL_ENV==='production';
  return <Browser allowPublish={allowPublish} enabled={enabled} {...inventory} matches={fresh?matches:null}/>;
}
