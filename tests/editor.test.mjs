import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import handler from '../editor/api/notes.js';
import { render } from '../scripts/notes/preview.mjs';

const origin = 'https://limxiao.github.io';
const source = 'compositional-xai/lecture-01.md';
const token = randomBytes(24).toString('hex');
const id = 212172861;
const sha = '1'.repeat(40);
const commit = '2'.repeat(40);

async function call(body, session, site = origin) {
  const headers = { origin: site, 'content-type': 'application/json' };
  if (session) headers.authorization = 'Bearer ' + session;
  const res = {
    setHeader() {}, status(code) { this.code = code; return this; },
    json(data) { this.data = data; }, end() {},
  };
  await handler({ method: 'POST', headers, body }, res);
  assert(!JSON.stringify(res.data || {}).includes(token));
  return res;
}

test('only the owner can propose a change, always on a fresh branch with a draft PR', async t => {
  process.env.NOTES_CLIENT_ID = 'test';
  process.env.NOTES_CLIENT_SECRET = randomBytes(24).toString('hex');
  let owner = id, challenge;
  const changes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const payload = options.body && JSON.parse(options.body);
    if (url === 'https://github.com/login/oauth/access_token') {
      assert.equal(createHash('sha256').update(payload.code_verifier).digest('base64url'), challenge);
      assert.equal(payload.redirect_uri, origin + '/notes/auth/');
      return Response.json({ access_token: token });
    }
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    if (url.endsWith('/user')) return Response.json({ id: owner, login: 'limxiao' });
    if (url.endsWith('/limxiao.github.io')) return Response.json({ permissions: { push: true }, owner: { id } });
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: commit, type: 'commit' } });
    if (url.endsWith('/' + source + '?ref=' + commit)) {
      return Response.json({ type: 'file', size: 3, encoding: 'base64', content: 'YWJj', sha });
    }
    changes.push({ url, payload });
    return Response.json({ number: 17 }, { status: 201 });
  });
  assert.equal((await call({ action: 'start' }, null, 'https://example.org')).code, 403);
  const start = (await call({ action: 'start' })).data;
  const params = new URL(start.url).searchParams;
  challenge = params.get('code_challenge');
  assert.equal(params.get('code_challenge_method'), 'S256');
  const login = { action: 'exchange', code: 'test', state: start.state, transaction: start.transaction };
  assert.equal((await call({ ...login, state: 'invalid' })).code, 400);
  owner = 1;
  assert.equal((await call(login)).code, 403);
  owner = id;
  const { session } = (await call(login)).data;
  const read = { action: 'read', source };
  assert.equal((await call(read, start.transaction)).code, 401);
  assert.equal((await call(read, 'wrong')).code, 401);
  assert.deepEqual((await call(read, session)).data, { text: 'abc', sha });
  const proposed = { action: 'propose', source, text: '変更した原稿', sha };
  for (const file of ['../file.md', 'test/index.js', 'one/two/name.md', 'one/%2e.md']) {
    assert.equal((await call({ ...proposed, source: file }, session)).code, 400);
  }
  assert.equal((await call({ ...proposed, sha: 'old' }, session)).code, 409);
  assert.equal((await call({ ...proposed, text: '' }, session)).code, 422);
  assert.equal(changes.length, 0);
  const post = await call(proposed, session);
  assert.equal(post.data.url, 'https://github.com/limxiao/limxiao.github.io/pull/17');
  assert.equal(changes.length, 3);
  const [ref, put, pr] = changes;
  assert.match(ref.payload.ref, /^refs\/heads\/notes-edit\/[\da-f-]+$/);
  assert.equal(ref.payload.sha, commit);
  assert.equal('refs/heads/' + put.payload.branch, ref.payload.ref);
  assert.equal(put.payload.sha, sha);
  assert(put.url.endsWith('/contents/content/articles/' + source));
  assert.equal(Buffer.from(put.payload.content, 'base64').toString(), proposed.text);
  assert.equal(pr.payload.head, put.payload.branch);
  assert.equal(pr.payload.base, 'main');
  assert.equal(pr.payload.draft, true);
});

test('live preview renders note markup, escapes HTML and keeps partial formulas readable', () => {
  const sample = String.raw`## 試験 {#first}

::: theorem thm:test | 交差
$\ket{01}$ と $x^2$ とする。
:::

[[thm:test]] と [[sec:first]]。

$$
\begin{align} a&=b \end{align}
\label{eq:a}
$$

$\unfinished$ **続き** <script>alert(1)</script>

![代替](plot.svg) ![外部](https://example.org/track.png)
`;
  const { blocks, warning } = render({ source, text: sample, title: '題名' });
  const html = blocks.join('');
  assert.match(html, /class="katex"/);
  assert.match(html.replace(/<[^>]*>/g, ''), /定理 1 と 節 1/);
  assert.match(html, /equation-number">\(1\)/);
  assert.match(html, /math-incomplete/);
  assert.match(warning, /KaTeX/);
  assert.match(html, /<strong><span data-src="\d+">続き<\/span><\/strong>/);
  assert.match(html, /src="\.\.\/media\/plot.svg"/);
  assert.doesNotMatch(html, /<script|src="https:/);
});

test('preview keeps columns and heading lines in sync with front matter', () => {
  const text = `---
title: 題名
---
## 節

::::: columns
:::: main-column
本文
::::
:::: side-column
補足
::::
:::::`;
  const { warning, blocks, lines, heading, ratio } = render({ source: 'demo/index.md', text, title: '講義' });
  assert.equal(warning, '');
  assert.deepEqual(lines, [3, 5]);
  assert(heading.includes('data-src="' + text.indexOf('題名') + '">題名'));
  assert.equal(ratio, null);
  assert.match(blocks[1], /note-side-column/);
});

test('preview keeps decorations in the main track and respects the article-wide column ratio', () => {
  const text = `### 発展 {#classifier}

:::: decoration tint
**発展例・量子情報**
::::

:::::: columns 67:33
::::: main-column
:::: decoration spine
::: proof
$x=1$ とする。
:::
::::
:::::
::::: side-column
講義用のモデル
:::::
::::::`;
  const preview = text => render({ source, text, title: '講義' });
  const { warning, blocks, ratio } = preview(text);
  assert.equal(warning, '');
  assert.deepEqual(ratio, [67, 33]);
  assert.match(blocks[1], /^<div class="note-decoration note-decoration-tint">/);
  assert.doesNotMatch(blocks[1], /note-columns|note-side-column/);
  assert.match(blocks[2], /^<div class="note-columns"><div class="note-main-column">/);
  assert.match(blocks[2], /<p data-row="4"><span class="note-proof-label"><em lang="en">Proof\.<\/em>/);
  assert.match(blocks[2], /class="katex-mathml"/);
  assert.match(blocks[2], /<aside class="note-side-column"/);
  assert.deepEqual(preview(text.replace('67:33', '62:38')).ratio, [62, 38]);
  assert.equal(preview(text.replace(' 67:33', '')).ratio, null);
  for (const invalid of [text.replace('67:33', '67:38'), text + '\n\n' + text.replace('67:33', '62:38'),
    text.replace('main-column', 'side-column')]) {
    assert.match(preview(invalid).warning, /columns/);
    assert.equal(preview(invalid).blocks, undefined);
  }
});

test('figure captions and scrollable tables use the published Notes markup', () => {
  const text = `::: figure fig:test
![図解](test.svg)

関係図。
:::

|記号|意味|
|---|---|
|a|入力|`;
  const { blocks } = render({ source, text, title: '例' });
  assert.match(blocks[0], /<img .*<\/p>\s*<figcaption><span class="figure-number">図 1<\/span>\s*<p data-row="3"><span data-src="\d+">関係図。/);
  assert.match(blocks[1], /^<div class="note-scroll note-table"><table>/);
});

test('preview maps source rows within both columns without redrawing unchanged rows after insertions', () => {
  const text = [
    '::::: columns', ':::: main-column', '本文', '', '$$', 'a=b', '$$', '::::',
    ':::: side-column', '::: decoration tint', '補足', '', '次の段落', ':::', '::::', ':::::',
  ].join('\n');
  const before = render({ source, text, title: '位置' });
  assert.match(before.blocks[0], /<p data-row="2"><span data-src="\d+">本文/);
  assert.match(before.blocks[0], /class="equation-row" data-row="4"/);
  assert.match(before.blocks[0], /<p data-row="10"><span data-src="\d+">補足/);
  assert.match(before.blocks[0], /<p data-row="12"><span data-src="\d+">次の段落/);
  const after = render({ source, text: '追加\n\n' + text, title: '位置' });
  assert.deepEqual(after.lines, [0, 2]);
  assert.equal(before.blocks[0], after.blocks[1]);
});

test('preview maps repeated text past formatting and links to its exact UTF-16 source position', () => {
  const text = '😀**同じ**[同じ](https://example.org/同じ)同じ &amp; \\* ' +
    '\x60同じ\x60\n次の行';
  const [html] = render({ source, text, title: '位置' }).blocks;
  const positions = Array.from(html.matchAll(/data-src="(\d+)">同じ/g), m => Number(m[1]));
  assert.deepEqual(positions, [text.indexOf('同じ'), text.indexOf('[同じ') + 1,
    text.indexOf(')同じ') + 1, text.lastIndexOf('同じ')]);
  assert(html.includes('data-src="' + text.indexOf('&amp;') + '" data-atom="5">&amp;'));
  assert(html.includes('data-src="' + text.indexOf('\\*') + '" data-atom="2">*'));
  assert(html.includes('data-src="' + text.indexOf('次の行') + '">次の行'));
});

test('preview positions distinguish cached formulas, environment titles and repeated table cells', () => {
  const first = '::: theorem thm:x | 表題\n$x+x$ と $x+x$\n\n$$\nx+x\n$$\n:::';
  const table = '|左|右|\n|---|---|\n|a\\|b **同じ**|同じ|';
  const [html, cells] = render({ source, text: first + '\n\n' + table, title: '位置' }).blocks;
  assert(html.includes('data-src="' + first.indexOf('表題') + '">表題'));
  assert.deepEqual(Array.from(html.matchAll(/data-src="(\d+)" class="katex(?:-display)?"/g), m => Number(m[1])),
    Array.from(first.matchAll(/x\+x/g), m => m.index));
  assert.deepEqual(Array.from(cells.matchAll(/data-src="(\d+)">同じ/g), m => Number(m[1])),
    [table.indexOf('同じ'), table.lastIndexOf('同じ')]);
});

test('display math accepts blank lines in TeX arrays like the published renderer', () => {
  const text = '$$\n\n\\begin{array}{cc}\n\na & b \\\\\n\nc & d\n\n\\end{array}\n\n$$';
  const { blocks, warning } = render({ source, text, title: '配列' });
  assert.equal(warning, '');
  assert.equal(blocks.length, 1);
  assert.match(blocks[0], /note-scroll note-equation/);
  assert.match(blocks[0], /class="katex-display"/);
});
