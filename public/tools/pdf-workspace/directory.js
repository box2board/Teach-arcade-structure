const $ = (id) => document.getElementById(id);
export function directory(hasPages, notify) {
  let catalog,
    category = 'All';
  const dialog = $('directory');
  function choose(tool) {
    dialog.close();
    const [key, value] = tool.action.split(':');
    const target = $(key);
    if (key === 'add' && tool.group === 'To PDF') {
      const type = tool.reference.split('/').pop().split('-to-pdf')[0];
      const extensions = {
        image: 'jpg,jpeg,png,webp,heic,heif,bmp,gif,tif,tiff,svg,jfif',
        word: 'doc,docx',
        excel: 'xls,xlsx',
        jpg: 'jpg,jpeg',
        tiff: 'tif,tiff',
        html: 'html,htm',
        ebook: 'epub,mobi,fb2',
        djvu: 'djvu,djv',
      };
      if (type !== 'convert')
        $('files').accept = (extensions[type] || type)
          .split(',')
          .map((ext) => '.' + ext)
          .join(',');
    }
    if (!hasPages() && (key === 'pen' || key === 'viewer'))
      $('files').dataset.after = key === 'pen' ? 'edit' : 'viewer';
    if (key === 'pen') {
      $('pen').value = value;
      if (hasPages()) $('edit').click();
      else $('add').click();
    } else if (key === 'viewer' || key === 'add' || key === 'blank') {
      $(key === 'viewer' && !hasPages() ? 'add' : key).click();
    } else {
      if (target.closest('details')) target.closest('details').open = true;
      if (value) target.value = value;
      if (target.type === 'checkbox') target.checked = true;
      target.dispatchEvent(new Event('change', { bubbles: true }));
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      target.focus({ preventScroll: true });
    }
    notify(tool.status + ' · ' + tool.name + ' · ' + tool.detail);
  }
  function render() {
    const query = $('search').value.trim().toLowerCase();
    const matches = catalog.filter(
      (t) =>
        (!$('availability').value || t.status === $('availability').value) &&
        (category === 'All' || t.group === category) &&
        [t.name, t.detail, t.group, t.status]
          .join(' ')
          .toLowerCase()
          .includes(query),
    );
    const choices = $('choices');
    $('matchCount').textContent =
      matches.length + ' of ' + catalog.length + ' tools';
    choices.replaceChildren();
    if (!matches.length)
      choices.textContent =
        'No matches. Try a format like JPG or a task like split.';
    for (const tool of matches) {
      const button = document.createElement('button');
      const title = document.createElement('strong'),
        info = document.createElement('span'),
        status = document.createElement('small');
      title.textContent = tool.name;
      info.textContent = tool.detail;
      status.textContent = tool.status;
      status.dataset.level = tool.status;
      button.append(title, info, status);
      button.onclick = () => choose(tool);
      choices.append(button);
    }
    for (const button of $('categories').children)
      button.setAttribute('aria-pressed', button.textContent === category);
    choices.scrollTop = 0;
  }
  $('catalog').onclick = async () => {
    if (!catalog) {
      try {
        catalog = await (
          await fetch(new URL('tools.json', import.meta.url))
        ).json();
      } catch {
        return notify(
          'Could not load the directory. All tools are still available from the workspace.',
        );
      }
      for (const level of new Set(catalog.map((t) => t.status))) {
        const count = catalog.filter((t) => t.status === level).length;
        $('availability').add(new Option(level + ' (' + count + ')', level));
      }
      for (const name of new Set(['All', ...catalog.map((t) => t.group)])) {
        const btn = document.createElement('button');
        btn.textContent = name;
        btn.onclick = () => {
          category = name;
          render();
        };
        $('categories').append(btn);
      }
    }
    category = 'All';
    $('availability').value = '';
    $('search').value = '';
    render();
    dialog.showModal();
    $('search').focus();
  };
  $('closeTools').onclick = () => dialog.close();
  $('availability').onchange = render;
  $('search').oninput = render;
}
