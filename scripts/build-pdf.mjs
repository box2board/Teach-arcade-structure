import { gzipSync } from 'node:zlib';
import { cp, mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
const dest = 'public/tools/pdf-workspace/modules/';
await mkdir(dest, { recursive: true });
await (
  await import('esbuild')
).build({
  // Only use decoder source. Its upstream install script installs the unrelated viewer and Cypress.
  entryPoints: [
    'scripts/pdf-decoder/node_modules/djvujs-dist/library/src/DjVuDocument.js',
  ],
  bundle: true,
  format: 'esm',
  outfile: dest + 'djvu.js',
});
for (const path of [
  'dist/libredwg-web.js',
  'wasm/libredwg-web.wasm',
  'wasm/libredwg-web.js',
])
  await cp('node_modules/@mlightcad/libredwg-web/' + path, dest + path);
const assets = {
  '@embedpdf/pdfium': [
    'dist/index.browser.js',
    'dist/pdfium.wasm',
    'LICENSE.pdfium',
  ],
  'djvujs-dist': ['GNU_GPL_v2', 'THE_UNLICENSE'],
  '@mlightcad/libredwg-web': [],
  '@file-viewer/renderer-chm': [
    'dist/chm_wasm.js',
    'dist/chm_wasm_bg.wasm',
    'THIRD_PARTY_NOTICES.md',
    'rust/THIRD_PARTY_LICENSES.md',
  ],
  'libarchive.js': [
    'dist/libarchive.js',
    'dist/libarchive.wasm',
    'dist/worker-bundle.js',
  ],
  pngjs: [],
  'postal-mime': [],
  cfb: ['dist/cfb.min.js'],
  'dxf-parser': ['dist/dxf-parser.js'],
  '@matbee/libreoffice-converter': [
    'dist/browser.worker.global.js',
    'wasm/soffice.js',
    'wasm/soffice.worker.js',
  ],

  '@neslinesli93/qpdf-wasm': ['dist/qpdf.js', 'dist/qpdf.wasm'],
  fflate: ['esm/browser.js'],
  'tesseract.js': [
    'dist/tesseract.min.js',
    'dist/worker.min.js',
    'dist/worker.min.js.LICENSE.txt',
    'dist/tesseract.min.js.LICENSE.txt',
  ],
  'tesseract.js-core': ['tesseract-core-lstm.wasm.js'],
  '@tesseract.js-data/eng': ['4.0.0_best_int/eng.traineddata.gz'],
  pptxgenjs: ['dist/pptxgen.bundle.js'],
  pako: ['dist/pako.min.js'],
  utif: ['UTIF.js'],
  gifenc: ['dist/gifenc.esm.js'],
  'heic-to': ['dist/csp/heic-to.js'],
};
for (const lang of [
  'spa',
  'fra',
  'ita',
  'deu',
  'por',
  'ara',
  'chi_sim',
  'chi_tra',
  'jpn',
  'kor',
  'rus',
  'ukr',
  'hin',
  'vie',
  'pol',
  'nld',
  'tur',
])
  assets['@tesseract.js-data/' + lang] = [
    '4.0.0_best_int/' + lang + '.traineddata.gz',
  ];
await cp('node_modules/postal-mime/dist/esm', dest + 'mail', {
  recursive: true,
});
const office = 'node_modules/@matbee/libreoffice-converter/';
await copyFile(office + 'dist/browser.js', dest + 'office.js');
for (const suffix of ['wasm', 'data']) {
  const name = 'soffice.' + suffix;
  await writeFile(
    dest + name + '.bin',
    gzipSync(await readFile(office + 'wasm/' + name), { level: 4 }),
  );
}
let notices =
  'PDF.js · vendor/pdfjs-LICENSE\npdf-lib · vendor/pdf-lib-LICENSE.md\n\n';
for (const [name, paths] of Object.entries(assets)) {
  const dir =
    (name === 'djvujs-dist' ? 'scripts/pdf-decoder/' : '') +
    'node_modules/' +
    name +
    '/';
  const { version, license } = JSON.parse(await readFile(dir + 'package.json'));
  for (const path of paths)
    await copyFile(dir + path, dest + path.split('/').pop());
  notices +=
    name +
    ' ' +
    version +
    ' ' +
    (name === 'djvujs-dist' ? 'GPL-2.0 (library/src)' : license) +
    ' https://registry.npmjs.org/' +
    name +
    '/-/' +
    name.split('/').pop() +
    '-' +
    version +
    '.tgz\n';
  if (name === 'djvujs-dist')
    notices +=
      (await readFile(dir + 'LICENSE.md', 'utf8')) +
      '\n' +
      (await readFile(dir + 'GNU_GPL_v2', 'utf8'));
  else if (name === '@mlightcad/libredwg-web')
    notices +=
      'https://www.gnu.org/licenses/gpl-3.0.txt https://github.com/mlightcad/libredwg-web\n';
  else if (name === 'heic-to')
    notices += 'https://www.gnu.org/licenses/lgpl-3.0.txt\n';
  else if (name === '@matbee/libreoffice-converter')
    notices +=
      'https://www.mozilla.org/MPL/2.0/ https://www.libreoffice.org/about-us/licenses/ https://github.com/matbeedotcom/libreoffice-document-converter\n';
  else if (name === 'postal-mime')
    notices += await readFile(dir + 'LICENSE.txt', 'utf8');
  else if (!name.startsWith('@tesseract.js-data/'))
    notices += await readFile(
      dir +
        (['gifenc', 'tesseract.js'].includes(name) ? 'LICENSE.md' : 'LICENSE'),
      'utf8',
    );
  notices += '\n\n';
}

// Browser-only reading engines. Keep the optional model data out of the initial page.
const deps = 'scripts/pdf-decoder/node_modules/';
const ai = 'public/assets/ai/runtime/';
await mkdir(ai, { recursive: true });
for (const file of [
  'transformers.min.js',
  'ort-wasm-simd.wasm',
  'ort-wasm.wasm',
])
  await copyFile(deps + '@xenova/transformers/dist/' + file, ai + file);
await copyFile(
  deps + '@xenova/transformers/LICENSE',
  ai + 'transformers-LICENSE.txt',
);
await cp(deps + '@browsermt/bergamot-translator/worker', ai + 'worker', {
  recursive: true,
});
const registry = {};
for (const lang of ['es', 'fr', 'it', 'pt']) {
  const dir = deps + '@langle/mt-en-' + lang + '/';
  const { files, gemmPrecision } = JSON.parse(
    await readFile(dir + 'manifest.json'),
  );
  const target = ai + lang + '/';
  await mkdir(target, { recursive: true });
  registry[lang] = { files, gemmPrecision };
  for (const file of Object.values(files))
    for (const { path } of file.parts)
      await copyFile(dir + path, target + path);
  await copyFile(dir + 'README.md', target + 'sources.txt');
  await copyFile(dir + 'LICENSE', target + 'LICENSE.txt');
}
await writeFile(ai + 'registry.json', JSON.stringify(registry));
await writeFile(
  dest + 'licenses.txt',
  notices +
    '\nTransformers.js 2.17.2 Apache-2.0 • /assets/ai/runtime/transformers-LICENSE.txt\nONNX Runtime Web 1.14.0 MIT https://github.com/microsoft/onnxruntime/blob/v1.14.0/LICENSE\nBergamot 0.4.9 MPL-2.0 https://github.com/browsermt/bergamot-translator https://registry.npmjs.org/@browsermt/bergamot-translator/-/bergamot-translator-0.4.9.tgz\nMozilla translation models MPL-2.0 • sources and licenses under /assets/ai/runtime/{es,fr,it,pt}/\n',
);
