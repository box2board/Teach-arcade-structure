import { encode, zip } from './io.js';
import { grid } from './layout.js';
const ns = 'http://schemas.openxmlformats.org/';
const relNS = ns + 'officeDocument/2006/relationships';
const escape = (value) =>
  String(value)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const rels = (entries) =>
  `<Relationships xmlns="${ns}package/2006/relationships">${entries.map(([type, target], i) => `<Relationship Id="r${i + 1}" Type="${relNS}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
function packageFiles(root, types, files) {
  const manifest = `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="xml" ContentType="application/xml"/>${Object.entries(
    types,
  )
    .map(
      ([path, type]) =>
        `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`,
    )
    .join('')}</Types>`;
  const entries = {
    '[Content_Types].xml': manifest,
    '_rels/.rels': rels([['officeDocument', root]]),
    ...files,
  };
  return zip(
    Object.fromEntries(
      Object.entries(entries).map(([key, v]) => [
        key,
        typeof v === 'string' ? encode(v) : v,
      ]),
    ),
  );
}
function column(n) {
  let s = '';
  for (n++; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export function workbook(sheets) {
  const files = {},
    types = { 'xl/workbook.xml': 'spreadsheetml.sheet.main' },
    links = [];
  const tabs = sheets
    .map((rows, i) => {
      const path = 'worksheets/sheet' + (i + 1) + '.xml';
      links.push(['worksheet', path]);
      types['xl/' + path] = 'spreadsheetml.worksheet';
      const widths = [];
      const body = grid(rows)
        .map((cells, r) => {
          if (cells.length > 16384)
            throw Error('Too many spreadsheet columns.');
          const values = cells
            .map((s, j) => {
              if (!s) return '';
              widths[j] = Math.min(60, Math.max(widths[j] || 12, s.length + 3));
              const address = column(j) + (r + 1);
              const numeric =
                /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s) &&
                s.replace(/\D/g, '').length <= 15;
              return numeric
                ? `<c r="${address}"><v>${s}</v></c>`
                : `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${escape(s)}</t></is></c>`;
            })
            .join('');
          return `<row r="${r + 1}">${values}</row>`;
        })
        .join('');
      const cols = widths
        .map(
          (w, i) =>
            `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`,
        )
        .join('');
      files['xl/' + path] =
        `<worksheet xmlns="${ns}spreadsheetml/2006/main">${cols ? '<cols>' + cols + '</cols>' : ''}<sheetData>${body}</sheetData></worksheet>`;
      return `<sheet name="Page ${i + 1}" sheetId="${i + 1}" r:id="r${i + 1}"/>`;
    })
    .join('');
  files['xl/workbook.xml'] =
    `<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${relNS}"><sheets>${tabs}</sheets></workbook>`;
  files['xl/_rels/workbook.xml.rels'] = rels(links);
  return packageFiles('xl/workbook.xml', types, files);
}
function run(cell) {
  if (!cell) return '';
  const size = Math.max(12, Math.min(144, Math.round(cell.size * 2)));
  return `<w:r><w:rPr>${cell.bold ? '<w:b/>' : ''}${cell.italic ? '<w:i/>' : ''}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escape(cell.text)}</w:t></w:r>`;
}
function table(rows) {
  const width = Math.floor(10440 / rows[0].cells.length);
  const borders = ['top', 'left', 'right', 'bottom', 'insideH', 'insideV']
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:color="B9CBE0"/>`)
    .join('');
  const body = rows
    .map(
      (r, i) =>
        '<w:tr>' +
        r.cells
          .map(
            (c) =>
              `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${i ? '' : '<w:shd w:fill="E4EEF9"/>'}</w:tcPr><w:p>${run(c)}</w:p></w:tc>`,
          )
          .join('') +
        '</w:tr>',
    )
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="10440" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${rows[0].cells.map(() => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>${body}</w:tbl>`;
}
function picture(id, w, h) {
  const scale = Math.min(6600000 / w, 4000000 / h, 12700);
  const width = Math.round(w * scale),
    height = Math.round(h * scale);
  return `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="${width}" cy="${height}"/><wp:docPr id="${id}" name="Picture ${id}"/><a:graphic><a:graphicData uri="${ns}drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="r${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
export function word(pages) {
  const files = {},
    links = [];
  const body = pages
    .map(({ rows, pictures }) => {
      const blocks = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row.table !== undefined) {
          let last = i;
          while (rows[last + 1]?.table === row.table) last++;
          blocks.push({ y: row.y, xml: table(rows.slice(i, last + 1)) });
          i = last;
        } else
          blocks.push({
            y: row.y,
            xml:
              '<w:p><w:pPr><w:spacing w:after="70"/></w:pPr>' +
              row.cells.map(run).join('<w:r><w:tab/></w:r>') +
              '</w:p>',
          });
      }
      for (const { bytes, y, width, height } of pictures) {
        const id = links.length + 1,
          path = 'media/picture' + id + '.png';
        links.push(['image', path]);
        files['word/' + path] = bytes;
        blocks.push({ y, xml: picture(id, width, height) });
      }
      return blocks
        .sort((a, b) => a.y - b.y)
        .map((b) => b.xml)
        .join('');
    })
    .join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  files['word/_rels/document.xml.rels'] = rels(links);
  files['word/document.xml'] =
    `<w:document xmlns:w="${ns}wordprocessingml/2006/main" xmlns:r="${relNS}" xmlns:a="${ns}drawingml/2006/main" xmlns:pic="${ns}drawingml/2006/picture" xmlns:wp="${ns}drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return packageFiles(
    'word/document.xml',
    { 'word/document.xml': 'wordprocessingml.document.main' },
    files,
  );
}
export function addSlide(deck, viewport, { items, background }) {
  const slide = deck.addSlide();
  const scale = Math.min(13.333 / viewport.width, 7.5 / viewport.height);
  const w = viewport.width * scale,
    h = viewport.height * scale,
    x = (13.333 - w) / 2,
    y = (7.5 - h) / 2;
  slide.addImage({ data: background, w, h, x, y });
  for (const t of items) {
    const fontSize = t.size * scale * 72;
    const fontFace = /times|serif/i.test(t.family)
      ? 'Times New Roman'
      : /courier|mono/i.test(t.family)
        ? 'Courier New'
        : 'Arial';
    slide.addText(t.text, {
      x: x + t.x * scale,
      y: y + (t.y - t.size * 0.95) * scale,
      w: Math.max(0.05, (t.width + t.size * 0.55) * scale),
      h: t.size * scale * 1.25,
      fontFace,
      fontSize,
      color: t.color,
      bold: t.bold,
      italic: t.italic,
      margin: 0,
      wrap: false,
      align: 'left',
      valign: 'middle',
      paraSpaceAfter: 0,
      paraSpaceBefore: 0,
    });
  }
}
