import {gunzipSync} from 'node:zlib';
import {requireAdmin} from '../../lib/neon';
import encoded from '../../lib/image-inventory';
import Browser from './Browser';
import './images.css';

export const dynamic='force-dynamic';
export default async function Images(){
  await requireAdmin();
  const inventory=JSON.parse(gunzipSync(Buffer.from(encoded,'base64')).toString());
  return <Browser {...inventory}/>;
}
