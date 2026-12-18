// Dedicated CPU worker. Only the static, revision-pinned weights are requested remotely.
import { env, pipeline } from './modules/read/transformers.min.js';
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL(
  'modules/read/',
  import.meta.url,
).href;
env.backends.onnx.logLevel = 'error';
const progress = (message) => postMessage({ message });
let net;

async function load(ask) {
  const names = ask
    ? [
        'question-answering',
        'Xenova/distilbert-base-cased-distilled-squad',
        'bdbb0a5e9c617c3c7ea9f3cbaf2be3ad871bcd7d',
      ]
    : [
        'summarization',
        'Xenova/t5-small',
        '4e0d91096b13cb313b43a14f35fdbb311a6d9728',
      ];
  const loaded = new Map();
  let last = -1;
  return pipeline(names[0], names[1], {
    revision: names[2],
    progress_callback: (event) => {
      if (event.status !== 'progress') return;
      loaded.set(event.file, event.loaded);
      const mb = Math.floor(
        [...loaded.values()].reduce((a, b) => a + b, 0) / 1000000,
      );
      if (mb !== last) {
        last = mb;
        progress(
          'Loading ' +
            (ask ? 'question answering' : 'summarization') +
            ' · ' +
            mb +
            ' MB',
        );
      }
    },
  });
}

// Split at sentence boundaries, including hard splits for unusually long sentences.
function passages(pages, limit) {
  const out = [];
  for (const { text, number } of pages) {
    let current = '';
    function add() {
      if (current) out.push({ number, text: current });
      current = '';
    }
    for (const sentence of text
      .replace(/\s+/g, ' ')
      .trim()
      .split(/(?<=[.?!])\s+/)) {
      const chunks = [sentence];
      while (chunks.length) {
        const s = chunks.pop();
        if (!s) continue;
        const joined = current ? current + ' ' + s : s;
        if (net.tokenizer.encode(joined).length <= limit) {
          current = joined;
          continue;
        }
        add();
        if (net.tokenizer.encode(s).length <= limit) {
          current = s;
          continue;
        }
        let pivot = Math.floor(s.length / 2);
        const space = s.lastIndexOf(' ', pivot);
        if (space > pivot / 2) pivot = space;
        chunks.push(s.slice(pivot).trim(), s.slice(0, pivot).trim());
      }
    }
    add();
  }
  return out;
}
const ignore = new Set(
  'the are did was what where why when who which does how many much and for were that this has have with from can will about its'.split(
    ' ',
  ),
);
const terms = (s) =>
  new Set(
    (s.toLowerCase().match(/[\p{L}\d]{2,}/gu) || [])
      .filter((w) => !ignore.has(w))
      .map((w) => w.replace(/s$/, '')),
  );
async function answer(pages, question, previous) {
  const follow =
    previous &&
    /\b(it|they|there|that|those|them|he|she|its|their|his|her)\b/i.test(
      question,
    );
  const q = follow ? previous.slice(0, 100) + ' ' + question : question;
  const query = terms(q);
  const length = net.tokenizer.encode(q).length;
  if (length > 400) return 'Please ask a shorter question.';
  const ranges = passages(pages, Math.min(330, 500 - length));
  const counts = new Map();
  for (const r of ranges) {
    r.match = [...terms(r.text)].filter((t) => query.has(t));
    for (const term of r.match) counts.set(term, (counts.get(term) || 0) + 1);
  }
  for (const r of ranges)
    r.rank = r.match.reduce(
      (sum, t) => sum + Math.log(1 + ranges.length / counts.get(t)),
      0,
    );
  const best = ranges.sort((a, b) => b.rank - a.rank).slice(0, 6);
  let found;
  for (const [index, r] of best.entries()) {
    progress('Checking passage ' + (index + 1) + ' of ' + best.length + '…');
    const { answer, score } = await net(q, r.text);
    if (
      !answer ||
      score < 0.19 ||
      (!r.match.length && query.size > 0 && score < 0.89)
    )
      continue;
    const weight = score * (1 + r.rank / (1 + best[0].rank));
    if (found && found.weight >= weight) continue;
    // Use the exact PDF spelling and punctuation rather than the token decoder's spacing.
    const pattern = answer
      .split(/\s+/)
      .map((s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&'))
      .join('\\s*');
    const match = r.text.match(new RegExp(pattern, 'i'));
    if (!match) continue;
    const start = Math.max(0, match.index - 135),
      end = Math.min(r.text.length, match.index + match[0].length + 165);
    found = {
      weight,
      answer: match[0],
      source:
        (start ? '…' : '') +
        r.text.slice(start, end) +
        (end < r.text.length ? '…' : ''),
      number: r.number,
    };
  }
  if (!found)
    return 'I couldn’t find a supported answer in these pages. Try naming the topic or choosing another range.';
  return found.answer + '\n\nPage ' + found.number + ' · ' + found.source;
}
async function summarize(pages, length) {
  const ranges = passages(pages, 440);
  const output = [];
  for (const [i, { text, number }] of ranges.entries()) {
    progress('Summarizing section ' + (i + 1) + ' of ' + ranges.length + '…');
    const budget = length === 'brief' ? 42 : 95;
    const [{ summary_text }] = await net(text, {
      max_new_tokens: budget,
      num_beams: 1,
      no_repeat_ngram_size: 3,
    });
    let summary = summary_text
      .trim()
      .replace(/(^|[.!?]\s+)[a-z]/g, (m) => m.toUpperCase());
    if (summary.length && !/[.?!]$/.test(summary))
      summary = summary.replace(/([.?!])[^.?!]+$/, '$1');
    // Preserve spelling of names present in the source when the model lowercases them.
    const names = new Map(
      [...text.matchAll(/(?<!^|[.!?]\s)\b[A-Z][\p{L}]+\b/gu)].map((m) => [
        m[0].toLowerCase(),
        m[0],
      ]),
    );
    summary = summary.replace(/\b[a-z][\p{L}]+\b/gu, (word) =>
      names.get(word) && !text.includes(' ' + word + ' ')
        ? names.get(word)
        : word,
    );
    if (!summary) throw Error('No summary generated');
    output.push('Page ' + number + '\n' + summary);
  }
  return output.join('\n\n');
}
onmessage = async ({ data: { ask, pages, input, previous, length } }) => {
  try {
    net ??= await load(ask);
    const result = ask
      ? await answer(pages, input, previous)
      : await summarize(pages, length);
    postMessage({ result });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
