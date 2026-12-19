import { source, formats, view as openPDF, render, qpdf, zip } from './io.js';
import { edit } from './editor.js';
const $ = (id) => document.getElementById(id);
const { PDFDocument, degrees, StandardFonts, rgb } = window.PDFLib;
window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
let pages = [],
  selected = null,
  busy = false,
  history = [],
  future = [],
  nextId = 0,
  dragged = null;
const notify = (message) => ($('status').textContent = message);
function snapshot() {
  return {
    pages: pages.map((p) => ({ ...p })),
    selected,
    range: $('range').value,
  };
}
function forgetDownload() {
  $('share').hidden = true;
  $('share').onclick = null;
}
function remember(state = snapshot()) {
  forgetDownload();
  future = [];
  history.push(state);
  if (history.length > 20) history.shift();
}
function restore(from, to, message) {
  if (busy || !from.length) return;
  forgetDownload();
  to.push(snapshot());
  const state = from.pop();
  pages = state.pages;
  selected = state.selected;
  $('range').value = state.range;
  refresh();
  notify(message);
}
function indicateRange() {
  let included;
  try {
    const items = range();
    included = new Set(items);
    $('exportCount').textContent = items.length
      ? items.length + ' for export'
      : '';
    $('range').removeAttribute('aria-invalid');
  } catch {
    included = new Set();
    $('range').setAttribute('aria-invalid', 'true');
    $('exportCount').textContent = 'Check range';
  }
  Array.from($('pages').children).forEach((card, i) =>
    card.classList.toggle('omitted', !included.has(pages[i])),
  );
}
$('range').oninput = indicateRange;
document.querySelector('aside').addEventListener('input', forgetDownload);
document.querySelector('aside').addEventListener('change', forgetDownload);
for (const id of ['odd', 'even', 'allPages', 'reverse'])
  $(id).onclick = () => {
    try {
      const group =
        id === 'reverse'
          ? [...range()].reverse()
          : pages.filter((p, i) => i % 2 === (id === 'odd' ? 0 : 1));
      const nextRange =
        id === 'allPages'
          ? ''
          : group.map((p) => pages.indexOf(p) + 1).join(', ');
      if (nextRange === $('range').value) return;
      remember();
      $('range').value = nextRange;
      refresh();
    } catch (e) {
      notify(e.message);
    }
  };
function refresh() {
  const index = pages.findIndex((p) => p.id === selected);
  $('count').textContent = pages.length;
  $('selection').textContent =
    index < 0 ? 'Select a page to edit' : `Page ${index + 1} selected`;
  $('empty').hidden = pages.length > 0;

  for (const id of ['blank', 'add', 'browse', 'web', 'catalog'])
    $(id).disabled = busy;
  for (const id of [
    'odd',
    'allPages',
    'reverse',
    'convert',
    'read',
    'split',
    'copy',
    'edit',
    'viewer',
    'replaceAll',
    'rotate',
    'rotateAll',
    'deleteRange',
    'remove',
    'extract',
  ])
    $(id).disabled = busy || index < 0;
  $('left').disabled = busy || index <= 0;
  $('right').disabled = busy || index < 0 || index === pages.length - 1;
  $('even').disabled = busy || pages.length < 2;
  $('redoPacket').disabled = busy || !future.length;
  $('undo').disabled = busy || !history.length;
  $('download').disabled = busy || !pages.length;
  $('clear').disabled = busy || !pages.length;
  $('share').disabled = busy;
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
    card.onclick = (event) => {
      if (event.shiftKey) {
        try {
          const items = $('range').value.trim() ? new Set(range()) : new Set();
          remember();
          if (items.has(p)) items.delete(p);
          else items.add(p);
          $('range').value = [...items]
            .map((item) => pages.indexOf(item) + 1)
            .join(', ');
          notify(
            $('range').value
              ? 'Export pages · ' + $('range').value
              : 'Exporting all pages.',
          );
        } catch (e) {
          notify(e.message);
        }
      }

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
  indicateRange();
}
async function addFiles(files) {
  if (busy) return;
  busy = true;
  refresh();
  let added = 0;
  const errors = [];
  const before = snapshot();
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
      try {
        view = await openPDF(bytes);
      } catch (error) {
        // The object parser can recover a catalog even if the preview reader
        // rejects the damaged cross-reference table. Rebuild it from the copy.
        if (!/\.(pdf|ai)$/i.test(file.name) || !doc.getPageCount()) throw error;
        bytes = await doc.save({ useObjectStreams: false });
        view = await openPDF(bytes);
      }
      const incoming = [],
        sourceId = nextId + 1;
      for (let i = 0; i < doc.getPageCount(); i++) {
        const page = await view.getPage(i + 1),
          base = page.getViewport({ scale: 1 });
        const canvas = await render(
          page,
          Math.min(1, 300 / base.width, 450 / base.height),
        );
        page.cleanup();
        incoming.push({
          id: ++nextId,
          sourceId,
          doc,
          bytes,
          index: i,
          name: file.name,
          rotation: 0,
          thumb: canvas.toDataURL('image/jpeg', 0.8),
        });
        canvas.width = 0;
      }
      pages.push(...incoming);
      added += incoming.length;
    } catch (error) {
      errors.push(file.name + ' · ' + error.message);
    } finally {
      if (view) await view.destroy();
    }
  }
  if (added) remember(before);
  if (selected === null && pages.length) selected = pages[0].id;
  busy = false;
  $('files').value = '';
  refresh();
  notify(
    `${added} page${added === 1 ? '' : 's'} added.${errors.length ? ' ' + errors.join(' · ') : ' Select a page or drag pages into order.'}`,
  );
}
$('add').onclick = $('browse').onclick = () => $('files').click();
const resetPicker = () => {
  $('files').accept = formats.map((f) => '.' + f).join(',');
  delete $('files').dataset.after;
};
$('files').oncancel = resetPicker;
$('files').onchange = async (e) => {
  const after = e.target.dataset.after,
    files = Array.from(e.target.files);
  resetPicker();
  await addFiles(files);
  if (after && pages.length) $(after).click();
};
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
  $('range').value = '';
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
$('undo').onclick = () => restore(history, future, 'Last change undone.');
$('redoPacket').onclick = () =>
  restore(future, history, 'Last change restored.');
$('clear').onclick = () => {
  remember();
  pages = [];
  selected = null;
  for (const el of document.querySelectorAll('aside input,aside select')) {
    if (el.type === 'checkbox') el.checked = false;
    else if (el.tagName === 'SELECT')
      el.selectedIndex = ['numPos', 'wmPos'].includes(el.id)
        ? el.id === 'numPos'
          ? 7
          : 4
        : 0;
    else el.value = el.defaultValue;
  }
  refresh();
  updateOptions();
  updateReading();
  $('answer').textContent = '';
  $('follow').value = '';
  $('pen').value = 'Text';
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
function range(raw = $('range').value.trim()) {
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
async function packet(items, print = false) {
  const layout = print ? $('impose').value : '1';
  const out = await PDFDocument.create();
  const margin = Number($('crop').value);
  if (!$('crop').checkValidity()) throw Error('Check crop size.');
  const paper = {
    Letter: [612, 792],
    A3: [842, 1191],
    A5: [420, 595],
    Legal: [612, 1008],
    A4: [595, 842],
  }[$('paper').value];
  const font = await out.embedFont(StandardFonts.Helvetica);
  const logo = $('logo').files[0];
  if (logo?.size > 5000000) throw Error('Choose a watermark image under 5 MB.');
  const mark = logo
    ? await (logo.type === 'image/png'
        ? out.embedPng(await logo.arrayBuffer())
        : out.embedJpg(await logo.arrayBuffer()))
    : null;
  const color = rgb(
    ...$('stampColor')
      .value.slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16) / 255),
  );
  const opacity = Math.max(0.01, Math.min(1, +$('opacity').value / 100));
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
    function position(u, v) {
      const [a, d] = {
        0: [u, v],
        90: [w - v, u],
        180: [w - u, h - v],
        270: [v, h - u],
      }[angle];
      return { x: x + a, y: y + d, rotate: degrees(angle) };
    }
    function anchor(pos, width, height) {
      const [row, col] = pos.split(' ');
      const u =
        col === 'Left'
          ? 14
          : col === 'Right'
            ? W - width - 14
            : (W - width) / 2;
      const v =
        row === 'Top'
          ? H - height - 14
          : row === 'Bottom'
            ? 14
            : (H - height) / 2;
      return [u, v];
    }
    function stamp(text, pos, size, alpha = 1, shift = 0) {
      if (!text) return;
      size = Math.min(
        size,
        Math.max(1, W - 28) / font.widthOfTextAtSize(text, 1),
      );
      const [u, v] = anchor(pos, font.widthOfTextAtSize(text, size), size);
      page.drawText(text, {
        ...position(u, v + shift),
        font,
        size,
        opacity: alpha,
        color,
      });
    }
    const numbered =
      $('numbers').checked &&
      !(i === 0 && $('skipFirst').checked) &&
      !(i === items.length - 1 && $('skipLast').checked);
    const location = $('numPos').value;
    for (const [side, key] of [
      ['Top', 'topline'],
      ['Bottom', 'bottomline'],
    ]) {
      const pos = side + ' ' + $('align').value;
      stamp(
        $(key).value,
        pos,
        11,
        1,
        numbered && pos === location ? (side === 'Top' ? -15 : 15) : 0,
      );
    }
    if (numbered) {
      const start = Math.max(0, Math.floor(+$('first').value));
      const n = i + start - Number($('skipFirst').checked);
      const last =
        start +
        items.length -
        1 -
        Number($('skipFirst').checked) -
        Number($('skipLast').checked);
      stamp(
        [n + ' / ' + last, String(n), 'Page ' + n][$('numStyle').selectedIndex],
        location,
        10,
      );
    }
    if (mark) {
      const fit = mark.scale(
        Math.min((W * 0.35) / mark.width, (H * 0.25) / mark.height),
      );
      page.drawImage(mark, {
        ...fit,
        ...position(...anchor($('wmPos').value, fit.width, fit.height)),
        opacity,
      });
    }
    stamp($('watermark').value, $('wmPos').value, 54, opacity);
    if (paper && layout === '1') {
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
  if (layout !== '1')
    return (await import('./print.js')).impose(
      out,
      paper || [612, 792],
      layout,
    );
  return out;
}
async function finish(doc) {
  const scale = Number($('quality').value) || ($('gray').checked ? 2 : 0);
  if (!scale && $('quality').value === 'smart')
    await (await import('./optimize.js')).optimize(doc, notify);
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
    forgetDownload();
    if (
      mode === 'read' &&
      $('ai').value === 'Ask a question' &&
      !$('prompt').value.trim()
    )
      throw Error('Type your question under Read with AI.');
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
      const groups = [];
      if ($('group').value === 'source') {
        const bySource = new Map();
        for (const item of items) {
          if (!bySource.has(item.sourceId)) bySource.set(item.sourceId, []);
          bySource.get(item.sourceId).push(item);
        }
        groups.push(...bySource.values());
      } else if ($('group').value === 'ranges') {
        if (!$('range').value.trim())
          throw Error('Enter ranges such as 1-3, 4-6.');
        for (const part of $('range').value.split(','))
          groups.push(range(part));
      } else {
        const chunk = {
          1: 1,
          halves: Math.ceil(items.length / 2),
          fixed: Number($('chunk').value),
        }[$('group').value];
        if (!Number.isInteger(chunk) || chunk < 1 || chunk > 150)
          throw Error('Choose a group size between 1 and 150.');
        for (let i = 0; i < items.length; i += chunk)
          groups.push(items.slice(i, i + chunk));
      }
      for (const [i, group] of groups.entries())
        files[name + '-' + (i + 1) + '.pdf'] = await finish(
          await packet(group),
        );
      data = zip(files);
      suffix = 'zip';
    } else {
      const doc = await packet(items, mode === 'pdf');
      if (['convert', 'read'].includes(mode)) {
        if ($('password').value)
          throw Error(
            'Password protection applies only to PDF. Clear the password to continue.',
          );
        const { convert } = await import('./convert.js');
        const controller = new AbortController(),
          stop = $('stopExport');
        stop.hidden = false;
        stop.textContent =
          mode === 'read' ? 'Cancel reading' : 'Cancel conversion';
        stop.onclick = () => {
          controller.abort();
          notify(
            mode === 'read' ? 'Stopping…' : 'Stopping after the current page…',
          );
        };
        let result;
        try {
          result = await convert(
            await doc.save(),
            mode === 'read' ? 'ai' : $('format').value.toLowerCase(),
            notify,
            controller.signal,
            items.map((item) => pages.indexOf(item) + 1),
          );
          controller.signal.throwIfAborted();
        } catch (e) {
          if (e.name === 'AbortError') {
            notify(
              mode === 'read' ? 'Reading cancelled.' : 'Conversion cancelled.',
            );
            return;
          }
          throw e;
        } finally {
          stop.hidden = true;
          stop.onclick = null;
        }
        if (!result) {
          notify('Reading complete.');
          return;
        }
        [data, suffix] = result;
      } else data = await finish(doc);
    }
    // Use one backing file for download and optional device sharing.
    const filename =
      name + (mode === 'single' ? '-selected-page' : '') + '.' + suffix;
    const artifact = new File([data], filename, {
      type: suffix === 'pdf' ? 'application/pdf' : 'application/octet-stream',
    });
    const url = URL.createObjectURL(artifact);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    if (navigator.canShare?.({ files: [artifact] })) {
      $('share').hidden = false;
      $('share').textContent = 'Share ' + a.download;
      $('share').onclick = async () => {
        try {
          await navigator.share({ files: [artifact] });
        } catch (e) {
          if (e.name !== 'AbortError')
            notify('File sharing unavailable. Use your download instead.');
        }
      };
    }
    notify(
      (mode === 'convert' && $('format').value === 'pdfa'
        ? 'Ready · Image-only copy · Validate before archiving · '
        : 'Ready · ') +
        a.download +
        ' · ' +
        Math.ceil(data.byteLength / 1024) +
        ' KB',
    );
  });
}
for (const mode of ['split', 'convert', 'read'])
  $(mode).onclick = () => run(mode);

for (const key of ['wmPos', 'numPos']) {
  for (const row of ['Top', 'Middle', 'Bottom'])
    for (const col of ['Left', 'Center', 'Right'])
      $(key).add(new Option(row + ' ' + col));
  $(key).selectedIndex = key === 'numPos' ? 7 : 4;
}
for (const [value, name] of Object.entries({
  eng: 'English',
  spa: 'Spanish',
  fra: 'French',
  deu: 'German',
  ita: 'Italian',
  por: 'Portuguese',
  ara: 'Arabic',
  chi_sim: 'Chinese · Simplified',
  chi_tra: 'Chinese · Traditional',
  nld: 'Dutch',
  hin: 'Hindi',
  jpn: 'Japanese',
  kor: 'Korean',
  pol: 'Polish',
  rus: 'Russian',
  tur: 'Turkish',
  ukr: 'Ukrainian',
  vie: 'Vietnamese',
})) {
  for (const key of ['language', 'secondLanguage'])
    $(key).add(new Option(name, value));
}
function updateOptions() {
  $('printHint').hidden = $('impose').value === '1';
  const format = $('format').value.toLowerCase();
  $('svgOptions').hidden = format !== 'svg';
  $('slideOptions').hidden = format !== 'pptx';
  $('exportInfo').textContent =
    {
      pdfa: 'Experimental · Creates an image-only PDF/A-2b copy. Text will no longer be selectable or searchable. Keep the original and validate the copy before archiving.',
      docx: 'Rebuild paragraphs, tables, embedded pictures and page breaks. Layout can change.',
      xlsx: 'One sheet per page. Columns and numeric cells are inferred. Check the result before calculating.',
      csv: 'Approximate columns, with a blank row between pages.',
      pptx: 'Horizontal text becomes editable where possible. Scans and graphics remain images.',
      svg: 'Export paths, images and text where supported. Check complex artwork.',
      ocr: 'Read scans on this device. Choose one or two languages.',
      searchable:
        'Preserve searchable pages with Skip enabled. Disable it for mixed pages with scanned sections.',
    }[format] || 'Exports use your selected page range.';

  $('numberSettings').hidden = !$('numbers').checked;
  $('groupSize').hidden = $('group').value !== 'fixed';
  $('langs').hidden = !['ocr', 'ocrdoc', 'searchable'].includes(
    $('format').value,
  );
}
for (const key of ['impose', 'numbers', 'format', 'group'])
  $(key).onchange = updateOptions;
for (const id of ['rotateAll', 'deleteRange'])
  $(id).onclick = () => {
    try {
      const set = new Set(range());
      if (
        id === 'deleteRange' &&
        !confirm('Remove ' + set.size + ' pages from this packet?')
      )
        return;
      remember();
      if (id === 'rotateAll')
        for (const page of set) page.rotation = (page.rotation + 90) % 360;
      else {
        pages = pages.filter((page) => !set.has(page));
        selected = pages[0]?.id ?? null;
        $('range').value = '';
      }
      refresh();
      notify('Updated ' + set.size + ' pages.');
    } catch (e) {
      notify(e.message);
    }
  };
$('web').onclick = async () => {
  if (busy) return;
  busy = true;
  refresh();
  let file;
  try {
    const url = new URL($('address').value);
    if (url.protocol !== 'https:' || url.username || url.password)
      throw Error();
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15000),
    });
    if (
      !response.ok ||
      !response.headers.get('content-type')?.includes('text/html')
    )
      throw Error();
    const stream = response.body.getReader(),
      chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      size += value.length;
      if (size > 5000000) {
        await stream.cancel();
        throw Error();
      }
      chunks.push(value);
    }
    file = new File(chunks, url.hostname + '.html');
  } catch {
    notify(
      'Unable to read that web page. Try a public HTTPS page that permits cross-origin access or import a saved HTML file.',
    );
  } finally {
    busy = false;
    refresh();
  }
  if (file) await addFiles([file]);
};
import { directory } from './directory.js';
directory(() => pages.length > 0, notify);

$('viewer').onclick = () =>
  task(async () => {
    const items = range(),
      doc = await packet(items, true);
    const { preview } = await import('./reader.js');
    const index = await preview(
      await doc.save(),
      $('impose').value !== '1'
        ? 1
        : Math.max(1, items.findIndex((item) => item.id === selected) + 1),
    );
    if ($('impose').value !== '1') {
      notify('Print preview closed.');
      return;
    }
    selected = items[index - 1].id;
    notify('Selected page from preview.');
  });
$('replaceAll').onclick = () =>
  task(async () => {
    const { replace } = await import('./replace.js');
    const updates = await replace(
      pages,
      range(),
      $('matchText').value,
      $('replacement').value,
      notify,
    );
    if (!updates) return;
    if (updates.size) {
      remember();
      for (const [page, change] of updates) Object.assign(page, change);
    }
    notify(
      'Changed ' +
        updates.size +
        ' pages. Preview your packet before downloading.',
    );
  });

function updateReading() {
  const ask = $('ai').value === 'Ask a question',
    translate = $('ai').value === 'Translate';
  const other = translate && $('targetLanguage').value === 'other';
  const native = other || $('readingEngine').value === 'native';
  $('engineField').hidden = other;
  $('questionField').hidden = !ask;
  $('lengthField').hidden = ask || translate || native;
  $('languageField').hidden = !translate;
  $('otherField').hidden = !other;
  $('read').textContent = ask
    ? 'Ask about selected pages'
    : translate
      ? 'Translate selected pages'
      : 'Summarize selected pages';
  $('readingHint').textContent =
    (native
      ? 'Requires a supported browser model. Your device may need to download it.'
      : translate
        ? 'First use downloads about 41 MB per language including the engine.'
        : 'English text. First use downloads about ' +
          (ask ? '77' : '91') +
          ' MB including model files from Hugging Face.') +
    ' Processing stays on this device. Check results against the PDF.';
}
for (const id of ['ai', 'targetLanguage', 'readingEngine'])
  $(id).onchange = updateReading;
updateReading();
