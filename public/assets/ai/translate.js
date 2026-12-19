// Use a dedicated Bergamot worker and transfer only the chosen language pack.
let current;
export function dropLanguage() {
  current?.worker.terminate();
  current = null;
}
export async function translate(pages, to, notify, signal) {
  const base = new URL('./runtime/', import.meta.url);
  const pair = { from: 'en', to };
  signal.throwIfAborted();
  if (current?.to !== to) {
    dropLanguage();
    current = {
      to,
      worker: new Worker(new URL('worker/translator-worker.js', base)),
      ready: false,
    };
  }
  const { worker } = current;
  let serial = 0;
  const rpc = (name, args, transfer = []) =>
    new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const id = ++serial;
      const timer = setTimeout(
        () =>
          finish(
            Error('Translation worker timed out. Try a shorter selection.'),
          ),
        60000,
      );
      function abort() {
        finish(signal.reason);
      }
      function finish(error, value) {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        worker.onmessage = worker.onerror = null;
        if (error) reject(error);
        else resolve(value);
      }
      signal.addEventListener('abort', abort, { once: true });
      worker.onmessage = ({ data }) => {
        if (data.id === id)
          finish(data.error ? Error(data.error.message) : null, data.result);
      };
      worker.onerror = () =>
        finish(Error('This device could not start the translation engine.'));
      worker.postMessage({ id, name, args }, transfer);
    });
  async function get(path) {
    const response = await fetch(new URL(path, base), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
    });
    if (!response.ok)
      throw Error('Translation pack unavailable. Check your connection.');
    return response;
  }
  try {
    if (!current.ready) {
      notify('Starting local translation…');
      const manifest = await (await get('registry.json')).json();
      const { files, gemmPrecision } = manifest[to];
      await rpc('initialize', [{ cacheSize: 0 }]);
      const cache = await globalThis.caches
        ?.open('ta-language-v1')
        .catch(() => null);
      let loaded = 0;
      const total = Object.values(files).reduce((s, f) => s + f.size, 0);
      async function file({ size, parts }) {
        const joined = new Uint8Array(size);
        let offset = 0;
        for (const part of parts) {
          signal.throwIfAborted();
          const key = new URL('cache/' + part.sha256, base).href;
          const cached = await cache?.match(key);
          const data = await (
            cached || (await get(to + '/' + part.path))
          ).arrayBuffer();
          const hash = Array.from(
            new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
            (n) => n.toString(16).padStart(2, '0'),
          ).join('');
          if (hash !== part.sha256) {
            await cache?.delete(key);
            throw Error('Incomplete language file. Please try again.');
          }
          if (!cached)
            await cache?.put(key, new Response(data)).catch(() => {});
          joined.set(new Uint8Array(data), offset);
          offset += data.byteLength;
          loaded += data.byteLength;
          notify(
            'Loading language pack · ' +
              Math.round((100 * loaded) / total) +
              '%',
          );
        }
        return joined.buffer;
      }
      const model = await file(files.model),
        shortlist = await file(files.lex),
        vocab = await file(files.vocab);
      await rpc(
        'loadTranslationModel',
        [
          pair,
          {
            model,
            shortlist,
            vocabs: [vocab],
            config: { 'gemm-precision': gemmPrecision },
          },
        ],
        [model, shortlist, vocab],
      );
      current.ready = true;
    }
    const output = [];
    for (const [i, { text, number }] of pages.entries()) {
      notify('Translating page ' + (i + 1) + ' of ' + pages.length + '…');
      const lines = text
        .replace(/([a-z,])\n(?=[a-z])/g, '$1 ')
        .split(/\n+/)
        .map((x) => x.trim())
        .filter(Boolean);
      const result = [];
      for (let j = 0; j < lines.length; j += 10) {
        const texts = lines
          .slice(j, j + 10)
          .map((text) => ({ text, html: false, qualityScores: false }));
        const translated = await rpc('translate', [{ models: [pair], texts }]);
        result.push(...translated.map((t) => t.target.text));
      }
      output.push(
        'Page ' + number + '\n' + (result.join('\n') || '[No readable text]'),
      );
    }
    return output.join('\n\n');
  } catch (error) {
    dropLanguage();
    throw error;
  }
}
