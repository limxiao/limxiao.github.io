// markdown-it gives blocks line numbers, but not the source positions of text
// inside them. Record UTF-16 offsets before it consumes Markdown delimiters.
export function captureOffsets(md) {
  const starts = new WeakMap();
  md.inline.ruler.before('text', 'source_position', (state, silent) => {
    if (!silent) {
      // An image's alt text has its own token array on the same parser state.
      const tokens = state.tokens;
      if (!starts.has(tokens)) starts.set(tokens, []);
      starts.get(tokens)[tokens.length + (state.pending ? 1 : 0)] = state.pos;
    }
    return false;
  });
  md.inline.ruler2.before('fragments_join', 'text_positions', ({ tokens }) => {
    const offsets = starts.get(tokens) || [];
    let run;
    for (const [i, token] of tokens.entries()) {
      // fragments_join merges consecutive text into the last token of a run.
      if (token.type !== 'text') run = undefined;
      else if (token.content) run ??= offsets[i] ?? (tokens[i - 1]?.markup === 'autolink' ? offsets[i - 1] + 1 : undefined);
      token.inlineStart = run ?? offsets[i];
    }
  });
  // Keep escapes and entities separate: one displayed glyph can span several
  // characters in the source (e.g. &amp;).
  md.core.ruler.disable('text_join');
}

// Store positions relative to the root block. Unchanged HTML can then be
// reused after an edit anywhere above it, even if all line numbers move.
export function sourceOffsets(text) {
  const lines = text.split('\n');
  const start = [0];
  for (const line of lines) start.push(start.at(-1) + line.length + 1);
  return block => {
    if (!block[0].map) return;
    const base = start[block[0].map[0]];
    let tableRow, cell;
    for (const token of block) {
      if (token.type === 'tr_open') {
        tableRow = token.map[0];
        cell = 0;
      }
      if (token.type.startsWith('container_') && token.nesting === 1) {
        const info = token.info.trim();
        const title = token.type === 'container_view_open' ? info.slice(4).trim() : info.slice(info.indexOf('|') + 1).trim();
        const line = token.map[0];
        const col = lines[line].lastIndexOf(title);
        if (title && col >= 0) token.start = start[line] + col - base;
      }
      if (token.type === 'equation' || token.type === 'fence' || token.type === 'code_block') {
        const line = token.map[0] + Number(token.type === 'fence');
        const from = start[line];
        const first = token.content.split('\n', 1)[0];
        const index = text.indexOf(first, from);
        if (index >= from && index < start[token.map[1]]) token.start = index - base;
      }
      if (token.type !== 'inline') continue;
      const first = token.map?.[0] ?? tableRow;
      if (first == null) continue;
      // The block parser strips list/quote prefixes, indentation and heading
      // markers. Align each physical source line separately, before formatting.
      let offset = 0;
      const rows = token.content.split('\n').map((content, i) => {
        const raw = lines[first + i] || '';
        // The table parser has already stripped one backslash per escaped pipe.
        const literal = token.map ? content : content.replaceAll('|', '\\|');
        const col = token.map ? raw.lastIndexOf(content) : raw.indexOf(literal, cell);
        if (!token.map && col >= 0) cell = col + literal.length;
        const row = { offset, source: start[first + i] + Math.max(0, col) - base };
        offset += content.length + 1;
        return row;
      });
      let index = 0;
      for (const child of token.children) {
        let pos = child.inlineStart;
        if (pos == null) continue;
        if (child.type === 'code_inline') {
          pos += child.markup.length;
          if (token.content[pos] === ' ' && !child.content.startsWith(' ')) pos++;
        }
        if (child.type === 'formula') pos++;
        while (rows[index + 1]?.offset <= pos) index++;
        child.start = rows[index].source + pos - rows[index].offset;
        if (!token.map && token.content.includes('|')) child.start += token.content.slice(0, pos).split('|').length - 1;
      }
    }
  };
}
