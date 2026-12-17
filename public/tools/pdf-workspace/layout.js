// Reconstruct rows from positioned runs, independently of the PDF's drawing order.
export function rowsFromRuns(runs) {
  const rows = [];
  for (const run of runs
    .filter((r) => r.text.trim())
    .sort((a, b) => a.y - b.y || a.x - b.x)) {
    let row = rows.at(-1);
    if (
      !row ||
      Math.abs(run.y - row.y) > Math.max(2, Math.min(run.size, row.size) * 0.32)
    ) {
      row = { y: run.y, size: run.size, cells: [] };
      rows.push(row);
    }
    row.cells.push({ ...run });
  }
  for (const row of rows) {
    const cells = [];
    for (const run of row.cells.sort((a, b) => a.x - b.x)) {
      const prev = cells.at(-1),
        gap = prev ? run.x - prev.x - prev.width : Infinity;
      if (prev && gap < Math.max(9, run.size * 0.85) && gap > -run.size * 0.3) {
        prev.text += (gap > run.size * 0.13 ? ' ' : '') + run.text;
        prev.width = run.x + run.width - prev.x;
      } else cells.push(run);
    }
    row.cells = cells;
  }
  // Repeated left edges identify columns. Keep holes rather than shifting later cells.
  for (let i = 0; i < rows.length;) {
    if (rows[i].cells.length < 2) {
      i++;
      continue;
    }
    let end = i + 1;
    const anchors = rows[i].cells.map((cell) => cell.x);
    while (end < rows.length) {
      const row = rows[end];
      if (
        row.cells.length < 2 ||
        row.y - rows[end - 1].y > Math.max(42, row.size * 3)
      )
        break;
      if (
        row.cells.filter((c) => anchors.some((x) => Math.abs(c.x - x) < 12))
          .length < 2
      )
        break;
      for (const c of row.cells)
        if (!anchors.some((x) => Math.abs(c.x - x) < 12)) anchors.push(c.x);
      end++;
    }
    if (end > i + 1 && anchors.length <= 64) {
      anchors.sort((a, b) => a - b);
      for (const row of rows.slice(i, end)) {
        const columns = anchors.map(() => null);
        for (const c of row.cells) {
          const idx = anchors.findIndex((x) => Math.abs(c.x - x) < 12);
          if (columns[idx]) {
            columns[idx].text += ' ' + c.text;
            continue;
          }
          columns[idx] = c;
        }
        row.cells = columns;
        row.table = i;
      }
    }
    i = end;
  }
  return rows;
}
export async function pageRows(page) {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const runs = content.items
    .filter((item) => item.str?.trim())
    .map((item) => {
      const [a, b, c, d, x, y] = pdfjsLib.Util.transform(
        viewport.transform,
        item.transform,
      );
      const font = content.styles[item.fontName]?.fontFamily || '';
      const loaded = page.commonObjs.has(item.fontName)
        ? page.commonObjs.get(item.fontName)
        : null;
      return {
        x,
        y,
        size: Math.hypot(c, d) || Math.hypot(a, b),
        width: item.width,
        text: item.str.trim(),
        bold: !!loaded?.bold || /bold|black/i.test(loaded?.name || font),
        italic: !!loaded?.italic,
      };
    });
  // A rotated page can present a whole row as a column. Use source geometry for data exports.
  if (page.rotate % 180) {
    for (const [i, item] of content.items
      .filter((item) => item.str?.trim())
      .entries()) {
      runs[i].x = item.transform[4];
      runs[i].y = viewport.width - item.transform[5];
    }
  }
  return rowsFromRuns(runs);
}
export const grid = (rows) =>
  rows.map((row) => row.cells.map((c) => c?.text || ''));
export function csv(sheets) {
  const escape = (value) => {
    const v = String(value);
    const safe =
      /^\s*[=+@-]/.test(v) && !/^[-+]?\d+(\.\d+)?$/.test(v) ? "'" + v : v;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return sheets
    .map((rows) =>
      grid(rows)
        .map((cells) => cells.map(escape).join(','))
        .join('\r\n'),
    )
    .join('\r\n\r\n');
}
