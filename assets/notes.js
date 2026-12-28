(() => {
  'use strict';

  const english = document.documentElement.lang === 'en';
  const msg = (ja, en) => english ? en : ja;

  function filterIndex(form) {
    const records = [...document.querySelectorAll('.note-list-item')].map(item => ({
      item,
      field: JSON.parse(item.dataset.field),
      tag: JSON.parse(item.dataset.tag),
      year: JSON.parse(item.dataset.year),
      search: item.textContent.normalize('NFKC').toLowerCase(),
    }));
    const status = form.querySelector('.filter-result');
    // Only pages with several records need search controls.
    if (records.length < 2) return;
    const tag = new URLSearchParams(location.search).get('tag');
    if (tag && records.some(record => record.tag.includes(tag))) {
      form.elements.namedItem('tag').value = tag;
    }

    function apply() {
      const fields = new FormData(form);
      const url = new URL(location.href);
      const selected = fields.get('tag') || '';
      if (url.protocol !== 'file:' && (url.searchParams.get('tag') || '') !== selected) {
        if (selected) url.searchParams.set('tag', selected);
        else url.searchParams.delete('tag');
        history.replaceState(history.state, '', url);
      }
      const query = fields.get('q').normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
      let count = 0;
      for (const record of records) {
        const matches = ['field', 'tag', 'year'].every(key => {
          const value = fields.get(key);
          return !value || record[key].includes(value);
        }) && query.every(term => record.search.includes(term));
        record.item.hidden = !matches;
        if (matches) count += 1;
      }
      status.textContent = count ? `${count} 件 / ${records.length} 件` : '条件に一致する記事がありません。';
    }

    form.addEventListener('input', apply);
    form.addEventListener('reset', () => requestAnimationFrame(apply));
    form.addEventListener('submit', event => {
      event.preventDefault();
      apply();
    });
    form.hidden = false;
    apply();
  }

  function setupViews(container) {
    const panels = [...container.querySelectorAll(':scope > [data-view]')];
    if (panels.length < 2) return;
    const group = document.createElement('div');
    group.className = 'note-view-buttons';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', msg('表示の切り替え', 'Switch representation'));

    const buttons = panels.map((panel, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = panel.dataset.view;
      button.addEventListener('click', () => select(index));
      group.append(button);
      return button;
    });
    container.addEventListener('show-note-view', event => {
      const index = panels.indexOf(event.detail);
      if (index >= 0) select(index);
    });

    function select(index) {
      panels.forEach((panel, i) => {
        panel.hidden = i !== index;
        buttons[i].setAttribute('aria-pressed', String(i === index));
      });
    }
    container.prepend(group);
    select(0);
  }

  function addCopy(container, label, text) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text());
        status.textContent = msg('コピーしました', 'Copied');
      } catch {
        status.textContent = msg('コピーできませんでした。手動で選択できます。', 'Copy failed. You can select the text manually.');
      }
    });
    container.prepend(button, status);
  }

  function trackContents(toc) {
    if (matchMedia('(max-width: 600px)').matches) toc.open = false;
    const entries = [...toc.querySelectorAll('a[href^="#"]')].map(link => ({
      link, target: document.getElementById(link.hash.slice(1)),
    })).filter(entry => entry.target);
    let frame = 0;
    let current;
    function update() {
      frame = 0;
      const threshold = Math.min(160, innerHeight / 3);
      const entry = entries.findLast(item => item.target.getBoundingClientRect().top <= threshold);
      if (current === entry) return;
      current?.link.removeAttribute('aria-current');
      entry?.link.setAttribute('aria-current', 'location');
      current = entry;
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    addEventListener('hashchange', schedule);
    schedule();
  }

  function revealTarget() {
    const hash = location.hash.slice(1);
    if (!hash) return;
    let id;
    try {
      id = decodeURIComponent(hash);
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    // Preserve shared section links when a single article becomes a series.
    if (target.matches('.chapter-index a[href]')) {
      location.replace(target.href);
      return;
    }
    let changed = false;
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent.matches('details:not([open])')) {
        parent.open = true;
        changed = true;
      }
      if (parent.matches('[data-view][hidden]')) {
        parent.parentElement.dispatchEvent(new CustomEvent('show-note-view', { detail: parent }));
        changed = true;
      }
    }
    if (changed) target.scrollIntoView({ block: 'start' });
  }

  let closedForPrint = [];
  addEventListener('beforeprint', () => {
    if (closedForPrint.length) return;
    closedForPrint = [...document.querySelectorAll('.note-disclosure:not([open]), .note-toc:not([open])')];
    closedForPrint.forEach(item => { item.open = true; });
  });
  addEventListener('afterprint', () => {
    closedForPrint.forEach(item => { item.open = false; });
    closedForPrint = [];
  });

  document.querySelectorAll('[data-filters]').forEach(filterIndex);
  document.querySelectorAll('[data-views]').forEach(setupViews);
  document.querySelectorAll('.note-toc').forEach(trackContents);
  addEventListener('hashchange', revealTarget);
  revealTarget();
  if (navigator.clipboard) {
    document.querySelectorAll('[data-share]').forEach(container => addCopy(
      container, msg('記事リンクをコピー', 'Copy article link'),
      () => container.dataset.share || location.href.split('#')[0],
    ));
    document.querySelectorAll('[data-code]').forEach(container => addCopy(
      container, msg('コードをコピー', 'Copy code'),
      () => container.querySelector('code').textContent,
    ));
  }
})();
