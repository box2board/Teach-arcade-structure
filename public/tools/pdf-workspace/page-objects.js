// Load the local engine only for object-level editing and editable slide exports.
let engine;
async function initialize() {
  const { init } = await import('./modules/index.browser.js');
  const response = await fetch(
    new URL('./modules/pdfium.wasm', import.meta.url),
  );
  if (!response.ok) throw Error('Unable to load the local PDF editor.');
  const api = await init({ wasmBinary: await response.arrayBuffer() });
  api.PDFiumExt_Init();
  return api;
}
export async function openObjects(bytes) {
  const api = await (engine ??= initialize().catch((error) => {
      engine = null;
      throw error;
    })),
    mem = api.pdfium;
  const alloc = (size) => {
    const p = mem._malloc(size);
    if (!p) throw Error('Insufficient memory. Try a shorter page range.');
    return p;
  };
  const ptr = alloc(bytes.length);
  mem.HEAPU8.set(bytes, ptr);
  const doc = api.FPDF_LoadMemDocument(ptr, bytes.length, '');
  if (!doc) {
    mem._free(ptr);
    throw Error('Could not read the PDF objects.');
  }
  function inspect(index, viewport, fn) {
    const page = api.FPDF_LoadPage(doc, index);
    if (!page) throw Error('Could not read page ' + (index + 1));
    let scratch, textPage;
    try {
      scratch = alloc(256);
      textPage = api.FPDFText_LoadPage(page);
      const objects = [];
      const count = api.FPDFPage_CountObjects(page);
      for (let i = 0; i < count; i++) {
        const obj = api.FPDFPage_GetObject(page, i);
        if (
          api.FPDFPageObj_GetType(obj) !== 1 ||
          api.FPDFTextObj_GetTextRenderMode(obj) !== 0
        )
          continue;
        const length = api.FPDFTextObj_GetText(obj, textPage, 0, 0);
        if (length < 4 || length > 131072) continue;
        const buf = alloc(length);
        let text;
        try {
          api.FPDFTextObj_GetText(obj, textPage, buf, length);
          text = new TextDecoder('utf-16le').decode(
            mem.HEAPU8.subarray(buf, buf + length - 2),
          );
        } finally {
          mem._free(buf);
        }
        if (!text.trim() || /[\u0000\ufffd]/.test(text)) continue;
        const floats = (n) =>
          Array.from(new Float32Array(mem.HEAPU8.buffer, scratch, n));
        if (!api.FPDFPageObj_GetMatrix(obj, scratch)) continue;
        const [a, b, c, d, x, y] = pdfjsLib.Util.transform(
          viewport.transform,
          floats(6),
        );
        if (!api.FPDFTextObj_GetFontSize(obj, scratch)) continue;
        const size = floats(1)[0] * Math.hypot(c, d);
        if (
          !api.FPDFPageObj_GetBounds(
            obj,
            scratch,
            scratch + 4,
            scratch + 8,
            scratch + 12,
          )
        )
          continue;
        const bounds = viewport.convertToViewportRectangle(floats(4));
        const width = Math.abs(bounds[2] - bounds[0]);
        const font = api.FPDFTextObj_GetFont(obj);
        const len = api.FPDFFont_GetBaseFontName(font, scratch, 256);
        const family =
          len > 1 && len <= 256
            ? new TextDecoder().decode(
                mem.HEAPU8.subarray(scratch, scratch + len - 1),
              )
            : '';
        const fill = api.FPDFPageObj_GetFillColor(
          obj,
          scratch,
          scratch + 4,
          scratch + 8,
          scratch + 12,
        );
        const rgba = fill
          ? Array.from(new Uint32Array(mem.HEAPU8.buffer, scratch, 4))
          : [0, 0, 0, 255];
        const color = rgba
          .slice(0, 3)
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('');
        objects.push({
          obj,
          text,
          x,
          y,
          size,
          width,
          angle: Math.atan2(b, a),
          family,
          bold:
            /bold|black/i.test(family) || api.FPDFFont_GetWeight(font) >= 600,
          italic: /italic|oblique/i.test(family),
          color,
          alpha: rgba[3],
        });
      }
      api.FPDFText_ClosePage(textPage);
      textPage = 0;
      return fn(objects, page);
    } finally {
      if (textPage) api.FPDFText_ClosePage(textPage);
      if (scratch) mem._free(scratch);
      api.FPDF_ClosePage(page);
    }
  }
  function strip(viewport, targets) {
    inspect(0, viewport, (objects, page) => {
      const picked = new Set();
      for (const target of targets) {
        const match = objects.find(
          (o) =>
            o.text === target.original &&
            Math.hypot(o.x - target.x, o.y - target.y) < 1 &&
            !picked.has(o.obj),
        );
        if (!match)
          throw Error(
            'This line uses multiple text objects. Use visual replacement for this page.',
          );
        picked.add(match.obj);
      }
      for (const obj of picked) {
        if (!api.FPDFPage_RemoveObject(page, obj))
          throw Error('This text cannot be removed.');
        api.FPDFPageObj_Destroy(obj);
      }
      if (!api.FPDFPage_GenerateContent(page))
        throw Error('Could not rewrite this page.');
    });
    const writer = api.PDFiumExt_OpenFileWriter();
    try {
      if (!api.FPDF_SaveAsCopy(doc, writer, 2))
        throw Error('Could not save edited objects.');
      const size = api.PDFiumExt_GetFileWriterSize(writer),
        p = alloc(size);
      try {
        api.PDFiumExt_GetFileWriterData(writer, p, size);
        return mem.HEAPU8.slice(p, p + size);
      } finally {
        mem._free(p);
      }
    } finally {
      api.PDFiumExt_CloseFileWriter(writer);
    }
  }
  function slide(index, viewport) {
    return inspect(index, viewport, (objects, page) => {
      const labels = objects.filter(
        (o) =>
          Math.abs(o.angle) < 0.005 &&
          o.alpha === 255 &&
          o.size >= 3 &&
          o.size < 400 &&
          o.width > 0 &&
          o.x >= -1 &&
          o.y > 0 &&
          o.x + o.width <= viewport.width + 3 &&
          o.y <= viewport.height + 3,
      );
      const items = labels.filter((o) =>
        api.FPDFPageObj_SetIsActive(o.obj, false),
      );
      const scale = Math.min(
        2,
        2100 / Math.max(viewport.width, viewport.height),
      );
      const w = Math.ceil(viewport.width * scale),
        h = Math.ceil(viewport.height * scale);
      const bitmap = api.FPDFBitmap_Create(w, h, 0);
      if (!bitmap) throw Error('Cannot render slide background.');
      try {
        api.FPDFBitmap_FillRect(bitmap, 0, 0, w, h, 0xffffffff);
        api.FPDF_RenderPageBitmap(bitmap, page, 0, 0, w, h, 0, 17);
        const buf = api.FPDFBitmap_GetBuffer(bitmap);
        const rgba = new Uint8ClampedArray(mem.HEAPU8.buffer, buf, w * h * 4);
        for (let j = 3; j < rgba.length; j += 4) rgba[j] = 255;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
        const background = canvas.toDataURL('image/png');
        canvas.width = 0;
        return { background, items };
      } finally {
        api.FPDFBitmap_Destroy(bitmap);
      }
    });
  }
  return {
    strip,
    slide,
    inspect,
    close() {
      api.FPDF_CloseDocument(doc);
      mem._free(ptr);
    },
  };
}
