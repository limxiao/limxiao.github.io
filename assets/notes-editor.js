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

  function followCursor() {
    if (viewport.hidden) return;
    const cursor = area.value.slice(0, area.selectionStart).split('\n').length - 1;
    const index = blockLines.findLastIndex(start => start <= cursor);
    const block = index < 0 ? heading : preview.children[index];
    if (!block) return;
    const { top, bottom } = block.getBoundingClientRect();
    const bounds = viewport.getBoundingClientRect();
    const length = (blockLines[index + 1] ?? area.value.split('\n').length) - blockLines[index];
    const y = index < 0 ? top : top + (bottom - top) * (cursor - blockLines[index]) / Math.max(1, length);
    if (y < bounds.top || y > bounds.bottom - 28) viewport.scrollTop += y - bounds.top - viewport.clientHeight / 3;
  }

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
        followCursor();
      }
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
    if (!area.hidden) area.focus({ preventScroll: true });
    followCursor();
  }
  for (const button of dialog.querySelectorAll('[data-mode]')) {
    button.addEventListener('click', () => mode(button.dataset.mode));
  }
  viewport.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
  });
  area.addEventListener('input', () => { update(); refresh(); });
  area.addEventListener('click', followCursor);
  area.addEventListener('keyup', event => {
    if (event.key.startsWith('Arrow') || event.key.startsWith('Page')) followCursor();
  });

  function jumpToLine() {
    area.setSelectionRange(0, 0);
    area.scrollTop = 0;
    if (!line) return;
    const prefix = area.value.split('\n').slice(0, line).join('\n');
    area.setSelectionRange(prefix.length + 1, prefix.length + 1);
    const measure = area.cloneNode(false);
    measure.style.cssText = `position:absolute;visibility:hidden;height:0;width:${area.offsetWidth}px`;
    measure.value = prefix;
    dialog.append(measure);
    area.scrollTop = measure.scrollHeight - area.clientHeight / 4;
    measure.remove();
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
