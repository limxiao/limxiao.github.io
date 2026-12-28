// Vercel Function. Secrets and GitHub access tokens never enter the static site.
const crypto = require('node:crypto');

const SITE = 'https://limxiao.github.io';
const CALLBACK = SITE + '/notes/auth/';
const REPO = 'limxiao/limxiao.github.io';
const OWNER = 212172861;
const API = 'https://api.github.com';
const BASE = '/repos/' + REPO;
const SOURCE = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const LIMIT = 900_000;
const random = () => crypto.randomBytes(32).toString('base64url');

class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(ok, status, message) {
  if (!ok) throw new Problem(status, message);
}

// Separate keys for the OAuth transaction and the short-lived, editor-only session.
function key(kind) {
  return crypto.hkdfSync('sha256', process.env.NOTES_CLIENT_SECRET, REPO, 'notes/v1/' + kind, 32);
}

function seal(kind, data, lifetime) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(kind), iv);
  const payload = JSON.stringify({ ...data, expires: Date.now() + lifetime * 1000 });
  return Buffer.concat([iv, cipher.update(payload, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64url');
}

function open(kind, token) {
  try {
    const bytes = Buffer.from(token, 'base64url');
    const cipher = crypto.createDecipheriv('aes-256-gcm', key(kind), bytes.subarray(0, 12));
    cipher.setAuthTag(bytes.subarray(-16));
    const data = JSON.parse(Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]));
    if (data.expires > Date.now()) return data;
  } catch {
    // Never return token contents, upstream errors or cryptographic details.
  }
  throw new Problem(401, 'ログインの有効期限が切れました。もう一度ログインしてください。');
}

function start() {
  const verifier = random();
  const state = random();
  const params = new URLSearchParams({
    client_id: process.env.NOTES_CLIENT_ID, redirect_uri: CALLBACK, state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  return { url: 'https://github.com/login/oauth/authorize?' + params, state,
    transaction: seal('login', { state, verifier }, 600) };
}

async function github(token, path, method = 'GET', body) {
  const response = await fetch(API + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json', 'User-Agent': 'limxiao-notes-editor' },
    body: body && JSON.stringify(body),
  });
  check(response.status !== 401, 401, 'GitHub への再ログインが必要です。');
  check(response.status !== 403, 403, 'GitHub App のインストール先と書き込み権限を確認してください。');
  check(response.status !== 404, 404, '対象の原稿、またはリポジトリが見つかりません。');
  check(response.ok, 502, 'GitHub で処理が完了しませんでした。変更案の一覧を確認してください。');
  return response.json();
}

async function exchange({ transaction, state, code }) {
  const login = open('login', transaction);
  check(login.state === state && typeof code === 'string' && code, 400, 'ログインをやり直してください。');
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.NOTES_CLIENT_ID,
      client_secret: process.env.NOTES_CLIENT_SECRET, redirect_uri: CALLBACK,
      code, code_verifier: login.verifier }),
  });
  const { access_token: token } = await response.json();
  check(response.ok && token, 401, 'GitHub の認証を完了できませんでした。');
  const user = await github(token, '/user');
  check(user.id === OWNER, 403, '編集はこのサイトの所有者に限られます。');
  const repo = await github(token, BASE);
  check(repo.permissions?.push && repo.owner?.id === OWNER, 403, 'このリポジトリの編集権限がありません。');
  return { session: seal('session', { token }, 3600), login: user.login };
}

async function article(request, authorization) {
  const { token } = open('session', authorization?.match(/^Bearer ([\w-]+)$/)?.[1]);
  const { action, source, text, sha } = request;
  check(typeof source === 'string' && SOURCE.test(source) && source.length <= 200,
    400, 'このファイルは編集できません。');
  const path = BASE + '/contents/content/articles/' + source;
  const { object } = await github(token, BASE + '/git/ref/heads/main');
  check(object?.type === 'commit' && /^[\da-f]{40}$/.test(object.sha), 502, '原稿の版を確認できません。');
  const file = await github(token, path + '?ref=' + object.sha);
  check(file.type === 'file' && file.encoding === 'base64' && file.size <= LIMIT, 422, 'この原稿は読み込めません。');
  const original = Buffer.from(file.content, 'base64').toString('utf8');
  if (action === 'read') return { text: original, sha: file.sha };
  check(action === 'propose', 400, 'この操作には対応していません。');
  check(sha === file.sha, 409, '編集を始めた後で原稿が更新されました。変更をコピーして再読み込みしてください。');
  check(typeof text === 'string' && text.trim() && !text.includes('\0') && text !== original
    && Buffer.byteLength(text) <= LIMIT, 422, '空の原稿、変更のない原稿、900 KB を超える原稿は送信できません。');
  check(source.endsWith('/index.md') === text.trimStart().startsWith('---'),
    422, '表紙・単独記事には冒頭の設定が必要です。各章には本文だけを入力します。');

  const branch = 'notes-edit/' + crypto.randomUUID();
  const title = 'ノートの変更案 · ' + source;
  await github(token, BASE + '/git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: object.sha });
  await github(token, path, 'PUT', {
    branch, sha: file.sha, message: title, content: Buffer.from(text).toString('base64'),
  });
  const pr = await github(token, BASE + '/pulls', 'POST', {
    title, base: 'main', head: branch, draft: true,
    body: '記事の編集画面から作成しました。\n\n自動生成が完了したら、原稿と生成ファイルの差分を確認してください。更新日と AI-only タグも確認し、問題がなければ Ready for review にしてマージしてください。',
  });
  return { url: 'https://github.com/' + REPO + '/pull/' + pr.number };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Origin');
  if (req.headers.origin !== SITE) return res.status(403).end();
  res.setHeader('Access-Control-Allow-Origin', SITE);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    check(req.method === 'POST', 405, 'この操作には対応していません。');
    check(req.headers['content-type']?.split(';')[0] === 'application/json' && req.body,
      400, 'リクエストを確認してください。');
    check(process.env.NOTES_CLIENT_ID && process.env.NOTES_CLIENT_SECRET, 503, '編集機能は準備中です。');
    const data = req.body.action === 'start' ? start()
      : req.body.action === 'exchange' ? await exchange(req.body)
        : await article(req.body, req.headers.authorization);
    return res.status(200).json(data);
  } catch (err) {
    if (err instanceof Problem) return res.status(err.status).json({ error: err.message });
    return res.status(502).json({ error: 'GitHub との通信に失敗しました。変更案の一覧を確認してください。' });
  }
};
