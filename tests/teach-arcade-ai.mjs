import assert from 'node:assert/strict';
let instances = 0,
  active = 0;
globalThis.Worker = class {
  constructor() {
    instances++;
    assert.equal(++active, 1);
  }
  terminate() {
    active--;
  }
  postMessage({ pages }) {
    const text = pages[0].text;
    if (text === 'pending') return;
    queueMicrotask(() =>
      text === 'blocked'
        ? this.onerror()
        : this.onmessage({ data: { result: text } }),
    );
  }
};
const { runAI, releaseAI } = await import('../public/assets/ai/engine.js');
const summarize = (text, signal) => runAI({ task: 'summarize', text, signal });
await assert.rejects(summarize(' '), /readable/);
await assert.rejects(
  runAI({ task: 'translate', text: 'test', target: 'xx' }),
  /Unsupported/,
);
assert.equal(instances, 0);
const jobs = await Promise.all([
  summarize('first'),
  summarize('second'),
  runAI({ task: 'ask', text: 'third', question: 'when?' }),
]);
assert.deepEqual(
  jobs.map((j) => j.text),
  ['first', 'second', 'third'],
);
assert.equal(instances, 2);
const a = new AbortController(),
  b = new AbortController();
const first = summarize('pending', a.signal);
const second = summarize('skip', b.signal);
await new Promise((resolve) => setTimeout(resolve, 0));
b.abort();
await assert.rejects(second, { name: 'AbortError' });
a.abort();
await assert.rejects(first, { name: 'AbortError' });
assert.equal(active, 0);
const result = await runAI({
  task: 'ask',
  pages: [{ number: 7, text: 'blocked' }],
  question: 'blocked?',
});
assert.equal(result.model, 'excerpts');
assert.match(result.text, /Page 7/);
assert.equal((await summarize('after failure')).model, 't5');
releaseAI();
assert.equal(active, 0);
console.log(
  'PASS shared AI validation, reuse, queue, cancellation, fallback and recovery',
);
