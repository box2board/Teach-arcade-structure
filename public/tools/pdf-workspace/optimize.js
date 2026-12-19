import { canvas } from './io.js';
async function pixels(bytes, expected) {
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'))
    .getReader();
  const out = new Uint8Array(expected);
  let pos = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (pos + value.length > expected) {
      await reader.cancel();
      return null;
    }
    out.set(value, pos);
    pos += value.length;
  }
  return pos === expected ? out : null;
}
// Recompress only unmasked, 8-bit RGB images. Leave fonts, page paths,
// soft masks, unusual color spaces and images that would get larger intact.
export async function optimize(doc, notify) {
  const { PDFName, PDFRawStream } = PDFLib;
  const entries = doc.context
    .enumerateIndirectObjects()
    .filter(
      ([, obj]) =>
        obj instanceof PDFRawStream &&
        obj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'),
    );
  for (const [i, [ref, stream]] of entries.entries()) {
    const get = (k) => stream.dict.lookup(PDFName.of(k));
    const width = Number(get('Width')),
      height = Number(get('Height'));
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width * height > 14000000 ||
      Math.max(width, height) > 16000 ||
      stream.contents.length < 40000
    )
      continue;
    const cs = get('ColorSpace'),
      params = get('DecodeParms');
    const rgbSpace =
      String(cs) === '/DeviceRGB' ||
      (cs instanceof PDFLib.PDFArray &&
        String(cs.get(0)) === '/ICCBased' &&
        Number(cs.lookup(1)?.dict?.lookup(PDFName.of('N'))) === 3);
    if (
      !rgbSpace ||
      Number(get('BitsPerComponent')) !== 8 ||
      ['SMask', 'Mask', 'ImageMask', 'Decode', 'SMaskInData'].some((k) =>
        get(k),
      )
    )
      continue;
    if (params && (!(params instanceof PDFLib.PDFDict) || params.keys().length))
      continue;
    const filter = String(get('Filter'));
    if (!['/DCTDecode', '/FlateDecode', 'undefined'].includes(filter)) continue;
    notify('Optimizing image ' + (i + 1) + ' of ' + entries.length + '…');
    let photo, c;
    try {
      if (filter === '/DCTDecode') {
        photo = await createImageBitmap(
          new Blob([stream.contents], { type: 'image/jpeg' }),
          { imageOrientation: 'none' },
        );
        if (photo.width !== width || photo.height !== height) continue;
      } else {
        const rgb =
          filter === 'undefined'
            ? stream.contents
            : await pixels(stream.contents, width * height * 3);
        if (!rgb || rgb.length !== width * height * 3) continue;
        const image = new ImageData(width, height);
        for (let p = 0, j = 0; p < rgb.length; p += 3, j += 4) {
          image.data[j] = rgb[p];
          image.data[j + 1] = rgb[p + 1];
          image.data[j + 2] = rgb[p + 2];
          image.data[j + 3] = 255;
        }
        photo = await createImageBitmap(image);
      }
      const scale = Math.min(1, 2048 / Math.max(width, height));
      c = canvas(width * scale, height * scale);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(photo, 0, 0, c.width, c.height);
      const blob = await new Promise((resolve) =>
        c.toBlob(resolve, 'image/jpeg', 0.82),
      );
      if (
        blob?.type !== 'image/jpeg' ||
        blob.size >= stream.contents.length * 0.95
      )
        continue;
      const data = new Uint8Array(await blob.arrayBuffer());
      const dict = stream.dict.clone();
      dict.set(PDFName.of('Length'), doc.context.obj(data.length));
      dict.set(PDFName.of('Width'), doc.context.obj(c.width));
      dict.set(PDFName.of('Height'), doc.context.obj(c.height));
      dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      doc.context.assign(ref, PDFRawStream.of(dict, data));
    } catch {
      /* Keep the original if the browser cannot decode an image. */
    } finally {
      photo?.close();
      if (c) c.width = 0;
    }
  }
}
