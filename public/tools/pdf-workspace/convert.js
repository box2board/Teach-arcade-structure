import { view, render, script, canvas, tiff, zip, encode } from './io.js';
import { documentBytes } from './documents.js';
const $ = (id) => document.getElementById(id);
async function image(c, type) {
  const { width: w, height: h } = c;
  if (type === 'svgImage')
    return encode(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><image width="100%" height="100%" href="${c.toDataURL()}"/></svg>`,
    );
  if (['png', 'webp', 'jpg'].includes(type)) {
    const b = await new Promise((resolve) =>
      c.toBlob(resolve, type === 'jpg' ? 'image/jpeg' : 'image/' + type, 0.92),
    );
    return new Uint8Array(await b.arrayBuffer());
  }
  const data = c.getContext('2d').getImageData(0, 0, w, h).data;
  if (type === 'gif') {
    const { GIFEncoder, quantize, applyPalette } =
      await import('./modules/gifenc.esm.js');
    const palette = quantize(data, 256),
      gif = GIFEncoder();
    gif.writeFrame(applyPalette(data, palette), w, h, { palette });
    gif.finish();
    return gif.bytes();
  }
  if (type === 'tiff')
    return new Uint8Array((await tiff()).encodeImage(data.buffer, w, h));
  const bytes = new Uint8Array(54 + data.length),
    dv = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  for (const [offset, value] of [
    [2, bytes.length],
    [10, 54],
    [14, 40],
    [18, w],
    [22, -h],
    [26, 1 + 32 * 65536],
    [34, data.length],
  ])
    dv.setInt32(offset, value, true);
  for (let i = 0; i < data.length; i += 4) {
    bytes[i + 54] = data[i + 2];
    bytes[i + 55] = data[i + 1];
    bytes[i + 56] = data[i];
    bytes[i + 57] = 255;
  }
  return bytes;
}
async function embedded(page, save) {
  const ops = await page.getOperatorList();
  const seen = new Set();
  const stack = [];
  let matrix = page.getViewport({ scale: 1 }).transform;
  for (const [i, op] of ops.fnArray.entries()) {
    if (op === pdfjsLib.OPS.save) stack.push(matrix);
    if (op === pdfjsLib.OPS.restore) matrix = stack.pop() || matrix;
    if (op === pdfjsLib.OPS.transform)
      matrix = pdfjsLib.Util.transform(matrix, ops.argsArray[i]);
    const { paintImageXObject, paintInlineImageXObject } = pdfjsLib.OPS;
    if (op !== paintImageXObject && op !== paintInlineImageXObject) continue;
    const key = ops.argsArray[i][0];
    if (seen.has(key)) continue;
    seen.add(key);
    const obj =
      op === paintInlineImageXObject
        ? key
        : await new Promise((resolve) =>
            (key.startsWith('g_') ? page.commonObjs : page.objs).get(
              key,
              resolve,
            ),
          );
    if (!obj) continue;
    const { width: w, height: h, data, bitmap } = obj,
      c = canvas(w, h),
      ctx = c.getContext('2d');
    if (bitmap) ctx.drawImage(bitmap, 0, 0);
    else {
      const pixels = ctx.createImageData(w, h);
      for (let j = 0; j < w * h; j++) {
        const stride =
          data.length === w * h * 4 ? 4 : data.length === w * h * 3 ? 3 : 0;
        const bit =
          data[Math.floor(j / w) * Math.ceil(w / 8) + Math.floor((j % w) / 8)] &
          (128 >> ((j % w) % 8));
        for (let k = 0; k < 3; k++)
          pixels.data[j * 4 + k] = stride
            ? data[j * stride + k]
            : bit
              ? 255
              : 0;
        pixels.data[j * 4 + 3] = stride === 4 ? data[j * 4 + 3] : 255;
      }
      ctx.putImageData(pixels, 0, 0);
    }
    save(await image(c, 'png'), {
      width: w,
      height: h,
      y: Math.min(matrix[5], matrix[5] + matrix[3]),
    });
    c.width = 0;
  }
}
async function vectorPage(page) {
  const ops = await page.getOperatorList();
  const graphics = new pdfjsLib.SVGGraphics(page.commonObjs, page.objs, true);
  graphics.embedFonts = true;
  const svg = await graphics.getSVG(ops, page.getViewport({ scale: 1 }));
  if (!svg.querySelector('path,rect,text,image,ellipse,line,polygon'))
    throw Error('No vector content found. Choose image SVG.');
  return encode(new XMLSerializer().serializeToString(svg));
}
export async function convert(bytes, type, notify, signal, numbers) {
  const checkpoint = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    signal?.throwIfAborted();
  };
  const structured = ['xlsx', 'docx', 'csv'].includes(type);
  if (['ai', 'searchable', 'ocr', 'ocrdoc'].includes(type)) {
    const { releaseOffice } = await import('./office.js');
    releaseOffice();
  }
  const readingScan = type === 'ai' && $('readScans').checked;
  const ocr = readingScan || ['ocr', 'ocrdoc', 'searchable'].includes(type);
  const pages = [];
  const { pageRows, csv } = await import('./layout.js');
  const { workbook, word, addSlide } = await import('./office-export.js');
  let objects, source;

  if (type === 'pdfa') {
    // Office wraps imported PDFs in Form XObjects. Unembedded fonts inside
    // those objects fail PDF/A even when the outer file has the right XMP.
    const input = await view(bytes);
    const flat = await PDFLib.PDFDocument.create();
    let size = 0;
    try {
      for (let i = 1; i <= input.numPages; i++) {
        await checkpoint();
        notify('Preparing archival image ' + i + ' of ' + input.numPages);
        const page = await input.getPage(i);
        const { width, height } = page.getViewport({ scale: 1 });
        const c = await render(
          page,
          Math.min(
            3,
            4800 / Math.max(width, height),
            Math.sqrt(9000000 / (width * height)),
          ),
        );
        const jpg = await image(c, 'jpg');
        c.width = 0;
        page.cleanup();
        size += jpg.byteLength;
        if (size > 60000000)
          throw Error('Select a smaller archival page range.');
        const embedded = await flat.embedJpg(jpg);
        flat.addPage([width, height]).drawImage(embedded, { width, height });
      }
    } finally {
      await input.destroy();
    }
    await checkpoint();
    const { archive } = await import('./archive.js');
    return [await archive(flat), 'pdf'];
  }
  const pdf = await view(bytes, type === 'svg'),
    files = {},
    texts = [];
  const searchable =
    type === 'searchable' ? await PDFLib.PDFDocument.create() : null;
  let worker,
    deck,
    total = 0;
  const save = (data, ext) => {
    total += data.length;
    if (total > 180000000)
      throw Error('Output too large. Choose a smaller page range.');
    files[
      'page-' +
        String(Object.keys(files).length + 1).padStart(3, '0') +
        '.' +
        ext
    ] = data;
  };
  try {
    async function getWorker() {
      if (worker) return worker;
      if (!window.Tesseract) await script('tesseract.min');
      const url = new URL('modules/', import.meta.url).href;
      const languages = readingScan
        ? ['eng']
        : [$('language').value, $('secondLanguage').value].filter(
            (v, i, a) => v && a.indexOf(v) === i,
          );
      notify('Loading OCR · ' + languages.join(' + '));
      worker = await Tesseract.createWorker(languages, 1, {
        workerPath: url + 'worker.min.js',
        corePath: url + 'tesseract-core-lstm.wasm.js',
        langPath: url.slice(0, -1),
        workerBlobURL: false,
        cacheMethod: 'none',
      });
      return worker;
    }
    if (type === 'pptx') {
      if (!window.PptxGenJS) await script('pptxgen.bundle');
      deck = new PptxGenJS();
      deck.layout = 'LAYOUT_WIDE';
      if (!$('flatSlide').checked)
        objects = await (await import('./page-objects.js')).openObjects(bytes);
    }
    for (let i = 1; i <= pdf.numPages; i++) {
      await checkpoint();
      const progress = 'Page ' + i + ' of ' + pdf.numPages;
      notify(progress + ' · Converting…');
      const page = await pdf.getPage(i),
        viewport = page.getViewport({ scale: 1 });
      if (structured) {
        const rows = await pageRows(page),
          pictures = [];
        if (type === 'docx') {
          await embedded(page, (bytes, geometry) => {
            total += bytes.length;
            if (total > 130000000) throw Error('Choose a smaller page range.');
            pictures.push({ bytes, ...geometry });
          });
        }
        pages.push({ rows, pictures });
      } else if (ocr) {
        const native =
          readingScan || $('skipDigital').checked
            ? (await page.getTextContent()).items
                .map((t) => t.str + (t.hasEOL ? '\n' : ' '))
                .join('')
                .trim()
            : '';
        if (native) {
          texts.push(native);
          if (searchable) {
            source ??= await PDFLib.PDFDocument.load(bytes);
            const [copy] = await searchable.copyPages(source, [i - 1]);
            searchable.addPage(copy);
          }
        } else {
          await getWorker();
          await checkpoint();
          notify(progress + ' · Recognizing text…');
          const scale = Math.min(
            Number($('ocrScale').value),
            Math.sqrt(12000000 / (viewport.width * viewport.height)),
            4200 / Math.max(viewport.width, viewport.height),
          );
          const c = await render(page, scale);
          if ($('cleanScan').checked) {
            const ctx = c.getContext('2d');
            ctx.filter = 'grayscale(1) contrast(1.45)';
            ctx.drawImage(c, 0, 0);
          }
          const { data } = await worker.recognize(
            c,
            {},
            searchable ? { pdf: true, text: true } : { text: true },
          );
          c.width = 0;
          texts.push(data.text);
          if (searchable) {
            const part = await PDFLib.PDFDocument.load(data.pdf);
            const [copy] = await searchable.copyPages(part, [0]);
            const before = copy.getSize();
            copy.scale(
              viewport.width / before.width,
              viewport.height / before.height,
            );
            searchable.addPage(copy);
          }
        }
      } else if (type === 'images')
        await embedded(page, (data) => save(data, 'png'));
      else if (type === 'svg' && !$('flatSvg').checked) {
        save(await vectorPage(page), 'svg');
      } else if (objects) {
        const slide = objects.slide(i - 1, viewport);
        total += slide.background.length;
        if (total > 160000000) throw Error('Choose a smaller page range.');
        addSlide(deck, viewport, slide);
      } else if (
        ['jpg', 'png', 'webp', 'gif', 'tiff', 'bmp', 'svg', 'pptx'].includes(
          type,
        )
      ) {
        const c = await render(
          page,
          Math.min(1.75, 3500 / Math.max(viewport.width, viewport.height)),
        );
        if (deck)
          addSlide(deck, viewport, {
            background: c.toDataURL('image/jpeg', 0.92),
            items: [],
          });
        else save(await image(c, type === 'svg' ? 'svgImage' : type), type);
        c.width = 0;
      } else {
        const { items } = await page.getTextContent();
        let line = '',
          last;
        for (const part of items) {
          if (last && !last.hasEOL) {
            const gap = part.transform[4] - last.transform[4] - last.width;
            if (Math.abs(part.transform[5] - last.transform[5]) > 4)
              line += '\n';
            else if (gap > 10) line += '\t';
            else if (gap > 1) line += ' ';
          }
          line += part.str + (part.hasEOL ? '\n' : '');
          last = part;
        }
        texts.push(line);
      }
      page.cleanup();
    }
    await checkpoint();
    if (structured) {
      if (!pages.some((p) => p.rows.length || p.pictures.length))
        throw Error('No readable content. Try OCR for scans.');
      if (type === 'docx') return [word(pages), type];
      const sheets = pages.map((p) => p.rows);
      return [type === 'xlsx' ? workbook(sheets) : encode(csv(sheets)), type];
    }
    if (searchable) return [await searchable.save(), 'pdf'];
    if (deck)
      return [
        new Uint8Array(await deck.write({ outputType: 'arraybuffer' })),
        'pptx',
      ];
    const result = Object.values(files);
    if (result.length)
      return result.length === 1
        ? [result[0], type === 'images' ? 'png' : type]
        : [zip(files), 'zip'];
    if (type === 'images') throw Error('No embedded images found.');
    const text = texts.join('\n\n').trim();
    if (!text)
      throw Error(
        type === 'ai'
          ? 'No readable text. Enable scan recognition or try a clearer scan.'
          : 'No readable text. Try OCR for scans.',
      );
    if (type === 'ai') {
      await worker?.terminate();
      worker = null;
      await (
        await import('./reading.js')
      ).readAI(texts, numbers, notify, signal);
      return;
    }
    if (type === 'mobi')
      return [(await import('./ebooks.js')).book(text), 'mobi'];
    if (type === 'ocrdoc')
      return [
        word(
          texts.map((s) => ({
            pictures: [],
            rows: s
              .split('\n')
              .map((text, y) => ({ y, cells: [{ text, size: 11 }] })),
          })),
        ),
        'docx',
      ];
    return [documentBytes(text, type), type === 'ocr' ? 'txt' : type];
  } finally {
    objects?.close();
    await worker?.terminate();
    await pdf.destroy();
  }
}
