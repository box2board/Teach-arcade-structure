export function sheetOrder(count, mode) {
  if (mode === 'booklet') {
    const slots = Math.ceil(count / 4) * 4,
      order = [];
    const index = (i) => (i < count ? i : null);
    for (let i = 0; i < slots / 2; i += 2)
      order.push([index(slots - i - 1), i], [i + 1, index(slots - i - 2)]);
    return order;
  }
  const n = Number(mode);
  return Array.from({ length: Math.ceil(count / n) }, (_, sheet) =>
    Array.from({ length: n }, (_, i) =>
      sheet * n + i < count ? sheet * n + i : null,
    ),
  );
}
// Embed the original page streams, keeping text, pictures and vector lines intact.
export async function impose(source, paper, mode) {
  const out = await PDFLib.PDFDocument.create();
  const sheets = sheetOrder(source.getPageCount(), mode);
  const landscape = mode !== '4';
  const [pw, ph] = landscape ? [...paper].reverse() : paper;
  const across = 2,
    down = landscape ? 1 : 2,
    cellW = pw / across,
    cellH = ph / down;
  for (const group of sheets) {
    const sheet = out.addPage([pw, ph]);
    for (const [slot, index] of group.entries()) {
      if (index === null) continue;
      const page = source.getPage(index);
      if (!page.node.Contents()) continue;
      const { x, y, width: w, height: h } = page.getCropBox();
      const angle = (page.getRotation().angle + 360) % 360;
      const W = angle % 180 ? h : w,
        H = angle % 180 ? w : h;
      const scale = Math.min((cellW - 24) / W, (cellH - 24) / H);
      const dx = (slot % across) * cellW + (cellW - W * scale) / 2;
      const dy =
        ph - (Math.floor(slot / across) + 1) * cellH + (cellH - H * scale) / 2;
      const embedded = await out.embedPage(page, {
        left: x,
        bottom: y,
        right: x + w,
        top: y + h,
      });
      sheet.drawPage(embedded, {
        x: dx + ([180, 270].includes(angle) ? W * scale : 0),
        y: dy + ([90, 180].includes(angle) ? H * scale : 0),
        xScale: scale,
        yScale: scale,
        rotate: PDFLib.degrees(-angle),
      });
    }
  }
  return out;
}
