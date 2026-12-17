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
export function documentBytes(text, type) {
  const lines = text.split('\n');
  const paragraphs = lines.map((s) => '<p>' + xml(s) + '</p>').join('');
  switch (type) {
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
