import { encode, zip } from './io.js';
const xml = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const pack = (entries) =>
  zip(
    Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, encode(v)])),
  );
const ns = 'http://schemas.openxmlformats.org/';
function office(word, body) {
  const dir = word ? 'word' : 'xl',
    file = word ? 'document' : 'workbook',
    type = word ? 'wordprocessingml' : 'spreadsheetml';
  const rel = (kind, target) =>
    `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="r1" Type="${ns}officeDocument/2006/relationships/${kind}" Target="${target}"/></Relationships>`;
  return pack({
    '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/${dir}/${file}.xml" ContentType="application/vnd.openxmlformats-officedocument.${type}.${word ? 'document' : 'sheet'}.main+xml"/>${word ? '' : '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'}</Types>`,
    '_rels/.rels': rel('officeDocument', dir + '/' + file + '.xml'),
    ...(word
      ? {
          'word/document.xml': `<w:document xmlns:w="${ns}wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
        }
      : {
          'xl/workbook.xml': `<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets><sheet name="Pages" sheetId="1" r:id="r1"/></sheets></workbook>`,
          'xl/_rels/workbook.xml.rels': rel(
            'worksheet',
            'worksheets/sheet1.xml',
          ),
          'xl/worksheets/sheet1.xml': `<worksheet xmlns="${ns}spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`,
        }),
  });
}
export function documentBytes(text, type) {
  const lines = text.split('\n');
  const paragraphs = lines.map((s) => '<p>' + xml(s) + '</p>').join('');
  switch (type) {
    case 'docx':
      return office(
        true,
        lines
          .map(
            (s) =>
              '<w:p><w:r><w:t xml:space="preserve">' +
              xml(s) +
              '</w:t></w:r></w:p>',
          )
          .join(''),
      );
    case 'xlsx':
      return office(
        false,
        lines
          .map(
            (s) =>
              '<row>' +
              s
                .split('\t')
                .map(
                  (v) => '<c t="inlineStr"><is><t>' + xml(v) + '</t></is></c>',
                )
                .join('') +
              '</row>',
          )
          .join(''),
      );
    case 'csv':
      return encode(
        lines
          .map((s) =>
            s
              .split('\t')
              .map(
                (v) =>
                  '"' +
                  (/^[\s]*[=+@-]/.test(v) ? "'" : '') +
                  v.replaceAll('"', '""') +
                  '"',
              )
              .join(','),
          )
          .join('\r\n'),
      );
    case 'html':
      return encode(
        '<!doctype html><meta charset="utf-8"><title>PDF export</title>' +
          paragraphs,
      );
    case 'rtf':
      return encode(
        '{\\rtf1\\ansi\\uc1 ' +
          text
            .replace(/[\\{}]/g, '\\$&')
            .replace(
              /[^\x00-\x7f]/g,
              (c) => '\\u' + ((c.charCodeAt(0) << 16) >> 16) + '?',
            )
            .replaceAll('\n', '\\par\n') +
          '}',
      );
    case 'odt':
      return pack({
        mimetype: 'application/vnd.oasis.opendocument.text',
        'META-INF/manifest.xml':
          '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>',
        'content.xml':
          '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2"><office:body><office:text>' +
          lines.map((s) => '<text:p>' + xml(s) + '</text:p>').join('') +
          '</office:text></office:body></office:document-content>',
      });
    case 'epub':
      return pack({
        mimetype: 'application/epub+zip',
        'META-INF/container.xml':
          '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
        'book.opf': `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>PDF export</dc:title><dc:language>en</dc:language><dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="text" href="text.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine><itemref idref="text"/></spine></package>`,
        'text.xhtml':
          '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>PDF export</title></head><body><nav epub:type="toc"><ol><li><a href="#start">Pages</a></li></ol></nav><main id="start">' +
          paragraphs +
          '</main></body></html>',
      });
    default:
      return encode(text);
  }
}
