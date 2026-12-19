// Palm database record offsets are big-endian. Write a single unencrypted MOBI 6 rendition.
export function book(text) {
  const encode = (s) => new TextEncoder().encode(s);
  const payload = encode(
    '<html><body>' +
      text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('\n', '<br/>') +
      '</body></html>',
  );
  const count = Math.ceil(payload.length / 4096),
    first = 78 + 8 * (count + 1) + 2,
    body = first + 512;
  const bytes = new Uint8Array(body + payload.length),
    view = new DataView(bytes.buffer);
  const u16 = (offset, n) => view.setUint16(offset, n),
    u32 = (offset, n) => view.setUint32(offset, n);
  bytes.set(encode('Classroom packet'));
  bytes.set(encode('BOOKMOBI'), 60);
  u16(76, count + 1);
  for (let i = 0; i <= count; i++) {
    u32(78 + i * 8, i ? body + (i - 1) * 4096 : first);
    u32(82 + i * 8, i);
  }
  u16(first, 1);
  u32(first + 4, payload.length);
  u16(first + 8, count);
  u16(first + 10, 4096);
  const m = first + 16;
  bytes.set(encode('MOBI'), m);
  u32(m + 4, 232);
  u32(m + 8, 2);
  u32(m + 12, 65001);
  u32(m + 16, crypto.getRandomValues(new Uint32Array(1))[0]);
  u32(m + 20, 6);
  bytes.fill(255, m + 24, m + 64);
  u32(m + 64, count + 1);
  u32(m + 68, 248);
  u32(m + 72, 16);
  u32(m + 76, 0x409);
  u32(m + 88, 6);
  u32(m + 92, 0xffffffff);
  u32(m + 152, 0xffffffff);
  u16(m + 176, 1);
  u16(m + 178, count);
  u32(m + 180, 0xffffffff);
  u32(m + 184, 0xffffffff);
  u32(m + 228, 0xffffffff);
  bytes.set(encode('Classroom packet'), first + 248);
  bytes.set(payload, body);
  return bytes;
}
export function unpackBook(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const offset = (i) => dv.getUint32(78 + 8 * i);
  const header = offset(0),
    compression = dv.getUint16(header),
    count = dv.getUint16(header + 8),
    length = dv.getUint32(header + 4);
  if (
    ![1, 2].includes(compression) ||
    dv.getUint16(header + 12) ||
    length > 8000000 ||
    count >= dv.getUint16(76)
  )
    throw Error('Requires an unencrypted MOBI with plain or PalmDOC text.');
  const out = new Uint8Array(length);
  let pos = 0;
  for (let i = 1; i <= count && pos < length; i++) {
    const end = i + 1 < dv.getUint16(76) ? offset(i + 1) : bytes.length;
    const start = pos;
    for (let j = offset(i); j < end && j < bytes.length && pos < length; j++) {
      const a = bytes[j];
      if (compression === 1 || !a || (a >= 9 && a < 128)) out[pos++] = a;
      else if (a < 9) {
        for (let n = 0; n < a; n++) out[pos++] = bytes[++j];
      } else if (a >= 192) {
        out[pos++] = 32;
        out[pos++] = a ^ 128;
      } else {
        const pair = (a << 8) | bytes[++j],
          distance = (pair & 16383) >> 3;
        if (!distance || distance > pos - start)
          throw Error('Invalid PalmDOC record.');
        for (let n = 0; n < (pair & 7) + 3; n++) {
          out[pos] = out[pos - distance];
          pos++;
        }
      }
    }
  }
  return dv.getUint32(header + 28) === 1252
    ? new TextEncoder().encode(new TextDecoder('windows-1252').decode(out))
    : out;
}
