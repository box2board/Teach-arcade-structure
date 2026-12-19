import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { parse } from 'parse5';
import { book, unpackBook } from '../public/tools/pdf-workspace/ebooks.js';
const root = new URL('../public/tools/', import.meta.url);
const load = (path) => readFile(new URL(path, root), 'utf8');
function* walk(node) {
  yield node;
  for (const child of node.childNodes || []) yield* walk(child);
}
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const content = (node) =>
  Array.from(walk(node), (n) => n.value || '')
    .join('')
    .trim();
const tools = [...walk(parse(await load('index.html')))];
const card = (n) => attr(n, 'href') === '/tools/pdf-workspace/';
assert.equal(tools.filter(card).length, 1);
assert.ok(
  [...walk(tools.find((n) => attr(n, 'id') === 'creation-tools'))].some(card),
);
const rootPage = [...walk(parse(await load('pdf-workspace/index.html')))];
const directory = JSON.parse(await load('pdf-workspace/tools.json'));
assert.equal(directory.length, 98);
assert.equal(new Set(directory.map((t) => t.reference)).size, 98);
for (const tool of directory) {
  const [id, option] = tool.action.split(':');
  const el = rootPage.find((n) => attr(n, 'id') === id);
  assert.ok(el, tool.name);
  if (option)
    assert.ok(
      [...walk(el)].some(
        (n) =>
          n.tagName === 'option' && (attr(n, 'value') ?? content(n)) === option,
      ),
      tool.action,
    );
  assert.ok(
    tool.detail &&
      tool.status &&
      tool.reference.startsWith('https://pdfcandy.com/'),
  );
}
const text = 'Classroom materials · 你好 · '.repeat(300);
assert.ok(new TextDecoder().decode(unpackBook(book(text))).includes(text));
console.log(
  '98 tool bindings, Creation Tools placement and multi-record MOBI round trip passed.',
);

import {
  rowsFromRuns,
  grid,
  csv,
} from '../public/tools/pdf-workspace/layout.js';
import { sheetOrder } from '../public/tools/pdf-workspace/print.js';
assert.deepEqual(sheetOrder(5, 'booklet'), [
  [null, 0],
  [1, null],
  [null, 2],
  [3, 4],
]);
assert.deepEqual(sheetOrder(3, '2'), [
  [0, 1],
  [2, null],
]);
assert.deepEqual(sheetOrder(3, '4'), [[0, 1, 2, null]]);
const rows = rowsFromRuns(
  [
    [200, 30, '-2.5'],
    [0, 10, 'Student'],
    [100, 10, 'Test'],
    [200, 10, 'Quiz'],
    [0, 30, '=A1'],
  ].map(([x, y, text]) => ({ x, y, text, width: 40, size: 12 })),
);
assert.deepEqual(grid(rows), [
  ['Student', 'Test', 'Quiz'],
  ['=A1', '', '-2.5'],
]);
assert.ok(csv([rows]).endsWith('"\u0027=A1","","-2.5"'));
console.log('Booklet, handout, table alignment and CSV checks passed.');
