// Optional Office layout import. Only one job can run in the workspace at a time.
import { releaseAI } from '../../assets/ai/engine.js';
let current, idle;

export function releaseOffice() {
  clearTimeout(idle);
  if (!current) return;
  const session = current;
  current = null;
  // A stalled WASM worker may never acknowledge a shutdown message.
  session.engine?.worker?.terminate();
  session.controller.abort();
}

async function initialize(session) {
  if (!crossOriginIsolated)
    throw Error('Office layout needs a browser with cross-origin isolation.');
  const { WorkerBrowserConverter, createWasmPaths } =
    await import('./modules/office.js');
  const base = new URL('./modules/', import.meta.url).href;
  const { signal } = session.controller;
  const options = {
    ...createWasmPaths(base),
    browserWorkerJs: new URL('./office-worker.js', import.meta.url).href,
    sofficeData: base + 'soffice.data.bin',
    sofficeWasm: base + 'soffice.wasm.bin',
    onError: (error) => session.controller.abort(error),
  };
  signal.throwIfAborted();
  session.engine = new WorkerBrowserConverter(options);
  const ready = session.engine.initialize();
  session.engine.worker?.addEventListener('message', ({ data }) => {
    if (data?.type === 'office-asset-error')
      session.controller.abort(
        Error('Office download failed. Check your network connection.'),
      );
  });
  await ready;
  signal.throwIfAborted();
}

export async function office(bytes, name) {
  clearTimeout(idle);
  releaseAI();
  if (current?.controller.signal.aborted) releaseOffice();
  const session = (current ??= { controller: new AbortController() });
  const { controller } = session,
    { signal } = controller;
  const stop = document.getElementById('stopExport');
  stop.hidden = false;
  stop.textContent = 'Cancel Office import';
  stop.onclick = () => controller.abort(Error('Import cancelled.'));
  const timer = setTimeout(
    () => controller.abort(Error('Office conversion timed out.')),
    150000,
  );
  let abort;
  const cancelled = new Promise((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
  });
  try {
    if (!session.engine) await Promise.race([initialize(session), cancelled]);
    const { data } = await Promise.race([
      session.engine.convert(bytes, { outputFormat: 'pdf' }, name),
      cancelled,
    ]);
    idle = setTimeout(releaseOffice, 60000);
    return data;
  } catch (e) {
    releaseOffice();
    const hint = /\.(doc|ppt|xls|rtf)$/i.test(name)
      ? ''
      : ' Turn off Preserve Office layout to try text import.';
    throw Error(e.message + hint);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    stop.hidden = true;
    stop.onclick = null;
  }
}
