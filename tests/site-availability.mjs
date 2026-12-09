import assert from 'node:assert/strict';
import middleware from '../middleware.js';
import { availabilityId, catalog } from '../public/assets/scripts/availability-paths.js';
import { act, advance } from '../public/multiplayer/mayhem/rules.js';

const origin = 'https://preview.teacharcade.test';
const builder = '/brain-arcade/block-builder/';
const blockId = 'brain-block-builder';
const request = (path, options) => middleware(new Request(origin + path, options));
const status = async () => (await request('/api/feature-availability')).json();
const originalFetch = globalThis.fetch;
const originalNow = Date.now;
let now = Date.now();
let rows = [];
let online = true;
let reads = 0;

try {
  Date.now = () => now;
  globalThis.fetch = async (_url, options) => {
    const query = JSON.parse(options.body).query;
    assert.match(query, /FROM public\.ta_public_feature_availability/);
    reads++;
    if (!online) throw new Error('fixture database offline');
    return Response.json({
      fields: [{ name: 'feature_id', dataTypeID: 25 }, { name: 'status', dataTypeID: 25 }],
      rows, rowCount: rows.length,
    });
  };
  assert.ok(Object.keys(catalog).length > 150);
  assert.equal(availabilityId(builder + 'index.html'), blockId);
  assert.equal(availabilityId('/mini-games/games/skeeball/'), 'mini-games-games-magnet-mayhem');
  assert.equal(availabilityId('/escape/play.html', new URLSearchParams('room=equation-vault')), 'escape-rooms-equation-vault');
  assert.equal(availabilityId('/science-lab/index.html', new URLSearchParams('exploration=pendulum')), 'science-lab-exploration-pendulum');
  assert.equal(availabilityId('/search.html'), undefined);
  assert.equal(availabilityId('/escape/', new URLSearchParams('room=equation-vault')), 'escape-rooms-equation-vault');
  assert.equal(availabilityId('/escape/', new URLSearchParams('room=long-road-west')), 'escape-rooms-long-road-west');
  assert.equal(availabilityId('/review-lab/snow-day-defenders/legacy-index.html'), 'review-lab-snow-day-defenders');

  process.env.TA_SITE_AVAILABILITY_ENABLED = '1';
  assert.equal((await request(builder)).status, 503, 'missing reader configuration should be explicit');
  now += 2000;
  assert.equal((await request(builder)).status, 503, 'repeated cold failure should stay unavailable');
  process.env.TA_SITE_AVAILABILITY_READ_URL = 'postgres://reader:fixture@db.example.test/db';
  assert.equal((await request(builder)).headers.get('x-middleware-next'), '1');

  rows = [[blockId, 'under_improvement']];
  now += 2000;
  const before = reads;
  const navigations = await Promise.all(Array.from({ length: 30 }, () => request(builder + 'index.html?from=search')));
  assert.ok(navigations.every(response => response.status === 503));
  assert.equal(reads - before, 1, 'classroom bursts share a database read per instance');
  assert.match(await navigations[0].text(), /Under Improvement/);
  assert.equal((await request(builder + 'app.js')).headers.get('x-middleware-next'), '1');
  assert.equal((await request('/brain-arcade/chess/')).headers.get('x-middleware-next'), '1');
  assert.equal((await status()).features[blockId], 'under_improvement');
  assert.equal((await request(builder, { method: 'HEAD' })).body, null);

  rows = [[blockId, 'coming_soon'], ['multiplayer-mayhem', 'under_improvement']];
  now += 2000;
  assert.match(await (await request(builder)).text(), /Coming Soon/);
  assert.equal((await request('/multiplayer/mayhem/')).status, 503);
  assert.equal((await request('/multiplayer/mayhem/?join=&code=123456')).headers.get('x-middleware-next'), '1');

  online = false;
  now += 2000;
  assert.equal((await status()).mode, 'stale');
  assert.equal((await request(builder)).status, 503);
  online = true;
  rows = [];
  now += 2000;
  assert.equal((await request(builder)).headers.get('x-middleware-next'), '1');
  assert.equal((await status()).features[blockId], undefined);

  const makeRoom = () => ({
    phase: 'qualifier', deadline: 1000, players: [{ qualified: 2, lobbyId: 'player', team: 0 }],
    miniPool: ['red-light-green-light', 'bumper-boats'], teams: [{ score: 0 }],
  });
  const room = makeRoom();
  advance(room, 1000, () => 0, id => id !== 'red-light-green-light');
  assert.equal(room.game, 'bumper-boats', 'paused games are excluded at round launch');
  advance(room, 1001, () => 0, () => false);
  assert.equal(room.phase, 'mini', 'an active round may finish after its game is paused');
  const allPaused = makeRoom();
  advance(allPaused, 1000, () => 0, () => false);
  assert.equal(allPaused.phase, 'round-result');
  assert.equal(act(allPaused, 'unknown', { action: 'unrelated' }, 1001, () => 0), false);
  console.log('Site availability passed: Block Builder pause, coming soon and resume, aliases, cache failures and multiplayer round selection.');
} finally {
  globalThis.fetch = originalFetch;
  Date.now = originalNow;
  delete process.env.TA_SITE_AVAILABILITY_ENABLED;
  delete process.env.TA_SITE_AVAILABILITY_READ_URL;
}
