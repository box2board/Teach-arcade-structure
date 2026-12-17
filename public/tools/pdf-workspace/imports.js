import {
  unpack,
  textContent,
  addImage,
  addText,
  canvas,
  script,
  ext,
  encode,
} from './io.js';
const ordered = (list) =>
  list.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
async function drawing(doc, bytes, type) {
  let entities;
  if (type === 'dxf') {
    if (!window.DxfParser) await script('dxf-parser');
    entities = new DxfParser().parseSync(
      new TextDecoder().decode(bytes),
    ).entities;
  } else {
    const { LibreDwg, Dwg_File_Type } =
      await import('./modules/dist/libredwg-web.js');
    const reader = await LibreDwg.create(
      new URL('modules/wasm', import.meta.url).href,
    );
    const file = reader.dwg_read_data(bytes.buffer, Dwg_File_Type.DWG);
    try {
      entities = reader.convert(file).entities;
    } finally {
      reader.dwg_free(file);
    }
  }
  const lines = [],
    circles = [];
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity;
  const bounds = ({ x, y }) => {
    left = Math.min(left, x);
    bottom = Math.min(bottom, y);
    right = Math.max(right, x);
    top = Math.max(top, y);
  };
  for (const e of entities) {
    if (e.type === 'CIRCLE') {
      const {
        center: { x, y },
        radius: r,
      } = e;
      bounds({ x: x - r, y: y - r });
      bounds({ x: x + r, y: y + r });
      circles.push(e);
    } else if (['LINE', 'POLYLINE', 'LWPOLYLINE'].includes(e.type)) {
      const vertices = e.vertices || [e.startPoint, e.endPoint];
      if (!vertices.every((p) => p && isFinite(p.x) && isFinite(p.y))) continue;
      vertices.forEach(bounds);
      for (let j = 1; j < vertices.length; j++)
        lines.push([vertices[j - 1], vertices[j]]);
      if (e.shape && vertices.length > 1)
        lines.push([vertices.at(-1), vertices[0]]);
    }
  }
  if (!lines.length && !circles.length)
    throw Error('Drawing contains no supported lines or circles.');
  const page = doc.addPage([792, 612]),
    scale = Math.min(730 / (right - left || 1), 550 / (top - bottom || 1));
  const xy = (p) => ({
    x: 396 + (p.x - (left + right) / 2) * scale,
    y: 306 + (p.y - (top + bottom) / 2) * scale,
  });
  for (const [a, b] of lines)
    page.drawLine({ start: xy(a), end: xy(b), thickness: 0.7 });
  for (const e of circles)
    page.drawCircle({
      ...xy(e.center),
      size: e.radius * scale,
      borderWidth: 0.7,
      borderColor: PDFLib.rgb(0, 0, 0),
    });
}
async function legacy(bytes, type) {
  if (!window.CFB) await script('cfb.min');
  const file = CFB.read(bytes, { type: 'array' });
  const entry = (n) => {
    const data = CFB.find(file, n)?.content;
    return data ? Uint8Array.from(data) : null;
  };
  if (type === 'pub' || type === 'wps') {
    const stream =
      type === 'wps'
        ? entry('CONTENTS')
        : entry('Quill/QuillSub/CONTENTS') || entry('/Quill/QuillSub/CONTENTS');
    if (!stream) throw Error('No readable Quill text stream.');
    const dv = new DataView(stream.buffer, stream.byteOffset, stream.length);
    for (let i = 0; i + 24 < stream.length && i < 65536; i++) {
      if (dv.getUint32(i) !== 0x54455854) continue;
      const start = dv.getUint32(i + 14, true),
        size = dv.getUint32(i + 18, true);
      if (start >= 512 && size > 0 && start + size <= stream.length)
        return new TextDecoder('utf-16le')
          .decode(stream.slice(start, start + size))
          .replaceAll('\r', '\n');
    }
    throw Error('No supported Quill text found.');
  }
  const header = entry('FileHeader');
  if (!header || header[36] & 2)
    throw Error('Requires an unlocked HWP 5 file.');
  const parts = [];
  let total = 0;
  for (const path of ordered(
    file.FullPaths.filter((n) => /BodyText\/Section\d+$/.test(n)),
  )) {
    let data = entry(path);
    if (header[36] & 1) {
      const reader = new Blob([data.slice(0, -8)])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'))
        .getReader();
      const chunks = [];
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > 40000000) {
          reader.cancel();
          throw Error('Document too large');
        }
        chunks.push(value);
      }
      data = new Uint8Array(await new Blob(chunks).arrayBuffer());
    }
    const v = new DataView(data.buffer, data.byteOffset, data.length);
    for (let j = 0; j + 4 <= data.length;) {
      const rec = v.getUint32(j, true);
      j += 4;
      let len = rec >>> 20;
      if (len === 4095) {
        len = v.getUint32(j, true);
        j += 4;
      }
      if ((rec & 1023) === 67)
        parts.push(
          new TextDecoder('utf-16le')
            .decode(data.slice(j, j + len))
            .replace(/[\x00-\x1f]/g, ' '),
        );
      j += len;
    }
  }
  return parts.join('\n');
}
export async function extra(doc, bytes, type, limit, file) {
  if (['dwg', 'dxf'].includes(type)) return drawing(doc, bytes, type);
  if (type === 'djvu' || type === 'djv') {
    const Djvu = (await import('./modules/djvu.js')).default;
    const source = new Djvu(bytes.buffer);
    if (source.getPagesQuantity() > limit) throw Error('Too many pages.');
    for (let i = 1; i <= source.getPagesQuantity(); i++) {
      const page = await source.getPage(i);
      const c = canvas(page.getWidth(), page.getHeight());
      const img = page.getImageData();
      c.width = img.width;
      c.height = img.height;
      c.getContext('2d').putImageData(img, 0, 0);
      const pic = await doc.embedPng(c.toDataURL());
      const fit = pic.scale(Math.min(612 / img.width, 792 / img.height));
      doc.addPage([fit.width, fit.height]).drawImage(pic, fit);
      c.width = 0;
    }
    return;
  }
  if (type === 'cbr') {
    const { Archive } = await import('./modules/libarchive.js');
    Archive.init({
      workerUrl: new URL('modules/worker-bundle.js', import.meta.url).href,
    });
    const archive = await Archive.open(file);
    try {
      const list = (await archive.getFilesArray()).filter((e) =>
        /\.(png|webp|jpe?g)$/i.test(e.file.name),
      );
      if (
        list.length > limit ||
        list.reduce((a, e) => a + e.file.size, 0) > 60000000
      )
        throw Error('Comic is too large.');
      list.sort((a, b) =>
        a.file.name.localeCompare(b.file.name, 'en', { numeric: true }),
      );
      for (const item of list) {
        const page = await item.file.extract();
        await addImage(
          doc,
          new Uint8Array(await page.arrayBuffer()),
          ext(page.name),
          limit,
        );
      }
    } finally {
      await archive.close();
    }
    return;
  }
  if (type === 'pages') {
    const parts = unpack(bytes, (n) =>
      /^(QuickLook\/Preview.pdf|preview.jpg)$/i.test(n),
    );
    const pdf = Object.keys(parts).find((n) => /pdf$/i.test(n));
    if (pdf) {
      const old = await PDFLib.PDFDocument.load(parts[pdf]);
      if (old.getPageCount() > limit) throw Error('Too many pages');
      for (const page of await doc.copyPages(old, old.getPageIndices()))
        doc.addPage(page);
    } else if (
      parts['preview.jpg'] &&
      confirm(
        'This Pages document only includes a cover preview. Import just that image?',
      )
    )
      await addImage(doc, parts['preview.jpg'], 'jpg', limit);
    else throw Error('No embedded printable Pages preview.');
    return;
  }
  let text = '';
  if (type === 'eml') {
    const Mail = (await import('./modules/mail/postal-mime.js')).default;
    const mail = await Mail.parse(bytes);
    text = [
      mail.subject,
      mail.from?.address,
      mail.date,
      '',
      mail.text || textContent(encode(mail.html || ''), 'html'),
    ].join('\n');
  } else if (type === 'mobi')
    text = textContent((await import('./ebooks.js')).unpackBook(bytes), 'html');
  else if (type === 'xps' || type === 'oxps') {
    const entries = unpack(bytes, (n) => /\.fpage$/i.test(n));
    text = ordered(Object.keys(entries))
      .map((n) =>
        Array.from(
          new DOMParser()
            .parseFromString(
              new TextDecoder().decode(entries[n]),
              'application/xml',
            )
            .getElementsByTagNameNS('*', 'Glyphs'),
          (g) => g.getAttribute('UnicodeString'),
        ).join('\n'),
      )
      .join('\n\n');
  } else if (type === 'chm') {
    const { default: init, ChmArchive } = await import('./modules/chm_wasm.js');
    await init();
    const chm = new ChmArchive(bytes, {
      maxArchiveBytes: 26000000,
      maxEntries: 3000,
      maxEntryBytes: 4000000,
      maxTotalDecompressedBytes: 32000000,
      maxHtmlBytes: 4000000,
      maxTopics: 1000,
      maxSearchTopics: 200,
      maxSearchResults: 20,
    });
    try {
      for (const entry of chm.entries()) {
        if (/\.html?$/i.test(entry.path))
          text += textContent(chm.read(entry.path), 'html') + '\n';
        if (text.length > 600000) throw Error('Too many topics.');
      }
    } finally {
      chm.free();
    }
  } else text = await legacy(bytes, type);
  return addText(doc, text, limit);
}
