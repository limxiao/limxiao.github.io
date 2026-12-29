(() => {
  'use strict';

  const script = document.currentScript;
  const { source, lines, worker } = script.dataset;
  const api = 'https://limxiao-notes-editor.vercel.app/api/notes';
  if (location.origin !== 'https://limxiao.github.io' || window !== window.top) return;

  const title = document.querySelector('.note-title h1').textContent;
  const dialog = document.createElement('dialog');
  dialog.className = 'note-editor';
  dialog.setAttribute('aria-labelledby', 'editor-title');
  dialog.innerHTML = `
    <header>
      <div class="editor-heading">
        <strong id="editor-title"></strong>
        <small class="editor-path"></small>
      </div>
      <button type="button" class="editor-expand" aria-pressed="false" hidden>最大化</button>
    </header>
    <div class="editor-message">
      <p>所有者の GitHub アカウントでログインして、この記事を編集します。変更案は GitHub 上で公開され、マージすると記事に反映されます。</p>
      <button type="button" class="editor-login">GitHub でログイン</button>
      <a class="editor-result" target="_blank" rel="noopener noreferrer" hidden>GitHub で変更案を確認 ↗</a>
    </div>
    <div class="editor-toolbar" hidden>
      <div role="group" aria-label="表示切り替え">
        <button type="button" data-mode="write">原稿</button>
        <button type="button" data-mode="split">分割</button>
        <button type="button" data-mode="preview">プレビュー</button>
      </div>
      <span class="editor-warning" aria-live="polite"></span>
      <div class="editor-position">
        <span class="editor-location"></span>
        <button type="button" class="editor-locate" aria-label="編集位置へ" title="原稿とプレビューを編集位置へ戻す">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/><path d="M10 0v5m0 10v5M0 10h5m10 0h5"/>
          </svg>
          <span>編集位置へ</span>
        </button>
      </div>
    </div>
    <div class="editor-panes" hidden>
      <textarea aria-label="記事のMarkdown" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"></textarea>
      <div class="editor-preview" tabindex="0" role="region" aria-label="リアルタイムプレビュー">
        <header class="preview-title"></header>
        <article class="note-body"></article>
      </div>
    </div>
    <div class="editor-error" role="alert" hidden></div>
    <footer>
      <div class="editor-hint"><span class="editor-state" role="status"></span><span class="editor-ai" hidden>人が加筆したら表紙の AI-only タグも外してください。</span></div>
      <button type="button" class="editor-retry" hidden>再ログイン</button>
      <button type="button" class="editor-cancel">閉じる</button>
      <button type="button" class="editor-save" hidden>変更案を作成</button>
    </footer>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const area = find('textarea');
  const viewport = find('.editor-preview');
  const heading = find('.preview-title');
  const preview = find('.editor-preview .note-body');
  viewport.classList.toggle('series-index', Boolean(document.querySelector('main.series-index')));
  const warning = find('.editor-warning');
  const locate = find('.editor-locate');
  const positionLabel = find('.editor-location');
  const error = find('.editor-error');
  const state = find('.editor-state');
  const message = find('.editor-message');
  const expand = find('.editor-expand');
  const cancel = find('.editor-cancel');
  const save = find('.editor-save');
  const login = find('.editor-login');
  const retry = find('.editor-retry');
  const result = find('.editor-result');
  const intro = find('.editor-message p').textContent;
  const aiOnly = Boolean(document.querySelector('.note-title .note-authorship'));
  find('#editor-title').textContent = title;
  find('.editor-path').textContent = 'content/articles/' + source;

  // Only this article tab holds the temporary session, and only in memory.
  let session, sha, original, line, pendingLogin;
  let renderer, rendering, queued, blockLines = [];
  const dirty = () => sha && area.value !== original;

  function showPanes(show) {
    for (const item of [expand, save, find('.editor-toolbar'), find('.editor-panes')]) item.hidden = !show;
    find('.editor-ai').hidden = !show || !aiOnly;
    message.hidden = show;
  }

  function update(status = '') {
    const busy = Boolean(status);
    area.readOnly = busy;
    save.disabled = busy || !dirty() || !session;
    login.disabled = retry.disabled = busy;
    cancel.disabled = busy && !pendingLogin;
    state.textContent = status || (dirty() ? '未送信 · 変更案は GitHub 上で公開されます。' : '');
    error.hidden = true;
  }

  function failure(problem) {
    update();
    error.textContent = problem instanceof TypeError
      ? '編集サーバーに接続できません。通信状況を確認してください。' : problem.message;
    error.hidden = false;
    retry.hidden = !sha || Boolean(session);
  }

  async function request(action, extra = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (session) headers.Authorization = 'Bearer ' + session;
    const response = await fetch(api, { method: 'POST', credentials: 'omit', headers,
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(45000),
      body: JSON.stringify({ action, source, ...extra }) });
    if (response.status === 401) session = null;
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('編集機能は準備中です。');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '編集処理に失敗しました。');
    return data;
  }

  // Keep the two scrollers independent. Only caret moves and explicit jumps reveal text.
  let activeBlock, sourceMark, stale = false;
  function markSource(prefix) {
    if (area.hidden || !area.clientWidth) return;
    const start = prefix.lastIndexOf('\n') + 1;
    const end = area.value.indexOf('\n', start);
    const row = area.value.slice(start, end < 0 ? undefined : end);
    const width = area.clientWidth;
    const previous = sourceMark;
    const sameLine = previous?.start === start && previous.width === width;
    if (sameLine && previous.row === row) return;
    // A native textarea measures the same soft wraps, tabs and Japanese glyphs.
    const probe = area.cloneNode(false);
    probe.style.cssText = 'position:absolute;visibility:hidden;overflow:hidden;border:0;height:0;width:' + width + 'px';
    dialog.append(probe);
    const style = getComputedStyle(area);
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    let top = previous?.top;
    if (!sameLine) {
      probe.value = prefix.slice(0, start);
      top = probe.scrollHeight - parseFloat(style.paddingBottom) - parseFloat(style.lineHeight);
    }
    probe.value = row;
    sourceMark = { start, width, row, top, height: probe.scrollHeight - padding };
    probe.remove();
    area.style.setProperty('--mark-height', sourceMark.height + 'px');
  }

  function paintPosition() {
    let away = false;
    if (!area.hidden && sourceMark) {
      const y = sourceMark.top - area.scrollTop;
      area.style.setProperty('--mark-y', y + 'px');
      away = y + sourceMark.height < 0 || y > area.clientHeight;
    }
    if (!viewport.hidden && activeBlock) {
      const rect = activeBlock.getBoundingClientRect();
      const bounds = viewport.getBoundingClientRect();
      away ||= rect.bottom < bounds.top || rect.top > bounds.bottom;
    }
    locate.classList.toggle('is-away', away);
  }

  const markInset = pane => Math.min(112, pane.clientHeight / 4);

  function followCursor(reveal = false) {
    if (!dialog.open || area.parentElement.hidden) return;
    const caret = area.selectionDirection === 'backward' ? area.selectionStart : area.selectionEnd;
    const prefix = area.value.slice(0, caret);
    const cursor = prefix.split('\n').length - 1;
    markSource(prefix);
    const index = blockLines.findLastIndex(start => start <= cursor);
    const root = index < 0 ? heading : preview.children[index];
    const rows = root ? Array.from(root.querySelectorAll('[data-row]')) : [];
    let target = rows.findLast(el => Number(el.dataset.row) <= cursor - blockLines[index]) || rows[0] || root;
    if (target?.matches('.note-side-column')) target = target.querySelector('[data-row]') || target;
    if (stale) target = null;
    const closed = target?.closest('details:not([open])');
    if (closed) target = closed.querySelector('summary');
    if (activeBlock !== target) {
      activeBlock?.classList.remove('is-editing');
      activeBlock = target;
      activeBlock?.classList.add('is-editing');
    }
    let section = root;
    while (section && !section.matches('h2,h3,h4,h5,h6')) section = section.previousElementSibling;
    const number = section?.querySelector('.section-number')?.textContent;
    const column = target?.closest('.note-side-column') ? '補足欄' : target?.closest('.note-main-column') ? '主欄' : '';
    positionLabel.textContent = [!stale && number && '§' + number, column, (cursor + 1) + '行'].filter(Boolean).join(' · ');
    if (reveal && target && !viewport.hidden) {
      const rect = target.getBoundingClientRect();
      const bounds = viewport.getBoundingClientRect();
      if (reveal === 'center' || rect.bottom < bounds.top + 12 || rect.top > bounds.bottom - 24) {
        viewport.scrollTop += rect.top - bounds.top - markInset(viewport);
      }
    }
    paintPosition();
  }

  function centerSource(caret) {
    if (!area.hidden && sourceMark) {
      let y = sourceMark.top;
      // For long wrapped paragraphs reveal the actual insertion point.
      if (caret != null && sourceMark.height > area.clientHeight - markInset(area)) {
        const probe = area.cloneNode(false);
        probe.style.cssText = 'position:absolute;visibility:hidden;overflow:hidden;border:0;height:0;width:' + area.clientWidth + 'px';
        probe.value = area.value.slice(0, caret);
        dialog.append(probe);
        const style = getComputedStyle(area);
        y = probe.scrollHeight - parseFloat(style.paddingBottom) - parseFloat(style.lineHeight);
        probe.remove();
      }
      area.scrollTop = y - markInset(area);
      area.focus({ preventScroll: true });
    }
  }
  locate.addEventListener('click', () => {
    followCursor('center');
    centerSource();
  });
  area.addEventListener('scroll', paintPosition);
  viewport.addEventListener('scroll', paintPosition);
  new ResizeObserver(() => {
    sourceMark = null;
    followCursor();
  }).observe(area);

  function refresh() {
    if (rendering) { queued = true; return; }
    rendering = true;
    renderer.postMessage({ text: area.value, title, source });
  }

  function startPreview() {
    if (!document.querySelector('link[href*="katex.min.css"]')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = '/notes/katex/katex.min.css';
      document.head.append(css);
    }
    renderer = new Worker(worker);
    renderer.onerror = () => { warning.textContent = 'プレビューを起動できませんでした。'; };
    renderer.onmessage = ({ data }) => {
      stale = !data.blocks;
      if (data.blocks) {
        if (data.heading !== undefined) heading.innerHTML = data.heading;
        if (data.ratio !== undefined) {
          for (const [index, name] of ['main', 'side'].entries()) {
            const property = '--note-' + name + '-share';
            if (data.ratio) preview.style.setProperty(property, data.ratio[index] + 'fr');
            else preview.style.removeProperty(property);
          }
        }
        const range = document.createRange();
        range.setStart(preview, data.start);
        range.setEnd(preview, data.start + data.remove);
        range.deleteContents();
        const fragment = document.createDocumentFragment();
        for (const html of data.blocks) {
          const holder = document.createElement('div');
          // Worker uses escaped Markdown, local images and untrusted KaTeX.
          holder.innerHTML = html.trim();
          // Published grid and environment rules target direct children of .note-body.
          const block = holder.childNodes.length === 1 && holder.firstElementChild ? holder.firstElementChild : holder;
          block.classList.add('preview-block');
          fragment.append(block);
        }
        preview.insertBefore(fragment, preview.children[data.start] || null);
        blockLines = data.lines;
      }
      if (!queued) followCursor(true);
      warning.textContent = data.warning || '';
      warning.title = data.warning || '';
      rendering = false;
      if (queued) { queued = false; refresh(); }
    };
    rendering = queued = false;
    refresh();
  }

  function mode(name) {
    for (const button of dialog.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === name));
    }
    area.hidden = name === 'preview';
    viewport.hidden = name === 'write';
    viewport.title = name === 'split' ? '文字をクリックすると原稿の同じ位置に移動します' : '';
    if (!area.hidden) area.focus({ preventScroll: true });
    followCursor(true);
  }
  for (const button of dialog.querySelectorAll('[data-mode]')) {
    button.addEventListener('click', () => mode(button.dataset.mode));
  }

  function caretAt(x, y) {
    const point = document.caretPositionFromPoint?.(x, y);
    if (point) return { node: point.offsetNode, offset: point.offset };
    const range = document.caretRangeFromPoint?.(x, y);
    return range && { node: range.startContainer, offset: range.startOffset };
  }

  // DOM Range and textarea selection both use UTF-16 offsets. A browser may
  // report the adjacent text node when the click is at the edge of a link.
  function offsetIn(element, point) {
    const range = document.createRange();
    range.selectNodeContents(element);
    const side = range.comparePoint(point.node, point.offset);
    if (side < 0) return 0;
    if (side > 0) return element.textContent.length;
    range.setEnd(point.node, point.offset);
    return range.toString().length;
  }

  // KaTeX renders the visible glyphs separately from the TeX annotation.
  // Match whole control sequences, never the "x" in a command like \text.
  const mathSymbols = new Map([
    ['−', '-'], ['×', '\\times'], ['⋅', '\\cdot'], ['∞', '\\infty'],
    ['∑', '\\sum'], ['∫', '\\int'], ['∈', '\\in'], ['→', '\\to'],
  ]);
  'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'
    .split(' ').forEach((name, i) => mathSymbols.set('αβγδϵζηθικλμνξοπρστυϕχψω'[i], '\\' + name));

  function mathGlyphAt(html, event) {
    // In stacked fractions the hit target may be a transparent layout span.
    const nodes = document.createTreeWalker(html, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const contains = box => box.width && event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
    for (let node; (node = nodes.nextNode());) {
      range.selectNodeContents(node);
      if (!contains(range.getBoundingClientRect())) continue;
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getBoundingClientRect();
        if (!contains(box)) continue;
        range.selectNodeContents(html);
        range.setEnd(node, i);
        return { glyph: node.data[i], prefix: range.toString(), after: event.clientX >= box.left + box.width / 2 };
      }
    }
  }

  function mathOffset(run, event, start) {
    const html = run.querySelector('.katex-html');
    let tex = run.querySelector('annotation')?.textContent;
    if (!html || !tex) return 0;
    // Display environments such as align are rewritten for KaTeX.
    if (!area.value.startsWith(tex, start)) {
      const end = area.value.indexOf('$$', start);
      if (!run.matches('.katex-display') || end < start) return 0;
      tex = area.value.slice(start, end).replace(/\\label\{[^}]+\}\s*$/, '');
    }
    const hit = mathGlyphAt(html, event);
    if (!hit) return 0;
    const { glyph, prefix, after } = hit;
    const matches = Array.from(tex.matchAll(/\\(?:begin|end)\{[^}]+\}|\\[a-zA-Z]+|\\.|[^\s{}^_]/gu))
      .filter(([part]) => part === glyph || part === mathSymbols.get(glyph));
    if (matches.length !== html.textContent.split(glyph).length - 1) return 0;
    // Fractions and vertical stacks can have a different DOM order.
    if (matches.length > 1 && html.querySelector('.mfrac,.vlist-t')) return 0;
    const match = matches[prefix.split(glyph).length - 1];
    return match ? match.index + (after ? match[0].length : 0) : 0;
  }

  function clickedOffset(event, root, blockStart) {
    const point = caretAt(event.clientX, event.clientY);
    const run = event.target.closest('[data-src]') || point?.node.parentElement?.closest('[data-src]');
    if (!run || !root.contains(run)) return;
    const start = blockStart + Number(run.dataset.src);
    if (run.matches('.katex,.katex-display')) return start + mathOffset(run, event, start);
    if (!point) return start;
    let offset = offsetIn(run, point);
    if (run.dataset.atom) return start + (offset * 2 < run.textContent.length ? 0 : Number(run.dataset.atom));
    if (run.closest('td,th')) offset += run.textContent.slice(0, offset).split('|').length - 1;
    if (run.matches('.note-code,pre')) {
      // Indentation can be stripped independently on each line of code.
      const prefix = run.textContent.slice(0, offset);
      const row = prefix.split('\n').length - 1;
      const raw = area.value.slice(start).split('\n', row + 1);
      const column = raw[row]?.lastIndexOf(run.textContent.split('\n')[row]);
      if (column >= 0) return start + raw.join('\n').length - raw[row].length + column +
        prefix.length - prefix.lastIndexOf('\n') - 1;
    }
    return start + offset;
  }

  viewport.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
    if (area.hidden || rendering || stale || event.target.closest('summary,button,input,select') ||
        !window.getSelection()?.isCollapsed || event.button !== 0) return;
    if (heading.contains(event.target)) {
      const offset = clickedOffset(event, heading, 0);
      if (offset != null) jumpToOffset(offset);
      return;
    }
    const root = event.target.closest('.preview-block');
    if (!root || event.target === root && root.matches('.note-columns')) return;
    const index = Array.prototype.indexOf.call(preview.children, root);
    const row = Number(event.target.closest('[data-row]')?.dataset.row || 0);
    const offset = clickedOffset(event, root, lineStart(blockLines[index]));
    if (offset == null) jumpToLine(blockLines[index] + row);
    else jumpToOffset(offset);
  });
  viewport.addEventListener('toggle', () => followCursor(), true);
  area.addEventListener('input', () => { update(); refresh(); });
  area.addEventListener('click', () => followCursor(true));
  area.addEventListener('selectionchange', () => { if (!rendering) followCursor(); });
  area.addEventListener('keyup', event => {
    if (/^(Arrow|Page|Home|End)/.test(event.key)) followCursor(true);
  });

  function lineStart(n) {
    return n ? area.value.split('\n').slice(0, n).join('\n').length + 1 : 0;
  }

  function jumpToLine(n = line) {
    jumpToOffset(lineStart(n));
  }

  function jumpToOffset(offset) {
    area.setSelectionRange(offset, offset);
    followCursor();
    centerSource(offset);
  }

  async function read() {
    update('原稿を読み込み中…');
    try {
      const data = await request('read');
      sha = data.sha;
      area.value = data.text;
      original = area.value;
      showPanes(true);
      update();
      mode('split');
      jumpToLine();
      startPreview();
    } catch (problem) { failure(problem); }
  }

  async function signIn() {
    const popup = window.open('about:blank', '_blank');
    if (!popup) return failure(new Error('ログイン用のポップアップを許可してください。'));
    popup.opener = null;
    update('GitHub に接続中…');
    try {
      const { url, state, transaction } = await request('start');
      const channel = new BroadcastChannel('notes-' + state);
      const timer = setTimeout(() => {
        pendingLogin?.();
        failure(new Error('ログインをやり直してください。'));
      }, 600000);
      pendingLogin = () => { channel.close(); clearTimeout(timer); pendingLogin = null; };
      channel.onmessage = async ({ data }) => {
        if (data.state !== state) return;
        pendingLogin();
        if (!data.code) return failure(new Error('ログインをキャンセルしました。'));
        update('編集権限を確認中…');
        try {
          ({ session } = await request('exchange', { state, transaction, code: data.code }));
          retry.hidden = true;
          if (sha) update();
          else await read();
        } catch (problem) { failure(problem); }
      };
      update('別タブで GitHub ログインを完了してください。');
      popup.location.replace(url);
    } catch (problem) {
      pendingLogin?.();
      popup.close();
      failure(problem);
    }
  }

  login.addEventListener('click', signIn);
  retry.addEventListener('click', signIn);

  function openEditor(index) {
    line = JSON.parse(lines)[index];
    find('.editor-message p').textContent = intro;
    result.hidden = retry.hidden = true;
    login.hidden = false;
    showPanes(false);
    update();
    dialog.showModal();
    if (session) read();
  }

  save.addEventListener('click', async () => {
    if (!confirm('公開リポジトリに変更案を作成しますか？\n原稿と差分は誰でも閲覧できます。記事への反映はマージ後です。')) return;
    update('変更案を作成中…');
    try {
      const data = await request('propose', { text: area.value, sha });
      result.href = data.url;
      result.hidden = false;
      login.hidden = true;
      find('.editor-message p').textContent = '変更案を作成しました。自動生成の結果と差分を確認し、マージすると記事に反映されます。';
      sha = null;
      showPanes(false);
      update();
      result.focus();
    } catch (problem) { failure(problem); }
  });

  function maximize(on) {
    dialog.classList.toggle('is-expanded', on);
    expand.setAttribute('aria-pressed', String(on));
    expand.textContent = on ? '元の大きさに戻す' : '最大化';
  }
  expand.addEventListener('click', () => maximize(!dialog.classList.contains('is-expanded')));
  cancel.addEventListener('click', () => {
    if (dirty() && !confirm('送信していない変更を破棄しますか？')) return;
    pendingLogin?.();
    renderer?.terminate();
    renderer = sha = null;
    original = area.value = warning.textContent = '';
    preview.replaceChildren();
    preview.removeAttribute('style');
    heading.replaceChildren();
    sourceMark = activeBlock = null;
    stale = false;
    blockLines = [];
    dialog.close();
    maximize(false);
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (dialog.classList.contains('is-expanded')) maximize(false);
    else cancel.click();
  });
  dialog.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      if (dirty()) save.focus();
    }
  });
  window.addEventListener('beforeunload', event => {
    if (dirty()) { event.preventDefault(); event.returnValue = true; }
  });

  const pencil = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m4 15-1 6 6-1L21 8l-5-5Z M13 6l5 5"/></svg>';
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'github-edit';
  edit.innerHTML = pencil + '編集';
  edit.addEventListener('click', () => openEditor());
  document.querySelector('.note-share').append(edit);
  document.querySelectorAll('.note-body .section-link').forEach((link, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'edit-section';
    button.setAttribute('aria-label', 'この節を編集 · ' + link.parentElement.textContent.replace(/#$/, ''));
    button.title = 'この節を編集';
    button.innerHTML = pencil;
    button.addEventListener('click', () => openEditor(i));
    link.after(button);
  });
})();
