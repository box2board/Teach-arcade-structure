// Keep the source untouched. Only flatten the copy after explicit confirmation.
export async function fillForm(doc) {
  const form = doc.getForm(),
    fields = form.getFields();
  if (!fields.length) return false;
  const dialog = document.createElement('dialog'),
    ui = document.createElement('form');
  ui.method = 'dialog';
  ui.innerHTML =
    '<h2>Fill PDF form</h2><p>Fill supported fields now to save a printable copy. Other fields and digital signatures may not carry over. Keep your original.</p>';
  const updates = [];
  for (const field of fields) {
    if (field.isReadOnly()) continue;
    const label = document.createElement('label');
    label.textContent = field.getName();
    let el = document.createElement('input');
    if (field instanceof PDFLib.PDFTextField) {
      if (field.isPassword()) continue;
      if (field.isMultiline()) el = document.createElement('textarea');
      el.value = field.getText() || '';
      const limit = field.getMaxLength();
      if (limit) el.maxLength = limit;
      updates.push(() => field.setText(el.value));
    } else if (field instanceof PDFLib.PDFCheckBox) {
      el.type = 'checkbox';
      el.checked = field.isChecked();
      updates.push(() => (el.checked ? field.check() : field.uncheck()));
    } else if (
      field instanceof PDFLib.PDFRadioGroup ||
      field instanceof PDFLib.PDFDropdown ||
      field instanceof PDFLib.PDFOptionList
    ) {
      el = document.createElement('select');
      el.append(new Option('Choose…', ''));
      const selected = [field.getSelected()].flat();
      for (const option of field.getOptions())
        el.append(new Option(option, option, false, selected.includes(option)));
      updates.push(() => (el.value ? field.select(el.value) : field.clear()));
    } else continue;
    label.append(el);
    ui.append(label);
  }
  if (!updates.length) return false;
  const apply = document.createElement('button'),
    skip = document.createElement('button');
  apply.className = 'primary';
  apply.textContent = 'Apply & flatten';
  apply.value = 'apply';
  skip.textContent = 'Skip form';
  skip.value = 'skip';
  ui.append(apply, skip);
  dialog.append(ui);
  document.body.append(dialog);
  dialog.showModal();
  await new Promise((resolve) => (dialog.onclose = resolve));
  dialog.remove();
  if (dialog.returnValue !== 'apply') return false;
  for (const update of updates) update();
  form.flatten();
  return true;
}
