import { view, render } from './io.js';
const $ = (id) => document.getElementById(id);
export async function preview(bytes, start) {
  const doc = await view(bytes),
    dialog = $('reader'),
    area = $('paperPreview');
  let index = start,
    zoom = 1,
    version = 0,
    searchVersion = 0;
  const texts = new Map();
  const message = $('found');
  async function show() {
    const job = ++version;
    $('pageNo').value = index;
    $('of').textContent = 'of ' + doc.numPages;
    $('previous').disabled = index === 1;
    $('next').disabled = index === doc.numPages;
    $('zoom').textContent = Math.round(zoom * 100) + '%';
    try {
      const page = await doc.getPage(index);
      const size = page.getViewport({ scale: 1 });
      const width = Math.min(area.clientWidth - 30, 880) * zoom;
      const c = await render(
        page,
        Math.min(
          (width * 1.5) / size.width,
          3600 / Math.max(size.width, size.height),
        ),
      );
      if (job !== version || !dialog.open) return;
      c.style.width = width + 'px';
      c.setAttribute('aria-label', 'Page ' + index);
      area.replaceChildren(c);
      area.scrollTop = 0;
      area.scrollLeft = 0;
      page.cleanup();
    } catch {
      if (dialog.open) message.textContent = 'Unable to render this page.';
    }
  }
  $('pageNo').max = doc.numPages;
  $('pageNo').onchange = () => {
    index = Math.min(doc.numPages, Math.max(1, Math.floor(+$('pageNo').value)));
    show();
  };
  $('previous').onclick = () => {
    index--;
    show();
  };
  $('next').onclick = () => {
    index++;
    show();
  };
  $('plus').onclick = () => {
    zoom = Math.min(3, zoom + 0.25);
    show();
  };
  $('minus').onclick = () => {
    zoom = Math.max(0.5, zoom - 0.25);
    show();
  };
  $('findText').value = '';
  message.textContent = '';
  $('findForm').onsubmit = async (e) => {
    e.preventDefault();
    const query = $('findText').value.trim().toLowerCase(),
      ticket = ++searchVersion;
    if (!query) return;
    message.textContent = 'Searching…';
    const matches = [];
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        if (ticket !== searchVersion || !dialog.open) return;
        if (!texts.has(n)) {
          const page = await doc.getPage(n);
          const content = await page.getTextContent();
          texts.set(
            n,
            content.items
              .map((t) => t.str)
              .join(' ')
              .replace(/\s+/g, ' ')
              .toLowerCase(),
          );
        }
        if (texts.get(n).includes(query)) matches.push(n);
      }
      if (ticket !== searchVersion) return;
      if (!matches.length) {
        message.textContent = 'No text matches. Scanned pages may need OCR.';
        return;
      }
      index = matches.find((n) => n > index) ?? matches[0];
      message.textContent = 'Matching pages · ' + matches.join(', ');
      show();
    } catch {
      if (dialog.open) message.textContent = 'Search unavailable.';
    }
  };
  $('done').onclick = () => dialog.close();
  dialog.showModal();
  show();
  await new Promise((resolve) => (dialog.onclose = resolve));
  version++;
  searchVersion++;
  area.replaceChildren();
  texts.clear();
  for (const id of ['previous', 'next', 'plus', 'minus', 'done'])
    $(id).onclick = null;
  $('findForm').onsubmit = null;
  $('pageNo').onchange = null;
  await doc.destroy();
  return index;
}
