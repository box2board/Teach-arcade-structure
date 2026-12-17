// This engine is optional. Keep the initial page and simple imports lightweight.
let loading;
async function initialize() {
  if (!crossOriginIsolated)
    throw Error(
      'Office layout needs a browser with cross-origin isolation. Use text import for supported files.',
    );
  const { WorkerBrowserConverter, createWasmPaths } =
    await import('./modules/office.js');
  const base = new URL('./modules/', import.meta.url).href;
  const urls = [];
  try {
    const load = async (suffix, type) => {
      const response = await fetch(base + 'soffice.' + suffix + '.bin');
      if (!response.ok) throw Error('Office engine download failed.');
      const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
      const blob = await new Response(stream, {
        headers: { 'Content-Type': type },
      }).blob();
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    };
    const engine = new WorkerBrowserConverter({
      ...createWasmPaths(base),
      browserWorkerJs: base + 'browser.worker.global.js',
      sofficeData: await load('data', 'application/octet-stream'),
      sofficeWasm: await load('wasm', 'application/wasm'),
    });
    await engine.initialize();
    return engine;
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
export async function office(bytes, name, archival = false) {
  let timer;
  try {
    const job = async () => {
      const engine = await (loading ??= initialize());
      const { data } = await engine.convert(
        bytes,
        {
          outputFormat: 'pdf',
          ...(archival ? { pdf: { pdfaLevel: 'PDF/A-2b' } } : {}),
        },
        name,
      );
      if (archival && !new TextDecoder().decode(data).includes('pdfaid:part'))
        throw Error('Missing archival metadata.');
      return data;
    };
    return await Promise.race([
      job(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Error('Office conversion timed out.')),
          150000,
        );
      }),
    ]);
  } catch (e) {
    const old = loading;
    loading = null;
    old?.then((engine) => engine.worker?.terminate()).catch(() => {});
    throw Error('Could not convert ' + name + '. ' + e.message);
  } finally {
    clearTimeout(timer);
  }
}
