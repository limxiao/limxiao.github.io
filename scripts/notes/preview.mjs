// Runs in a dedicated worker. Only the changed blocks cross back to the editor.
import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';
import footnote from 'markdown-it-footnote';
import { load, JSON_SCHEMA } from 'js-yaml';
import { renderFormula } from './formula.mjs';
import { captureOffsets, sourceOffsets } from './preview-offsets.mjs';

const md = new MarkdownIt('commonmark', { html: false }).enable('table').use(footnote);
captureOffsets(md);
const escape = md.utils.escapeHtml;
const names = {
  definition: '定義', axiom: '公理', proposition: '命題', lemma: '補題', theorem: '定理',
  corollary: '系', proof: '証明', example: '具体例', remark: '注意', exercise: '演習',
  notation: '記法', conjecture: '予想', note: '補足', intuition: '直観',
};
const cache = new Map();

function position(t, atom) {
  if (!Number.isInteger(t.start)) return '';
  return ' data-src="' + t.start + '"' + (atom ? ' data-atom="' + atom + '"' : '');
}
function textRun(t, text, atom) {
  const attrs = position(t, atom);
  return attrs && text ? '<span' + attrs + '>' + text + '</span>' : text;
}
md.renderer.rules.text = (tokens, i) => textRun(tokens[i], escape(tokens[i].content));
md.renderer.rules.text_special = (tokens, i) => textRun(tokens[i], escape(tokens[i].content), tokens[i].markup.length);
md.renderer.rules.code_inline = (tokens, i) => '<code' + position(tokens[i]) + '>' + escape(tokens[i].content) + '</code>';

function math(raw, displayMode, env) {
  const tex = raw.trim().replace(/^\\begin\{align\*?\}/, '\\begin{aligned}').replace(/\\end\{align\*?\}$/, '\\end{aligned}');
  const key = String(displayMode) + tex;
  if (!cache.has(key)) {
    if (cache.size > 2500) cache.clear();
    try {
      cache.set(key, renderFormula(tex, displayMode));
    } catch (error) {
      env.errors.push(error.message);
      return '<code class="math-incomplete">' + escape(raw) + '</code>';
    }
  }
  return cache.get(key);
}

md.inline.ruler.before('escape', 'formula', (state, silent) => {
  const start = state.pos;
  if (state.src[start] !== '$' || /\s/.test(state.src[start + 1])) return false;
  let end = start;
  while ((end = state.src.indexOf('$', end + 1)) >= 0 && end < state.posMax) {
    if (state.src[end - 1] === '\\') continue;
    if (end <= start + 1 || /\s/.test(state.src[end - 1])) return false;
    if (!silent) state.push('formula', '', 0).content = state.src.slice(start + 1, end);
    state.pos = end + 1;
    return true;
  }
  return false;
});
function formula(t, displayMode, env) {
  // Attach the location after the cache lookup. Identical formulas can occur
  // at many different places in one paragraph.
  return math(t.content, displayMode, env).replace(/^<(span|code)/, '<$1' + position(t));
}
md.renderer.rules.formula = (tokens, i, _, env) => formula(tokens[i], false, env);

md.block.ruler.before('fence', 'equation', (state, start, end, silent) => {
  const line = i => state.src.slice(state.bMarks[i] + state.tShift[i], state.eMarks[i]).trim();
  if (!line(start).startsWith('$$')) return false;
  let last = start;
  while ((last === start && line(last).length < 4) || !line(last).endsWith('$$')) {
    // The published dollarmath parser permits blank lines inside display math.
    if (++last >= end) return false;
  }
  if (silent) return true;
  const token = state.push('equation', 'div', 0);
  token.map = [start, last + 1];
  token.content = state.getLines(start, last + 1, state.blkIndent, false).trim().slice(2, -2).trim();
  state.line = last + 1;
  return true;
});
// Rows are relative to the outer block so typing above it doesn't invalidate its HTML.
function row(token) {
  return token.row === undefined ? '' : ' data-row="' + token.row + '"';
}
md.renderer.rules.equation = (tokens, i, _, env) => {
  const t = tokens[i];
  return '<div class="equation-row"' + row(t) + '><div class="note-scroll note-equation">' + formula(t, true, env) +
    '</div>' + (t.number ? '<span class="equation-number">' + t.number + '</span>' : '') + '</div>';
};
md.inline.ruler.before('link', 'note_ref', (s, silent) => {
  if (s.src[s.pos] !== '[') return false;
  const m = /^(?:\[\[([\w:.-]+)\]\]|\[@([\w:.-]+)(?:, ([^\[\]\n]+))?\])/.exec(s.src.slice(s.pos, s.posMax));
  if (!m) return false;
  if (!silent) s.push('note_ref', '', 0).meta = m;
  s.pos += m[0].length;
  return true;
});
md.renderer.rules.note_ref = (tokens, i, _, env) => {
  const [raw, ref, cite, extra] = tokens[i].meta;
  if (ref) return textRun(tokens[i], escape(env.refs.get(ref) || raw), raw.length);
  if (!env.cites.has(cite)) env.cites.set(cite, env.cites.size + 1);
  return textRun(tokens[i], '[' + env.cites.get(cite) + ']' + (extra ? ' (' + escape(extra) + ')' : ''), raw.length);
};
md.renderer.rules.image = (tokens, i, _, env) => {
  const name = tokens[i].attrGet('src');
  if (!/^[a-z0-9][a-z0-9._-]*\.(?:svg|png|jpe?g|webp|avif)$/.test(name)) return escape(name);
  return '<img loading="lazy" src="' + env.media + name + '" alt="' + escape(tokens[i].content) + '">';
};

md.renderer.rules.table_open = () => '<div class="note-scroll note-table"><table>';
md.renderer.rules.table_close = () => '</table></div>';
const fence = md.renderer.rules.fence;
md.renderer.rules.fence = (tokens, i, ...args) =>
  '<div class="note-code"' + row(tokens[i]) + position(tokens[i]) + '>' + fence(tokens, i, ...args) + '</div>';
md.renderer.rules.code_block = (tokens, i) =>
  '<pre' + row(tokens[i]) + position(tokens[i]) + '><code>' + escape(tokens[i].content) + '</code></pre>';
md.renderer.rules.heading_open = (tokens, i, options, env, renderer) =>
  renderer.renderToken(tokens, i, options) + '<span class="section-number">' + tokens[i].number + '</span> ';
md.renderer.rules.paragraph_open = (tokens, i, options, env, renderer) => {
  const proof = tokens[i].proof;
  return renderer.renderToken(tokens, i, options) + (proof ? '<span class="note-proof-label">' + proof + '</span> ' : '');
};
md.renderer.rules.paragraph_close = (tokens, i, options, env, renderer) => {
  const caption = tokens[i].caption;
  return renderer.renderToken(tokens, i, options) + (caption ? '<figcaption><span class="figure-number">' + caption + '</span>' : '');
};

function directive(tokens, i) {
  const t = tokens[i];
  const kind = t.type.split('_')[1];
  const value = escape(t.info.trim().slice(kind.length).trim());
  const close = t.nesting === -1;
  if (kind === 'figure') {
    if (close) return '</figcaption></figure>';
    if (tokens[i + 3]?.type === 'paragraph_close') tokens[i + 3].caption = t.label;
    return '<figure class="note-figure">';
  }
  if (kind === 'side-column') return close ? '</aside>' : '<aside class="note-side-column" aria-label="補助欄"' + row(t) + '>';
  if (kind === 'disclosure') return close ? '</details>' : '<details class="note-disclosure" open><summary' + row(t) + '>' + value + '</summary>';
  if (close) return (kind === 'proof' ? '<span class="qed">□</span>' : '') + '</div>';
  if (kind === 'decoration') return '<div class="note-decoration note-decoration-' + value + '">';
  if (kind === 'view') return '<div class="note-view"><p class="view-heading"' + row(t) + '><strong>' + textRun(t, value) + '</strong></p>';
  if (!Object.hasOwn(names, kind)) return '<div class="note-' + kind + '">';
  const title = value.slice(value.indexOf('|') + 1).trim();
  const suffix = value.includes('|') && title ? ' <span class="environment-name"><span class="environment-paren">(</span>' +
    textRun(t, title) + '<span class="environment-paren">)</span></span>' : '';
  const formal = /^(definition|axiom|proposition|lemma|theorem|corollary|conjecture)$/.test(kind);
  const opening = '<div class="math-environment env-' + kind + (formal ? ' formal-statement' : '') + '">';
  const number = t.number ? ' <span class="environment-number">' + t.number + '</span>' : '';
  const heading = t.handoutProof ? '<em lang="en">Proof.</em>' + suffix :
    '<strong class="environment-label"><span class="environment-kind">' + names[kind] + '</span>' + number + '</strong>' + suffix;
  if (t.handoutProof && tokens[i + 1]?.type === 'paragraph_open') {
    tokens[i + 1].proof = heading;
    return opening;
  }
  return opening + '<p class="environment-heading"' + row(t) + '>' + heading + '</p>';
}

for (const kind of [...Object.keys(names), 'columns', 'main-column', 'side-column',
  'decoration', 'figure', 'disclosure', 'views', 'view']) md.use(container, kind, { render: directive });

function columns(tokens) {
  let active = false;
  let children = [];
  let ratio = null;
  for (const t of tokens) {
    if (t.type === 'container_decoration_open' && !/^decoration\s+(none|corner|spine|tint)$/.test(t.info.trim())) {
      throw Error('decoration は none、corner、spine、tint から選んでください。');
    }
    if (t.type === 'container_columns_open') {
      if (t.level) throw Error('columns は本文の最上位に置いてください。');
      active = true;
      children = [];
      const arg = t.info.trim().slice('columns'.length).trim();
      if (!arg) continue;
      const parts = arg.split(':').map(Number);
      if (!/^[1-9]\d?:[1-9]\d?$/.test(arg) || parts[0] + parts[1] !== 100) {
        throw Error('columns の比率は 62:38 のように合計を100にしてください。');
      }
      if (ratio && parts[0] !== ratio[0]) throw Error('columns の比率は記事全体で統一してください。');
      ratio = parts;
    } else if (t.type === 'container_columns_close') {
      if (children.join(' ') !== 'container_main-column_open container_main-column_close container_side-column_open container_side-column_close') {
        throw Error('columns の中に main-column、side-column を順に一つずつ置いてください。');
      }
      active = false;
    } else if (/^container_(main|side)-column_open$/.test(t.type) &&
        (!active || t.level !== 1 || /\s/.test(t.info.trim()))) {
      throw Error('main-column と side-column は columns の直下に置いてください。');
    } else if (active && t.level === 1) children.push(t.type);
    if (active && t.type === 'container_proof_open') t.handoutProof = true;
  }
  return ratio;
}

function labelTokens(tokens, env, perKind) {
  const counts = new Map();
  const step = k => counts.set(k, (counts.get(k) || 0) + 1).get(k);
  const levels = [];
  for (const [i, t] of tokens.entries()) {
    if (t.type === 'heading_open') {
      const content = tokens[i + 1].children;
      const id = /\s+\{#([\w-]+)\}$/.exec(content.at(-1)?.content || '');
      if (id) content.at(-1).content = content.at(-1).content.slice(0, -id[0].length);
      levels.length = Number(t.tag[1]) - 1;
      levels[levels.length - 1] = (levels.at(-1) || 0) + 1;
      const n = levels.join('.');
      const key = 'sec:' + (id?.[1] || 'section-' + levels.join('-'));
      env.refs.set(key, '節 ' + n);
      // Reader styles select the section prefix. Keep preview anchors distinct.
      t.attrSet('id', 'ref-' + key + ':preview');
      t.number = n;
    }
    if (t.type === 'equation') {
      t.content = t.content.replace(/\\label\{(eq:[\w-]+)\}\s*$/, (_, key) => {
        t.number = '(' + step('equation') + ')';
        env.refs.set(key, t.number);
        return '';
      });
    }
    if (!t.type.startsWith('container_') || t.nesting !== 1) continue;
    const [kind, key] = t.info.split('|')[0].trim().split(/\s+/);
    if (kind === 'figure') t.label = '図 ' + step('figure');
    if (Object.hasOwn(names, kind)) {
      t.label = names[kind];
      if (key !== '*' && kind !== 'proof') {
        t.number = step(perKind ? kind : 'statement');
        t.label += ' ' + t.number;
      }
    }
    if (t.label && key && key !== '*') env.refs.set(key, t.label);
  }
}

export function render({ text, source, title }) {
  const parent = source.endsWith('/index.md');
  const env = { media: parent ? 'media/' : '../media/', refs: new Map(), cites: new Map(), errors: [] };
  const front = parent && /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  let meta = {};
  if (front) {
    try { meta = load(front[1], { schema: JSON_SCHEMA }) || {}; }
    catch { env.errors.push('冒頭の設定を確認してください。'); }
  } else if (parent) env.errors.push('冒頭の設定を --- で囲んでください。');
  const offset = front ? front[0].split('\n').length - 1 : 0;
  const body = front ? text.slice(front[0].length) : text;
  const tokens = md.parse(body, env);
  const markOffsets = sourceOffsets(body);
  let ratio;
  try { ratio = columns(tokens); }
  catch (error) { return { warning: error.message + ' 直前の表示を残しています。' }; }
  labelTokens(tokens, env, meta.statement_numbering === 'per-kind');
  const lines = [];
  const blocks = [];
  // A chapter title can come from a different file. Only mark literal text
  // that appears in this document's own front matter.
  function field(key) {
    const value = meta[key];
    const line = new RegExp('^' + key + ':[^\\n]*', 'm').exec(front[0]);
    const col = line?.[0].indexOf(value, key.length + 1);
    return col >= 0 ? textRun({ start: line.index + col }, escape(value)) : escape(value);
  }
  const heading = '<h1>' + (typeof meta.title === 'string' ? field('title') : escape(title)) + '</h1>' +
    (typeof meta.summary === 'string' && !meta.chapters ? '<p>' + field('summary') + '</p>' : '');
  for (let i = 0; i < tokens.length;) {
    const first = tokens[i++];
    const start = i - 1;
    while (i < tokens.length && (tokens[i].level > 0 || tokens[i].nesting === -1)) i++;
    lines.push(first.map ? first.map[0] + offset : lines.at(-1) ?? offset);
    const block = tokens.slice(start, i);
    markOffsets(block);
    for (const t of block) {
      if (!first.map || !t.map || t.hidden) continue;
      t.row = t.map[0] - first.map[0];
      if (t !== first && ['paragraph_open', 'list_item_open', 'tr_open', 'code_block'].includes(t.type)) {
        t.attrSet('data-row', t.row);
      }
    }
    blocks.push(md.renderer.render(block, md.options, env));
  }
  if (meta.chapters && typeof meta.chapters === 'object') {
    const chapters = Object.values(meta.chapters).filter(v => typeof v === 'string');
    blocks.push('<ol>' + chapters.map(v => '<li>' + escape(v) + '</li>').join('') + '</ol>');
    lines.push(text.split('\n').length);
  }
  return { blocks, lines, heading, ratio, warning: env.errors[0] || '' };
}

let previous = [];
if (typeof self !== 'undefined') self.onmessage = ({ data }) => {
  try {
    const { blocks, lines, heading, ratio, warning } = render(data);
    if (!blocks) return self.postMessage({ warning });
    let start = 0;
    let tail = 0;
    const limit = Math.min(blocks.length, previous.length);
    while (start < limit && previous[start] === blocks[start]) start++;
    while (start + tail < limit && previous.at(-1 - tail) === blocks.at(-1 - tail)) tail++;
    self.postMessage({ start, remove: previous.length - start - tail,
      blocks: blocks.slice(start, blocks.length - tail), lines, heading, ratio, warning });
    previous = blocks;
  } catch {
    self.postMessage({ warning: '入力内容を確認してください。直前の表示を残しています。' });
  }
};
