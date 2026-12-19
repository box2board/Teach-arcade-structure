import { view, render, canvas } from './io.js';
const {
  PDFDocument,
  degrees,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
} = PDFLib;
const ink = (hex) =>
  rgb(
    ...hex
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255),
  );
function box(m) {
  const { x, y, end = m } = m;
  return {
    left: Math.min(x, end.x),
    top: Math.min(y, end.y),
    width: Math.abs(end.x - x),
    height: Math.abs(end.y - y),
  };
}
async function paint(page, doc, m, h, fonts) {
  const { tool, x, y, size, end } = m;
  const color = ink(m.color),
    start = { x, y: h - y };
  const r = box(m),
    rect = {
      x: r.left,
      y: h - r.top - r.height,
      width: r.width,
      height: r.height,
    };
  const line = (a, b, thickness = 2) =>
    page.drawLine({ start: a, end: b, color, thickness });
  switch (tool) {
    case 'Crop':
      break;
    case 'Text':
    case 'Date':
    case 'Replace text': {
      const text = tool === 'Date' ? m.date : m.text;
      if (!text) break;
      const name = m.bold ? 'Helvetica-Bold' : 'Helvetica';
      const font = (fonts[name] ??= await doc.embedFont(name));
      let fitted = size;
      try {
        if (tool === 'Replace text')
          fitted = Math.min(
            size,
            (size * m.width) / font.widthOfTextAtSize(text, size),
          );
        page.drawText(text, {
          ...start,
          font,
          size: fitted,
          color,
          rotate: degrees((-(m.angle || 0) * 180) / Math.PI),
        });
      } catch {
        throw Error(
          'This font cannot represent the new characters. Select “Flatten edited page” for visual lettering.',
        );
      }
      break;
    }
    case 'Image': {
      if (!r.width || !r.height) break;
      const image = canvas(m.photo.width, m.photo.height);
      image.getContext('2d').drawImage(m.photo, 0, 0);
      const embedded = await doc.embedPng(image.toDataURL());
      image.width = 0;
      page.drawImage(embedded, rect);
      break;
    }
    case 'Highlight':
    case 'Whiteout':
      page.drawRectangle({
        ...rect,
        color: tool === 'Whiteout' ? rgb(1, 1, 1) : rgb(1, 0.86, 0),
        opacity: tool === 'Whiteout' ? 1 : 0.4,
      });
      break;
    case 'Rectangle':
      page.drawRectangle({ ...rect, borderWidth: 2, borderColor: color });
      break;
    case 'Ellipse':
      if (r.width && r.height)
        page.drawEllipse({
          x: rect.x + r.width / 2,
          y: rect.y + r.height / 2,
          xScale: r.width / 2,
          yScale: r.height / 2,
          borderWidth: 2,
          borderColor: color,
        });
      break;
    case 'Check mark': {
      const middle = { x: x + size * 0.32, y: h - y + size * 0.07 };
      line({ x, y: h - y + size * 0.35 }, middle);
      line(middle, { x: x + size * 0.84, y: h - y + size * 0.75 });
      break;
    }
    case 'Draw':
    case 'Sign': {
      if (!m.points.length) break;
      page.drawSvgPath(
        'M ' +
          x +
          ' ' +
          y +
          ' ' +
          m.points.map((pt) => 'L ' + pt.x + ' ' + pt.y).join(' '),
        {
          x: 0,
          y: h,
          borderColor: color,
          borderWidth: tool === 'Sign' ? 1.8 : size / 5,
        },
      );
      break;
    }
    default: {
      const b = {
        x: end.x,
        y: ['Underline', 'Strikethrough'].includes(tool) ? h - y : h - end.y,
      };
      line(start, b);
      if (tool === 'Arrow') {
        const angle = Math.atan2(b.y - start.y, b.x - start.x);
        for (const delta of [-0.5, 0.5])
          line(b, {
            x: b.x - 12 * Math.cos(angle + delta),
            y: b.y - 12 * Math.sin(angle + delta),
          });
      }
    }
  }
}
export async function annotate(item, marks, viewport) {
  let doc = await PDFDocument.create();
  const [copy] = await doc.copyPages(item.doc, [item.index]);
  copy.setRotation(degrees(viewport.rotation));
  doc.addPage(copy);
  const replacements = marks.filter((m) => m.tool === 'Replace text');
  if (replacements.length) {
    const { openObjects } = await import('./page-objects.js');
    const engine = await openObjects(await doc.save());
    try {
      doc = await PDFDocument.load(engine.strip(viewport, replacements));
    } finally {
      engine.close();
    }
  }
  const page = doc.getPage(0),
    h = viewport.height,
    fonts = {};
  // Rotate visual coordinates back to native PDF coordinates, including crop offsets.
  const origin = viewport.convertToPdfPoint(0, h);
  const vx = viewport.convertToPdfPoint(1, h),
    vy = viewport.convertToPdfPoint(0, h - 1);
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(
      vx[0] - origin[0],
      vx[1] - origin[1],
      vy[0] - origin[0],
      vy[1] - origin[1],
      ...origin,
    ),
  );
  for (const m of marks) await paint(page, doc, m, h, fonts);
  page.pushOperators(popGraphicsState());
  const crop = marks.findLast((m) => m.tool === 'Crop');
  if (crop) {
    const r = box(crop);
    if (r.width < 5 || r.height < 5) throw Error('Drag a larger crop area.');
    const a = viewport.convertToPdfPoint(r.left, r.top),
      b = viewport.convertToPdfPoint(r.left + r.width, r.top + r.height);
    page.setCropBox(
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.abs(a[0] - b[0]),
      Math.abs(a[1] - b[1]),
    );
  }
  const bytes = await doc.save(),
    pdf = await view(bytes);
  try {
    const p = await pdf.getPage(1),
      size = p.getViewport({ scale: 1 });
    const thumb = await render(
      p,
      Math.min(300 / size.width, 450 / size.height),
    );
    return {
      doc,
      bytes,
      index: 0,
      rotation: 0,
      thumb: thumb.toDataURL('image/jpeg', 0.8),
    };
  } finally {
    await pdf.destroy();
  }
}
