// The Office runtime expects uncompressed .data and .wasm responses.
// Stream the two static gzip assets inside its dedicated worker so the main
// page does not retain a second, ~237 MB decompressed copy during startup.
const fetchAsset = self.fetch.bind(self);
const types = new Map([
  [
    new URL('./modules/soffice.data.bin', self.location.href).href,
    'application/octet-stream',
  ],
  [
    new URL('./modules/soffice.wasm.bin', self.location.href).href,
    'application/wasm',
  ],
]);
self.fetch = async (input, options) => {
  const type = types.get(input instanceof Request ? input.url : String(input));
  if (!type) return fetchAsset(input, options);
  const failed = () => {
    // The loader cannot recover without both assets. Notify the UI before
    // stopping this worker so that a retry starts from an empty session.
    self.postMessage({ type: 'office-asset-error' });
    self.close();
  };
  try {
    const response = await fetchAsset(input, options);
    if (!response.ok || !response.body)
      throw Error('Office engine download failed.');
    const gzip = new DecompressionStream('gzip');
    response.body.pipeTo(gzip.writable).catch(failed);
    return new Response(gzip.readable, { headers: { 'Content-Type': type } });
  } catch {
    failed();
    // The parent discards the session. Do not start a second fetch through
    // the runtime's non-streaming fallback while the worker is closing.
    return new Promise(() => {});
  }
};
importScripts('./modules/browser.worker.global.js');
