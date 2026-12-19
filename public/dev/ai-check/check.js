import { runAI, releaseAI } from '../../assets/ai/engine.js';
const $ = (id) => document.getElementById(id);
const lesson =
  'The town of Maple Creek built a wind farm in 2017 to reduce pollution and provide clean electricity to local households. It has six turbines. The school district invested $50,000 to teach students about renewable energy. Students visit the wind farm every spring to learn how wind energy is converted into electricity. The wind farm supplies power to over 1200 homes.';
const tasks = [
  [
    'Document chat',
    { task: 'ask', text: lesson, question: 'When was the wind farm built?' },
    (s) => s.startsWith('2017') && s.includes('Page 1'),
  ],
  [
    'Summary',
    { task: 'summarize', text: lesson },
    (s) => /wind farm/i.test(s) && s.length < lesson.length && s.length > 30,
  ],
  [
    'Spanish translation',
    {
      task: 'translate',
      text: 'The students read a book in the library. The sun is shining.',
      target: 'es',
    },
    (s) => /biblioteca/i.test(s) && /sol/i.test(s),
  ],
];
const device = {
  cores: navigator.hardwareConcurrency,
  memoryGB: navigator.deviceMemory,
  chromeOS: /CrOS/.test(navigator.userAgent),
};
$('device').textContent = [
  device.chromeOS ? 'ChromeOS' : null,
  device.cores ? device.cores + ' logical cores' : null,
  device.memoryGB ? '~' + device.memoryGB + ' GB reported' : null,
]
  .filter(Boolean)
  .join(' · ');
$('sample').textContent = lesson;
const seconds = (ms) => (ms / 1000).toFixed(2) + 's';
let controller, report;
function setup() {
  $('rows').replaceChildren();
  for (const [label] of tasks) {
    const row = $('rows').insertRow();
    row.innerHTML =
      '<td><details><summary></summary><pre>Waiting for the first run.</pre></details></td><td>—</td><td>—</td><td>—</td>';
    row.querySelector('summary').textContent = label;
  }
}
setup();
$('save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  );
  a.download = 'teach-arcade-device-check.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
$('run').onclick = async () => {
  if (controller) {
    controller.abort();
    return;
  }
  setup();
  releaseAI();
  controller = new AbortController();
  const { signal } = controller;
  $('run').textContent = 'Cancel check';
  $('save').disabled = true;
  $('progress').value = 0;
  report = {
    device,
    started: new Date().toISOString(),
    results: [],
    hidden: document.hidden,
  };
  const visibility = () => {
    if (document.hidden) report.hidden = true;
  };
  document.addEventListener('visibilitychange', visibility);
  let passed = 0;
  try {
    for (const [i, [name, request, verify]] of tasks.entries()) {
      const row = $('rows').rows[i],
        out = row.querySelector('pre'),
        score = row.cells[3];
      const entry = { name, samples: [] };
      report.results.push(entry);
      let successes = 0;
      for (let j = 0; j < 4; j++) {
        signal.throwIfAborted();
        const onProgress = (msg) =>
          ($('status').textContent = name + ' · ' + (j + 1) + '/4 · ' + msg);
        const start = performance.now();
        try {
          const { text, model } = await runAI({
            ...request,
            signal,
            onProgress,
          });
          const ms = Math.round(performance.now() - start);
          const ok = model !== 'excerpts' && verify(text);
          entry.samples.push({ ms, model, ok });
          if (!j) {
            row.cells[1].textContent = seconds(ms);
            out.textContent = text;
          }
          if (model === 'excerpts')
            throw Error('Model unavailable. Check access to Hugging Face.');
          if (ok) {
            passed++;
            successes++;
          }
          score.textContent = successes + '/' + (j + 1);
          if (j === 3)
            row.cells[2].textContent = seconds(
              entry.samples
                .slice(1)
                .map((v) => v.ms)
                .sort((a, b) => a - b)[1],
            );
        } catch (e) {
          signal.throwIfAborted();
          entry.error = e.message;
          out.textContent = e.message;
          score.textContent = 'Blocked';
          break;
        }
        $('progress').value = 4 * i + j + 1;
      }
      score.className = successes === 4 ? 'pass' : 'fail';
      $('progress').value = (i + 1) * 4;
    }
    report.passed = passed;
    $('status').textContent =
      passed +
      ' of 12 checks passed.' +
      (report.hidden
        ? ' Repeat with this tab visible for reliable timings.'
        : passed === 12
          ? ' Results are ready.'
          : ' Expand the affected task to check the result.');
    $('save').disabled = false;
  } catch (error) {
    $('status').textContent = signal.aborted
      ? 'Check cancelled.'
      : error.message;
  } finally {
    document.removeEventListener('visibilitychange', visibility);
    releaseAI();
    controller = null;
    $('run').textContent = 'Run again';
  }
};
