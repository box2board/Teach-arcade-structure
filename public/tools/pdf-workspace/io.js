import { unzipSync, zipSync, strToU8, strFromU8 } from './modules/browser.js';
const { PDFDocument } = PDFLib;
export const formats =
  'pdf jpg jpeg jfif png webp gif bmp svg heic heif tif tiff txt csv md xml html htm docx pptx xlsx odt ods odp epub fb2 zip cbz doc xls ppt rtf wps djvu djv dwg dxf pages pub ai chm hwp cbr eml mobi xps oxps'.split(
    ' ',
  );
export const ext = (name) => name.split('.').pop().toLowerCase();
export const zip = (files) => zipSync(files, { level: 0 });
export const encode = strToU8;
export function script(file) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'modules/' + file + '.js';
    s.onload = resolve;
    s.onerror = () => reject(Error('Could not load ' + file));
    document.head.append(s);
  });
}
export function qpdf(bytes, args) {
  return new Promise((resolve, reject) => {
    const w = new Worker('qpdf-worker.js');
    const fail = () => {
      w.terminate();
      reject(Error('PDF processing failed. Check the password and file.'));
    };
    w.onerror = fail;
    w.onmessage = (e) => {
      w.terminate();
      if (e.data) resolve(e.data);
      else fail();
    };
    w.postMessage({ bytes, args });
  });
}
export function canvas(w, h) {
  if (!(w > 0 && h > 0) || w * h > 18000000 || Math.max(w, h) > 16384)
    throw Error('Page dimensions too large');
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}
export async function view(bytes, vector = false) {
  return pdfjsLib.getDocument({
    data: bytes.slice(),
    isEvalSupported: false,
    ...(vector ? { isOffscreenCanvasSupported: false } : {}),
    enableXfa: false,
    maxImageSize: 32000000,
  }).promise;
}
export async function render(page, scale, rotation = 0) {
  const viewport = page.getViewport({
    scale,
    rotation: page.rotate + rotation,
  });
  const c = canvas(viewport.width, viewport.height);
  await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
  return c;
}
export function unpack(bytes, include) {
  let size = 0,
    count = 0;
  return unzipSync(bytes, {
    filter: (f) => {
      if (!include(f.name)) return false;
      size += f.originalSize;
      if (size > 60000000 || ++count > 500) throw Error('Archive too large');
      return true;
    },
  });
}
const parse = (bytes) =>
  new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
const nodes = (xml, name) => Array.from(xml.getElementsByTagNameNS('*', name));
export function textContent(bytes, type) {
  if (['txt', 'csv', 'md', 'xml'].includes(type)) return strFromU8(bytes);
  if (['html', 'htm'].includes(type)) {
    const template = document.createElement('template');
    template.innerHTML = strFromU8(bytes);
    template.content
      .querySelectorAll('script,style,title,template,noscript,[hidden],dialog')
      .forEach((e) => e.remove());
    template.content
      .querySelectorAll(
        'br,p,li,div,h1,h2,h3,h4,h5,h6,tr,section,article,header,footer,main,button,label,option',
      )
      .forEach((e) => e.after('\n'));
    return template.content.textContent
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .join('\n');
  }
  if (type === 'fb2')
    return nodes(parse(bytes), 'p')
      .map((p) => p.textContent)
      .join('\n');
  const parts = unpack(bytes, (n) =>
    /^(word\/document|ppt\/slides\/slide\d+|content|xl\/(sharedStrings|worksheets\/sheet\d+))\.xml$|\.x?html?$/i.test(
      n,
    ),
  );
  const strings = parts['xl/sharedStrings.xml']
    ? nodes(parse(parts['xl/sharedStrings.xml']), 'si').map(
        (e) => e.textContent,
      )
    : [];
  let budget = 600000;
  return Object.keys(parts)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .filter((n) => !n.includes('sharedStrings'))
    .map((n) => {
      if (type === 'epub') return textContent(parts[n], 'html');
      const xml = parse(parts[n]);
      if (type === 'xlsx')
        return nodes(xml, 'row')
          .map((row) => {
            const values = [];
            for (const c of nodes(row, 'c')) {
              // Empty cells are often absent from the XML. Keep later cells
              // aligned and separate cached formula results from formula text.
              const letters = c.getAttribute('r')?.match(/^[A-Z]{1,3}/)?.[0];
              let column = 0;
              for (const ch of letters || '')
                column = column * 26 + ch.charCodeAt(0) - 64;
              if (column > 16384) throw Error('Invalid spreadsheet column.');
              const index = column ? column - 1 : values.length;
              const kind = c.getAttribute('t');
              const value = nodes(c, 'v')[0]?.textContent || '';
              const formula = nodes(c, 'f')[0];
              values[index] =
                kind === 'inlineStr'
                  ? nodes(c, 't')
                      .map((t) => t.textContent)
                      .join('')
                  : formula && !value
                    ? formula.textContent
                      ? '=' + formula.textContent
                      : '[uncalculated]'
                    : kind === 's' && value
                      ? (strings[Number(value)] ?? '')
                      : kind === 'b' && value
                        ? value === '1'
                          ? 'TRUE'
                          : 'FALSE'
                        : value;
            }
            budget -= values.length * 3;
            for (const key of Object.keys(values)) budget -= values[key].length;
            if (budget < 0)
              throw Error('Spreadsheet too large. Try a smaller range.');
            return values.join('   ');
          })
          .join('\n');
      return nodes(xml, 'p')
        .map((p) => p.textContent)
        .join('\n');
    })
    .join('\n\n');
}
export async function addText(doc, text, limit) {
  if (!text.trim()) throw Error('No readable text');
  if (text.length > 600000) throw Error('Document too long');
  const font = await doc.embedFont('Helvetica'),
    allowed = new Set(font.getCharacterSet());
  let lines = [];
  const flush = async () => {
    if (doc.getPageCount() >= limit) throw Error('Too many pages');
    const p = doc.addPage([612, 792]);
    // Keep supported lines searchable even when the same page contains
    // emoji or scripts outside the built-in font's character set.
    let fallback;
    for (const [i, line] of lines.entries()) {
      if (!line.trim()) continue;
      if ([...line].every((ch) => allowed.has(ch.codePointAt(0)))) {
        const size = Math.min(11, 540 / font.widthOfTextAtSize(line, 1));
        p.drawText(line, { x: 36, y: 744 - i * 16, size, font });
      } else {
        fallback ??= canvas(1224, 1584);
        const ctx = fallback.getContext('2d');
        ctx.font = '22px sans-serif';
        ctx.fillText(line, 72, 96 + i * 32, 1080);
      }
    }
    if (fallback) {
      p.drawImage(await doc.embedPng(fallback.toDataURL()), {
        x: 0,
        y: 0,
        width: 612,
        height: 792,
      });
      fallback.width = 0;
    }
    lines = [];
  };
  for (let line of text.replaceAll('\t', '    ').split(/\r?\n/)) {
    let chars = Array.from(line);
    do {
      let n = Math.min(82, chars.length);
      if (n < chars.length) {
        const space = chars.slice(0, n).lastIndexOf(' ');
        if (space > 40) n = space + 1;
      }
      lines.push(chars.splice(0, n).join(''));
      if (lines.length === 45) await flush();
    } while (chars.length);
  }
  if (lines.length) await flush();
}
export async function tiff() {
  if (!window.UTIF) {
    await script('pako.min');
    await script('UTIF');
  }
  return window.UTIF;
}
export async function addImage(doc, bytes, type, limit) {
  const place = async (c) => {
    if (doc.getPageCount() >= limit) throw Error('Too many pages');
    const image = await doc.embedPng(c.toDataURL());
    const fit = image.scale(Math.min(576 / image.width, 756 / image.height));
    doc.addPage([612, 792]).drawImage(image, {
      x: (612 - fit.width) / 2,
      y: (792 - fit.height) / 2,
      ...fit,
    });
  };
  if (['tif', 'tiff'].includes(type)) {
    const u = await tiff();
    for (const frame of u.decode(bytes.buffer)) {
      const c = canvas(frame.t256[0], frame.t257[0]);
      u.decodeImage(bytes.buffer, frame);
      c.getContext('2d').putImageData(
        new ImageData(
          new Uint8ClampedArray(u.toRGBA8(frame)),
          c.width,
          c.height,
        ),
        0,
        0,
      );
      await place(c);
    }
    return;
  }
  let blob = new Blob([bytes], {
    type: type === 'svg' ? 'image/svg+xml' : 'application/octet-stream',
  });
  if (['heic', 'heif'].includes(type))
    blob = await (
      await import('./modules/heic-to.js')
    ).heicTo({ blob, type: 'image/png' });
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  try {
    await img.decode();
    const c = canvas(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, 0, 0);
    await place(c);
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
export async function source(file, limit) {
  const type = ext(file.name);
  if (!formats.includes(type)) throw Error('Unsupported file type');
  let bytes = new Uint8Array(await file.arrayBuffer()),
    doc;
  const required = ['doc', 'xls', 'ppt', 'rtf'].includes(type);
  const useOffice =
    required ||
    (document.getElementById('layout').checked &&
      [
        'docx',
        'xlsx',
        'pptx',
        'odt',
        'ods',
        'odp',
        'csv',
        'html',
        'htm',
      ].includes(type));
  if (useOffice) {
    if (
      !document.getElementById('layout').checked &&
      !confirm(
        'This file needs the optional Office engine (78 MB first download). Load it now?',
      )
    )
      throw Error('Import cancelled.');
    document.getElementById('status').textContent =
      'Loading Office layout engine and converting ' + file.name + '…';
    bytes = await (await import('./office.js')).office(bytes, file.name);
  }
  if (
    type === 'ai' &&
    !new TextDecoder().decode(bytes.slice(0, 1024)).includes('%PDF-')
  )
    throw Error('Save with PDF compatibility enabled in Illustrator.');
  if (type === 'pdf' || type === 'ai' || useOffice) {
    try {
      doc = await PDFDocument.load(bytes);
    } catch (e) {
      const locked = /encrypt|password/i.test(e.message);
      const password = locked
        ? prompt('Enter the password for ' + file.name)
        : '';
      if (password === null) throw Error('Cancelled');
      bytes = await qpdf(
        bytes,
        locked ? ['--password=' + password, '--decrypt'] : [],
      );
      doc = await PDFDocument.load(bytes);
    }
  } else {
    doc = await PDFDocument.create();
    const imageTypes = formats.slice(1, 13);
    if (
      'wps djvu djv dwg dxf pages pub chm hwp cbr eml mobi xps oxps'
        .split(' ')
        .includes(type)
    ) {
      await (await import('./imports.js')).extra(doc, bytes, type, limit, file);
    } else if (['zip', 'cbz'].includes(type)) {
      const entries = unpack(
        bytes,
        (n) => imageTypes.includes(ext(n)) && !n.startsWith('__MACOSX'),
      );
      for (const n of Object.keys(entries).sort((a, b) =>
        a.localeCompare(b, 'en', { numeric: true }),
      ))
        await addImage(doc, entries[n].slice(), ext(n), limit);
    } else if (imageTypes.includes(type))
      await addImage(doc, bytes, type, limit);
    else await addText(doc, textContent(bytes, type), limit);
    if (!doc.getPageCount()) throw Error('No pages or supported images');
    bytes = await doc.save();
  }
  return { doc, bytes };
}
