import { render, view } from './io.js';
const $ = (id) => document.getElementById(id);
export async function edit(item, commit) {
  const pdf = await view(item.bytes);
  let original, w, h, lines, viewport;
  try {
    const page = await pdf.getPage(item.index + 1);
    viewport = page.getViewport({
      scale: 1,
      rotation: page.rotate + item.rotation,
    });
    w = viewport.width;
    h = viewport.height;
    const content = await page.getTextContent();
    lines = content.items
      .filter((part) => part.str.trim())
      .map((part) => {
        const [a, b, c, d, x, y] = pdfjsLib.Util.transform(
          viewport.transform,
          part.transform,
        );
        return {
          x,
          y,
          size: Math.hypot(c, d),
          width: part.width,
          text: part.str,
          bold: /bold|black/i.test(
            content.styles[part.fontName]?.fontFamily || '',
          ),
          angle: Math.atan2(b, a),
        };
      });
    original = await render(
      page,
      Math.min(2.5, 3000 / Math.max(w, h)),
      item.rotation,
    );
  } finally {
    await pdf.destroy();
  }
  const c = $('sheet'),
    ctx = c.getContext('2d'),
    dialog = $('editor');
  c.width = original.width;
  c.height = original.height;
  let redo = [],
    marks = [],
    active,
    image;
  const ratio = c.width / w;
  function repaint(preview = true) {
    ctx.drawImage(original, 0, 0);
    for (const {
      tool,
      x,
      y,
      end,
      points,
      color,
      size,
      text,
      photo,
      date,
    } of marks) {
      ctx.save();
      ctx.scale(ratio, ratio);
      ctx.fillStyle = ctx.strokeStyle = color;
      if (tool === 'Crop') {
        if (preview) {
          ctx.strokeStyle = '#165bf5';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(x, y, end.x - x, end.y - y);
        }
      } else if (tool === 'Replace text') {
        ctx.translate(x, y);
        ctx.rotate(end.angle);
        ctx.fillStyle = 'white';
        ctx.fillRect(0, -size, end.width, size * 1.25);
        ctx.fillStyle = color;
        ctx.font = size + 'px Arial';
        ctx.fillText(text, 0, 0, end.width);
      } else if (tool === 'Text') {
        ctx.font = size + 'px sans-serif';
        ctx.fillText(text, x, y);
      } else if (tool === 'Date' || tool === 'Check mark') {
        ctx.font = size + 'px sans-serif';
        ctx.fillText(tool === 'Date' ? date : '✓', x, y);
      } else if (tool === 'Rectangle') {
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, end.x - x, end.y - y);
      } else if (tool === 'Ellipse') {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          (x + end.x) / 2,
          (y + end.y) / 2,
          Math.abs(x - end.x) / 2,
          Math.abs(y - end.y) / 2,
          0,
          0,
          2 * Math.PI,
        );
        ctx.stroke();
      } else if (
        ['Line', 'Arrow', 'Underline', 'Strikethrough'].includes(tool)
      ) {
        const ey = ['Underline', 'Strikethrough'].includes(tool) ? y : end.y;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(end.x, ey);
        if (tool === 'Arrow') {
          const angle = Math.atan2(ey - y, end.x - x);
          for (const delta of [-0.5, 0.5]) {
            ctx.moveTo(end.x, ey);
            ctx.lineTo(
              end.x - 12 * Math.cos(angle + delta),
              ey - 12 * Math.sin(angle + delta),
            );
          }
        }
        ctx.stroke();
      } else if (tool === 'Image')
        ctx.drawImage(photo, x, y, end.x - x, end.y - y);
      else if (tool === 'Highlight' || tool === 'Whiteout') {
        ctx.fillStyle = tool === 'Whiteout' ? 'white' : '#ffdb0066';
        ctx.fillRect(x, y, end.x - x, end.y - y);
      } else {
        ctx.lineWidth = tool === 'Sign' ? 1.8 : size / 5;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (const p of points) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    $('redo').disabled = !redo.length;
    $('back').disabled = !marks.length;
    $('apply').disabled = !marks.length;
  }
  const point = (e) => {
    const r = c.getBoundingClientRect();
    return {
      x: Math.min(w, Math.max(0, ((e.clientX - r.left) * w) / r.width)),
      y: Math.min(h, Math.max(0, ((e.clientY - r.top) * h) / r.height)),
    };
  };
  c.onpointerdown = (e) => {
    if (active || e.button !== 0) return;
    const tool = $('pen').value,
      text = $('caption').value;
    if (tool === 'Replace text') {
      const pt = point(e);
      const match = lines.find((l) => {
        const a = pt.x - l.x,
          b = pt.y - l.y,
          dx = a * Math.cos(l.angle) + b * Math.sin(l.angle),
          dy = b * Math.cos(l.angle) - a * Math.sin(l.angle);
        return dx >= 0 && dx <= l.width && dy >= -l.size && dy <= l.size * 0.25;
      });
      if (!match) {
        $('tip').textContent =
          'No text found here. Try Whiteout and Text for a scan.';
        return;
      }
      const replacement = prompt(
        'Replace this text. Longer text will shrink to fit.',
        match.text,
      );
      if (replacement !== null) {
        redo = [];
        marks.push({
          ...match,
          original: match.text,
          end: match,
          tool,
          color: $('ink').value,
          text: replacement,
        });
        repaint();
      }
      return;
    }
    if (tool === 'Text' && !text.trim()) return $('caption').focus();
    if (tool === 'Image' && !image) return $('photo').click();
    c.setPointerCapture(e.pointerId);
    active = {
      ...point(e),
      end: point(e),
      points: [],
      color: $('ink').value,
      size: Math.min(120, Math.max(4, +$('size').value)),
      tool,
      text,
      photo: image,
      date: new Date().toLocaleDateString(),
    };
    redo = [];
    marks.push(active);
    repaint();
  };
  c.onpointermove = (e) => {
    if (active) {
      active.end = point(e);
      active.points.push(active.end);
      repaint();
    }
  };
  c.onpointerup = c.onpointercancel = () => (active = null);
  $('pen').onchange = () => {
    const tool = $('pen').value;
    $('caption').hidden = tool !== 'Text';
    $('photo').hidden = tool !== 'Image';
    $('tip').textContent =
      (tool === 'Crop'
        ? 'Drag around the area to keep. Only the last crop applies. '
        : tool === 'Text'
          ? 'Click to place text. '
          : tool === 'Replace text'
            ? 'Click a text line to replace it on a white background. '
            : tool === 'Sign'
              ? 'Draw a handwritten signature. '
              : 'Drag on the page. ') +
      ($('raster').checked
        ? 'This page will become an image.'
        : 'Text and drawings stay selectable where supported. Whiteout and crop can leave hidden content. Do not use for redaction.');
  };
  $('raster').checked = false;
  $('raster').onchange = $('pen').onchange;
  $('photo').onchange = async () => {
    image = null;
    const file = $('photo').files[0];
    if (!file) return;
    try {
      image = await createImageBitmap(file);
    } catch {
      $('tip').textContent = 'Choose a valid image.';
    }
  };
  $('photo').value = $('caption').value = '';
  $('pen').onchange();
  $('redo').onclick = () => {
    marks.push(redo.pop());
    repaint();
  };
  $('back').onclick = () => {
    redo.push(marks.pop());
    repaint();
  };
  $('cancel').onclick = () => dialog.close();
  $('apply').onclick = async () => {
    $('apply').disabled = true;
    dialog.inert = true;
    try {
      if (!$('raster').checked) {
        const { annotate } = await import('./annotate.js');
        const updated = await annotate(item, marks, viewport);
        if (dialog.open) {
          commit(updated);
          dialog.close();
        }
        return;
      }
      let output = c;
      const crop = marks.findLast((mark) => mark.tool === 'Crop');
      if (crop) {
        const left = Math.max(0, Math.min(crop.x, crop.end.x)),
          top = Math.max(0, Math.min(crop.y, crop.end.y));
        const width = Math.min(w, Math.max(crop.x, crop.end.x)) - left,
          height = Math.min(h, Math.max(crop.y, crop.end.y)) - top;
        if (width < 5 || height < 5) throw Error('Drag a larger crop area.');
        repaint(false);
        output = document.createElement('canvas');
        output.width = Math.round(width * ratio);
        output.height = Math.round(height * ratio);
        output.getContext('2d').drawImage(c, -left * ratio, -top * ratio);
      }
      const doc = await PDFLib.PDFDocument.create(),
        img = await doc.embedPng(output.toDataURL());
      const width = output.width / ratio,
        height = output.height / ratio;
      doc
        .addPage([width, height])
        .drawImage(img, { x: 0, y: 0, width, height });
      const bytes = await doc.save();
      const thumb = document.createElement('canvas');
      thumb.width = 300;
      thumb.height = Math.min(1200, (300 * height) / width);
      thumb.getContext('2d').drawImage(output, 0, 0, 300, thumb.height);
      commit({
        doc,
        bytes,
        index: 0,
        rotation: 0,
        thumb: thumb.toDataURL('image/jpeg'),
      });
      dialog.close();
    } catch (e) {
      $('tip').textContent =
        e.message + ' You can also flatten this page to keep its appearance.';
      $('apply').disabled = false;
    } finally {
      dialog.inert = false;
    }
  };
  repaint();
  dialog.showModal();
  dialog.scrollTop = 0;
  await new Promise((resolve) => (dialog.onclose = resolve));
  c.onpointerdown = c.onpointermove = c.onpointerup = c.onpointercancel = null;
  for (const id of ['apply', 'cancel', 'back', 'redo']) $(id).onclick = null;
  for (const id of ['raster', 'photo', 'pen']) $(id).onchange = null;
  c.width = 0;
  marks = [];
  original = null;
  image = null;
}
