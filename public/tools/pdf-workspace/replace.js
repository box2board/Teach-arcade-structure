import { openObjects } from './page-objects.js';
import { annotate } from './annotate.js';
import { view } from './io.js';

function review(matches) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Review replacements');
  const form = document.createElement('form');
  form.method = 'dialog';
  form.innerHTML =
    '<div class="bar"><strong>Review replacements</strong><button value="cancel">Cancel</button><button value="apply" class="primary">Apply selected</button></div><p class="hint">Only visible, horizontal text objects are listed. The replacement uses a standard font and shrinks to fit. Check the result in Preview. Use Undo to revert the whole change.</p>';
  for (const m of matches) {
    const label = document.createElement('label');
    label.className = 'check';
    const choice = document.createElement('input');
    choice.type = 'checkbox';
    choice.checked = true;
    choice.onchange = () => (m.enabled = choice.checked);
    label.append(
      choice,
      document.createTextNode(
        'Page ' +
          m.number +
          ' · ' +
          m.original +
          ' → ' +
          (m.text || '[remove]'),
      ),
    );
    form.append(label);
  }
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(
    (resolve) =>
      (dialog.onclose = () => {
        dialog.remove();
        resolve(dialog.returnValue === 'apply');
      }),
  );
}
export async function replace(pages, items, find, replacement, notify) {
  if (!find.trim() || find === replacement)
    throw Error('Enter different search and replacement text.');
  const sources = new Map(),
    matches = [];
  for (const item of new Set(items)) {
    if (!sources.has(item.bytes)) sources.set(item.bytes, []);
    sources.get(item.bytes).push(item);
  }
  for (const [bytes, group] of sources) {
    const engine = await openObjects(bytes);
    let pdf;
    try {
      pdf = await view(bytes);
      for (const item of group) {
        const page = await pdf.getPage(item.index + 1);
        const viewport = page.getViewport({
          scale: 1,
          rotation: item.rotation + page.rotate,
        });
        const number = pages.indexOf(item) + 1;
        notify('Checking page ' + number + '…');
        engine.inspect(item.index, viewport, (objects) => {
          for (const o of objects) {
            if (
              !o.text.includes(find) ||
              Math.abs(o.angle) > 0.005 ||
              o.alpha !== 255 ||
              o.x < 0 ||
              o.y <= 0 ||
              o.y > viewport.height ||
              o.x + o.width > viewport.width + 3 ||
              o.width <= 0
            )
              continue;
            if (matches.length >= 500)
              throw Error('More than 500 matches. Select fewer pages.');
            const text = o.text.replaceAll(find, () => replacement);
            if (text.length > 4096)
              throw Error('Replacement is too long for this line.');
            matches.push({
              tool: 'Replace text',
              number,
              item,
              viewport,
              original: o.text,
              text,
              x: o.x,
              y: o.y,
              size: o.size,
              width: o.width,
              bold: o.bold,
              color: '#' + o.color,
              enabled: true,
            });
          }
        });
        page.cleanup();
      }
    } finally {
      engine.close();
      await pdf?.destroy();
    }
  }
  if (!matches.length) {
    notify(
      'No matching single text objects in this range. Check capitalization, or try OCR for scans.',
    );
    return;
  }
  if (!(await review(matches))) {
    notify('No changes applied.');
    return;
  }
  const updates = new Map();
  let size = 0;
  for (const item of new Set(
    matches.filter((m) => m.enabled).map((m) => m.item),
  )) {
    const marks = matches.filter((m) => m.item === item && m.enabled);
    notify('Editing page ' + marks[0].number + '…');
    const result = await annotate(item, marks, marks[0].viewport);
    size += result.bytes.byteLength;
    if (size > 120000000)
      throw Error('Select a smaller range. No changes applied.');
    updates.set(item, result);
  }
  return updates;
}
