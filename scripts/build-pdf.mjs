import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
const dest = 'public/tools/pdf-workspace/modules/';
await mkdir(dest, { recursive: true });
const assets = {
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
let notices = '';
for (const [name, paths] of Object.entries(assets)) {
  const dir = 'node_modules/' + name + '/';
  const { version, license } = JSON.parse(await readFile(dir + 'package.json'));
  for (const path of paths)
    await copyFile(dir + path, dest + path.split('/').pop());
  notices +=
    name +
    ' ' +
    version +
    ' ' +
    license +
    ' https://registry.npmjs.org/' +
    name +
    '/-/' +
    name.split('/').pop() +
    '-' +
    version +
    '.tgz\n';
  if (name === 'heic-to')
    notices += 'https://www.gnu.org/licenses/lgpl-3.0.txt\n';
  else if (name !== '@tesseract.js-data/eng')
    notices += await readFile(
      dir +
        (['gifenc', 'tesseract.js'].includes(name) ? 'LICENSE.md' : 'LICENSE'),
      'utf8',
    );
  notices += '\n\n';
}
await writeFile(dest + 'licenses.txt', notices);
