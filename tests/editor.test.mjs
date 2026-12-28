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
  assert.match(html, /定理 1 と 節 1/);
  assert.match(html, /equation-number">\(1\)/);
  assert.match(html, /math-incomplete/);
  assert.match(warning, /KaTeX/);
  assert.match(html, /<strong>続き<\/strong>/);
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
  const { warning, blocks, lines } = render({ source: 'demo/index.md', text, title: '講義' });
  assert.equal(warning, '');
  assert.deepEqual(lines, [0, 3, 5]);
  assert.match(blocks[0], /題名/);
  assert.match(blocks[2], /note-side-column/);
});
