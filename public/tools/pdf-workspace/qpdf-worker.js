importScripts('modules/qpdf.js');
onmessage = async ({ data: { bytes, args } }) => {
  try {
    const q = await Module({
      noInitialRun: true,
      locateFile: () => new URL('modules/qpdf.wasm', location.href).href,
      printErr: () => {},
    });
    q.FS.writeFile('/in.pdf', bytes);
    const code = q.callMain([...args, '/in.pdf', '/out.pdf']);
    if (code && code !== 3) throw Error();
    const out = q.FS.readFile('/out.pdf');
    postMessage(out, [out.buffer]);
  } catch {
    postMessage(null);
  }
};
