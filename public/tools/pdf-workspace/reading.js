import { addText } from './io.js';
const $ = (id) => document.getElementById(id);
import {runAI} from '../../assets/ai/engine.js';

function display(title, body, source, question) {
  const dialog = $('result');
  $('resultTitle').textContent = title;
  $('answer').textContent = body;
  $('sourceNote').textContent =
    source + ' · Verify with the original document.';
  $('followForm').hidden = !question;
  $('follow').value = '';
  $('followForm').onsubmit = (e) => {
    e.preventDefault();
    if (!$('follow').value.trim()) return;
    $('prompt').value = $('follow').value;
    dialog.close();
    $('read').click();
  };
  $('closeResult').onclick = () => dialog.close();
  async function download(pdf) {
    const button = pdf ? $('saveReading') : $('saveText');
    button.disabled = true;
    try {
      let data = body;
      if (pdf) {
        const doc = await PDFLib.PDFDocument.create();
        await addText(doc, body, 1000);
        data = await doc.save();
      }
      const link = document.createElement('a');
      link.download =
        title.toLowerCase().replace(/\s+/g, '-') + (pdf ? '.pdf' : '.txt');
      link.href = URL.createObjectURL(
        new Blob([data], {
          type: pdf ? 'application/pdf' : 'text/plain;charset=utf-8',
        }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (e) {
      $('sourceNote').textContent = e.message + ' Try saving as text.';
    } finally {
      button.disabled = false;
    }
  }
  $('saveReading').onclick = () => download(true);
  $('saveText').onclick = () => download(false);
  dialog.onclose = () => {
    $('follow').value = '';
    $('saveReading').onclick =
      $('saveText').onclick =
      $('followForm').onsubmit =
        null;
  };
  dialog.showModal();
  $('answer').scrollTop = $('answer').scrollHeight;
}

let lastKey,
  previous = '';
export async function readAI(texts, numbers, notify, signal) {
  const action = $('ai').value;
  const ask = action === 'Ask a question',
    translation = action === 'Translate';
  const other = translation && $('targetLanguage').value === 'other';
  const input = translation
    ? other
      ? $('otherLanguage').value.trim()
      : $('targetLanguage').value
    : ask
      ? $('prompt').value.trim()
      : '';
  if ((ask || translation) && !input)
    throw Error(ask ? 'Enter a question.' : 'Enter a language code.');
  const pages = texts.map((text, i) => ({
    number: numbers[i],
    text: text.trim(),
  }));
  if (pages.some((p) => !p.text) && !$('readScans').checked)
    throw Error(
      'Some selected pages have no text. Enable scan recognition or adjust the page range.',
    );
  const key = ask
    ? Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode(JSON.stringify(pages)),
          ),
        ),
      ).join(',')
    : null;
  const continued = ask && lastKey === key && $('answer').textContent;
  const history = continued ? $('answer').textContent + '\n\n' : '';
  const result=await runAI({
 task: ask?'ask':translation?'translate':'summarize',
 pages,question:ask?input:'',target:translation?input:undefined,
 previous:continued?previous:'',length:$('summaryLength').value,
 provider:other?'native':$('readingEngine').value,signal,onProgress:notify
 });
 let body=result.text;
 const source=result.source;
  lastKey = key;
  previous = ask ? input : '';
  if (ask) body = history + 'Q. ' + input + '\n\n' + body;
  display(
    ask ? 'Document chat' : translation ? 'Translation' : 'Summary',
    body,
    source,
    ask,
  );
}
