import { source, formats, view as openPDF, render, qpdf, zip } from './io.js';
import { edit } from './editor.js';
const $ = (id) => document.getElementById(id);
const { PDFDocument, degrees, StandardFonts, rgb } = window.PDFLib;
window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
let pages = [],
  selected = null,
  busy = false,
  history = [],
  nextId = 0,
  dragged = null;
const notify = (message) => ($('status').textContent = message);
function remember() {
  history.push(pages.map((p) => ({ ...p })));
  if (history.length > 20) history.shift();
}
function refresh() {
  const index = pages.findIndex((p) => p.id === selected);
  $('count').textContent = pages.length;
  $('selection').textContent =
    index < 0 ? 'Select a page to edit' : `Page ${index + 1} selected`;
  $('empty').hidden = pages.length > 0;

  for (const id of ['blank', 'add', 'browse']) $(id).disabled = busy;
  for (const id of [
    'convert',
    'read',
    'split',
    'copy',
    'edit',
    'rotate',
    'remove',
    'extract',
  ])
    $(id).disabled = busy || index < 0;
  $('left').disabled = busy || index <= 0;
  $('right').disabled = busy || index < 0 || index === pages.length - 1;
  $('undo').disabled = busy || !history.length;
  $('download').disabled = busy || !pages.length;
  $('clear').disabled = busy || !pages.length;
  const grid = $('pages');
  grid.replaceChildren();
  pages.forEach((p, i) => {
    const card = document.createElement('button');
    card.className = 'page' + (p.id === selected ? ' selected' : '');
    card.draggable = !busy;
    card.disabled = busy;
    card.setAttribute('aria-pressed', p.id === selected ? 'true' : 'false');
    card.setAttribute(
      'aria-label',
      `Page ${i + 1}, ${p.name}, source page ${p.index + 1}`,
    );
    const img = document.createElement('img');
    img.src = p.thumb;
    img.alt = '';
    img.style.transform = `rotate(${p.rotation}deg)`;
    if (p.rotation % 180) img.style.scale = '.72';
    const label = document.createElement('strong');
    label.textContent = `Page ${i + 1}`;
    const sub = document.createElement('small');
    sub.textContent = `${p.name} · ${p.index + 1}`;
    sub.title = sub.textContent;
    card.append(img, label, sub);
    card.onclick = () => {
      selected = p.id;
      refresh();
    };
    card.ondragstart = (e) => {
      dragged = p.id;
      e.dataTransfer.setData('text/plain', String(p.id));
      e.dataTransfer.effectAllowed = 'move';
    };
    card.ondragover = (e) => {
      if (dragged !== null) e.preventDefault();
    };
    card.ondrop = (e) => {
      if (busy || dragged === null) return;
      e.preventDefault();
      e.stopPropagation();
      const from = pages.findIndex((x) => x.id === dragged),
        to = pages.findIndex((x) => x.id === p.id);
      if (from >= 0 && to >= 0 && from !== to) {
        remember();
        const [moved] = pages.splice(from, 1);
        pages.splice(to, 0, moved);
        selected = moved.id;
        refresh();
        notify('Page order updated.');
      }
      dragged = null;
    };
    card.ondragend = () => (dragged = null);
    grid.append(card);
  });
}
async function addFiles(files) {
  if (busy) return;
  busy = true;
  refresh();
  let added = 0;
  const errors = [];
  remember();
  for (const file of files) {
    let view;
    try {
      notify(`Reading ${file.name}…`);
      if (file.size > 25 * 1024 * 1024)
        throw new Error('exceeds the 25 MB limit');
      let { doc, bytes } = await source(file, 150 - pages.length);
      if (pages.length + doc.getPageCount() > 150)
        throw new Error('would exceed the 150-page workspace limit');
      if (
        doc.catalog.has(PDFLib.PDFName.of('AcroForm')) &&
        (await (await import('./forms.js')).fillForm(doc))
      )
        bytes = await doc.save();
      view = await openPDF(bytes);
      const incoming = [];
      for (let i = 0; i < doc.getPageCount(); i++) {
        const page = await view.getPage(i + 1),
          base = page.getViewport({ scale: 1 });
        const canvas = await render(
          page,
          Math.min(1, 300 / base.width, 450 / base.height),
        );
        incoming.push({
          id: ++nextId,
          doc,
          bytes,
          index: i,
          name: file.name,
          rotation: 0,
          thumb: canvas.toDataURL('image/jpeg', 0.8),
        });
      }
      pages.push(...incoming);
      added += incoming.length;
    } catch (error) {
      errors.push(file.name + ' · ' + error.message);
    } finally {
      if (view) await view.destroy();
    }
  }
  if (!added) history.pop();
  if (selected === null && pages.length) selected = pages[0].id;
  busy = false;
  $('files').value = '';
  refresh();
  notify(
    `${added} page${added === 1 ? '' : 's'} added.${errors.length ? ' ' + errors.join(' · ') : ' Select a page or drag pages into order.'}`,
  );
}
$('add').onclick = $('browse').onclick = () => $('files').click();
$('files').onchange = (e) => addFiles(Array.from(e.target.files));
$('rotate').onclick = () => {
  remember();
  const p = pages.find((p) => p.id === selected);
  p.rotation = (p.rotation + 90) % 360;
  refresh();
};
$('remove').onclick = () => {
  remember();
  const i = pages.findIndex((p) => p.id === selected);
  pages.splice(i, 1);
  selected = pages[Math.min(i, pages.length - 1)]?.id ?? null;
  refresh();
  notify('Page removed. Undo to restore it.');
};
function move(delta) {
  const i = pages.findIndex((p) => p.id === selected);
  if (i < 0 || i + delta < 0 || i + delta >= pages.length) return;
  remember();
  [pages[i], pages[i + delta]] = [pages[i + delta], pages[i]];
  refresh();
}
$('left').onclick = () => move(-1);
$('right').onclick = () => move(1);
$('undo').onclick = () => {
  pages = history.pop();
  if (!pages.some((p) => p.id === selected)) selected = pages[0]?.id ?? null;
  refresh();
  notify('Last change undone.');
};
$('clear').onclick = () => {
  remember();
  pages = [];
  selected = null;
  for (const el of document.querySelectorAll('aside input,aside select')) {
    if (el.type === 'checkbox') el.checked = false;
    else if (el.tagName === 'SELECT') el.selectedIndex = 0;
    else el.value = el.defaultValue;
  }
  refresh();
  notify('Workspace cleared. Undo to restore your pages.');
};
$('download').onclick = () => run('pdf');
$('extract').onclick = () => run('single');
$('drop').ondragover = (e) => {
  e.preventDefault();
  if (dragged === null) $('drop').classList.add('dragover');
};
$('drop').ondragleave = (e) => {
  if (!$('drop').contains(e.relatedTarget))
    $('drop').classList.remove('dragover');
};
$('drop').ondrop = (e) => {
  e.preventDefault();
  $('drop').classList.remove('dragover');
  if (e.dataTransfer.files.length) addFiles(Array.from(e.dataTransfer.files));
};
refresh();
$('supported').textContent =
  formats.join(', ').toUpperCase() + '. ZIP and CBZ accept images only.';
$('files').accept = formats.map((f) => '.' + f).join(',');
$('copy').onclick = () => {
  if (pages.length >= 150) return notify('Maximum 150 pages.');
  remember();
  const i = pages.findIndex((p) => p.id === selected);
  selected = ++nextId;
  pages.splice(i + 1, 0, { ...pages[i], id: selected });
  refresh();
};
$('blank').onclick = async () => {
  const doc = await PDFDocument.create();
  doc.addPage([612, 792]);
  await addFiles([new File([await doc.save()], 'Blank.pdf')]);
  selected = pages.at(-1)?.id ?? null;
  refresh();
};
$('edit').onclick = () =>
  task(async () => {
    const item = pages.find((p) => p.id === selected);
    await edit(item, (updates) => {
      remember();
      Object.assign(item, updates);
    });
    notify('Editor closed.');
  });
function range() {
  const raw = $('range').value.trim();
  if (!raw) return pages;
  const items = [];
  for (const part of raw.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (
      !m ||
      +m[1] < 1 ||
      +(m[2] || m[1]) > pages.length ||
      +(m[2] || m[1]) < +m[1]
    )
      throw Error('Check your page range. Example: 1-3, 6, 4');
    items.push(...pages.slice(+m[1] - 1, +(m[2] || m[1])));
    if (items.length > 150) throw Error('Limit the export to 150 pages.');
  }
  return items;
}
async function packet(items) {
  const out = await PDFDocument.create();
  const margin = Number($('crop').value);
  if (!$('crop').checkValidity()) throw Error('Check crop size.');
  const paper = { Letter: [612, 792], Legal: [612, 1008], A4: [595, 842] }[
    $('paper').value
  ];
  const font = await out.embedFont(StandardFonts.Helvetica);
  // Copy shared resources once for each source, even when packets interleave documents.
  const groups = new Map();
  for (const [position, item] of items.entries()) {
    if (!groups.has(item.doc)) groups.set(item.doc, []);
    groups.get(item.doc).push({ position, index: item.index });
  }
  const copies = [];
  for (const [source, group] of groups) {
    const batch = await out.copyPages(
      source,
      group.map((entry) => entry.index),
    );
    group.forEach(({ position }, i) => (copies[position] = batch[i]));
  }
  for (const [i, item] of items.entries()) {
    let page = copies[i];
    const angle =
      (((page.getRotation().angle + item.rotation) % 360) + 360) % 360;
    page.setRotation(degrees(angle));
    const b = page.getCropBox();
    if (2 * margin >= Math.min(b.width, b.height))
      throw Error('Crop exceeds page size.');
    if (margin)
      page.setCropBox(
        b.x + margin,
        b.y + margin,
        b.width - margin * 2,
        b.height - margin * 2,
      );
    const { x, y, width: w, height: h } = page.getCropBox();
    const W = angle % 180 ? h : w,
      H = angle % 180 ? w : h;
    function stamp(text, v, size, opacity = 1) {
      if (!text) return;
      size = Math.min(size, (W - 8) / font.widthOfTextAtSize(text, 1));
      const u = (W - font.widthOfTextAtSize(text, size)) / 2;
      const [a, d] = {
        0: [u, v],
        90: [w - v, u],
        180: [w - u, h - v],
        270: [v, h - u],
      }[angle];
      page.drawText(text, {
        x: x + a,
        y: y + d,
        font,
        size,
        rotate: degrees(angle),
        opacity,
        color: rgb(0.14, 0.22, 0.35),
      });
    }
    stamp($('topline').value, H - 22, 11);
    stamp($('bottomline').value, $('numbers').checked ? 28 : 14, 11);
    if ($('numbers').checked) stamp(i + 1 + ' / ' + items.length, 14, 10);
    stamp($('watermark').value, H / 2, 54, 0.24);
    if (paper) {
      if (!page.node.Contents()) page.drawText(' ');
      const embedded = await out.embedPage(page, {
        left: x,
        bottom: y,
        right: x + w,
        top: y + h,
      });
      const [pw, ph] = W > H ? [...paper].reverse() : paper;
      const scale = Math.min(pw / W, ph / H),
        dx = (pw - W * scale) / 2,
        dy = (ph - H * scale) / 2;
      page = out.addPage([pw, ph]);
      page.drawPage(embedded, {
        x: dx + ([180, 270].includes(angle) ? W * scale : 0),
        y: dy + ([90, 180].includes(angle) ? H * scale : 0),
        xScale: scale,
        yScale: scale,
        rotate: degrees(-angle),
      });
    } else out.addPage(page);
  }
  return out;
}
async function finish(doc) {
  const scale = Number($('quality').value) || ($('gray').checked ? 2 : 0);
  if (scale) {
    const pdf = await openPDF(await doc.save());
    doc = await PDFDocument.create();
    try {
      for (let i = 1; i <= pdf.numPages; i++) {
        notify('Rendering page ' + i + ' of ' + pdf.numPages);
        const page = await pdf.getPage(i),
          { width, height } = page.getViewport({ scale: 1 });
        const c = await render(page, scale);
        if ($('gray').checked) {
          const ctx = c.getContext('2d');
          ctx.filter = 'grayscale(1)';
          ctx.drawImage(c, 0, 0);
        }
        const img = await doc.embedJpg(
          c.toDataURL('image/jpeg', scale < 2 ? 0.65 : 0.9),
        );
        doc
          .addPage([width, height])
          .drawImage(img, { x: 0, y: 0, width, height });
        page.cleanup();
        c.width = 0;
      }
    } finally {
      await pdf.destroy();
    }
  }
  if ($('strip').checked) delete doc.context.trailerInfo.Info;
  else {
    doc.setTitle($('filename').value);
    doc.setCreator('Teach Arcade PDF Workspace');
    doc.setAuthor($('author').value);
    doc.setSubject($('subject').value);
  }
  const args =
    $('quality').value === 'lossless'
      ? [
          '--recompress-flate',
          '--compression-level=9',
          '--object-streams=generate',
        ]
      : [];
  const pass = $('password').value;
  if (pass) args.push('--encrypt', pass, crypto.randomUUID(), '256', '--');
  const bytes = await doc.save();
  return args.length ? qpdf(bytes, args) : bytes;
}
async function task(fn) {
  if (busy) return;
  busy = true;
  refresh();
  notify('Preparing pages…');
  document.querySelector('aside').inert = true;
  try {
    await fn();
  } catch (e) {
    notify('Could not finish. ' + e.message);
  } finally {
    busy = false;
    document.querySelector('aside').inert = false;
    refresh();
  }
}
function run(mode) {
  task(async () => {
    const items =
      mode === 'single' ? pages.filter((p) => p.id === selected) : range();
    const name =
      $('filename')
        .value.replace(/\.pdf$/i, '')
        .replace(/[^a-zA-Z0-9 _-]/g, '')
        .trim() || 'classroom-packet';
    let data,
      suffix = 'pdf';
    if (mode === 'split') {
      const files = {};
      for (const [i, item] of items.entries())
        files[name + '-' + (i + 1) + '.pdf'] = await finish(
          await packet([item]),
        );
      data = zip(files);
      suffix = 'zip';
    } else {
      const doc = await packet(items);
      if (['convert', 'read'].includes(mode)) {
        if ($('password').value)
          throw Error(
            'Password protection applies only to PDF. Clear the password to continue.',
          );
        const { convert } = await import('./convert.js');
        const result = await convert(
          await doc.save(),
          mode === 'read' ? 'ai' : $('format').value.toLowerCase(),
          notify,
        );
        if (!result) {
          notify('Reading complete.');
          return;
        }
        [data, suffix] = result;
      } else data = await finish(doc);
    }
    const url = URL.createObjectURL(
      new Blob([data], {
        type: suffix === 'pdf' ? 'application/pdf' : 'application/octet-stream',
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download =
      name + (mode === 'single' ? '-selected-page' : '') + '.' + suffix;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    notify(
      'Ready · ' +
        a.download +
        ' · ' +
        Math.ceil(data.byteLength / 1024) +
        ' KB',
    );
  });
}
for (const mode of ['split', 'convert', 'read'])
  $(mode).onclick = () => run(mode);
