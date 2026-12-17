import { render, view } from './io.js';
const $ = (id) => document.getElementById(id);
export async function edit(item, commit) {
  const pdf = await view(item.bytes);
  let original, w, h, lines;
  try {
    const page = await pdf.getPage(item.index + 1);
    const viewport = page.getViewport({
      scale: 1,
      rotation: page.rotate + item.rotation,
    });
    w = viewport.width;
    h = viewport.height;
    lines = (await page.getTextContent()).items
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
  let marks = [],
    active,
    image;
  const ratio = c.width / w;
  function repaint() {
    ctx.drawImage(original, 0, 0);
    for (const { tool, x, y, end, points, color, size, text, photo } of marks) {
      ctx.save();
      ctx.scale(ratio, ratio);
      ctx.fillStyle = ctx.strokeStyle = color;
      if (tool === 'Replace text') {
        ctx.translate(x, y);
        ctx.rotate(end.angle);
        ctx.fillStyle = 'white';
        ctx.fillRect(0, -size, end.width, size * 1.25);
        ctx.fillStyle = color;
        ctx.font = size + 'px sans-serif';
        ctx.fillText(text, 0, 0);
      } else if (tool === 'Text') {
        ctx.font = size + 'px sans-serif';
        ctx.fillText(text, x, y);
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
    $('back').disabled = !marks.length;
    $('apply').disabled = !marks.length;
  }
  const point = (e) => {
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * w) / r.width,
      y: ((e.clientY - r.top) * h) / r.height,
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
        'Replace this line on the flattened page',
        match.text,
      );
      if (replacement !== null) {
        marks.push({
          ...match,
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
    };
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
      (tool === 'Text'
        ? 'Click to place text. '
        : tool === 'Replace text'
          ? 'Click a text line to replace it on a white background. '
          : tool === 'Sign'
            ? 'Draw a handwritten signature. '
            : 'Drag on the page. ') +
      'Applying edits saves this page as an image. Use whiteout only for visual corrections.';
  };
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
  $('pen').value = 'Text';
  $('pen').onchange();
  $('back').onclick = () => {
    marks.pop();
    repaint();
  };
  $('cancel').onclick = () => dialog.close();
  $('apply').onclick = async () => {
    $('apply').disabled = true;
    try {
      const doc = await PDFLib.PDFDocument.create(),
        img = await doc.embedPng(c.toDataURL());
      doc.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
      const bytes = await doc.save();
      const thumb = document.createElement('canvas');
      thumb.width = 300;
      thumb.height = (300 * h) / w;
      thumb.getContext('2d').drawImage(c, 0, 0, 300, thumb.height);
      commit({
        doc,
        bytes,
        index: 0,
        rotation: 0,
        thumb: thumb.toDataURL('image/jpeg'),
      });
      dialog.close();
    } catch {
      $('tip').textContent = 'Could not save these edits.';
      $('apply').disabled = false;
    }
  };
  repaint();
  dialog.showModal();
  dialog.scrollTop = 0;
  await new Promise((resolve) => (dialog.onclose = resolve));
  c.width = 0;
  marks = [];
  original = null;
  image = null;
}
