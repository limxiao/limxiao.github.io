import { readFileSync } from 'node:fs';
import katex from 'katex';

const macros = JSON.parse(readFileSync(new URL('./macros.json', import.meta.url)));
const formulas = JSON.parse(readFileSync(0, 'utf8'));
const output = formulas.map(({ tex, display }) => {
  try {
    return { html: katex.renderToString(tex, {
      displayMode: display, output: 'htmlAndMathml', macros: { ...macros },
      throwOnError: true, strict: 'error', trust: false, maxExpand: 500,
    }) };
  } catch (error) {
    return { error: error.message };
  }
});
process.stdout.write(JSON.stringify(output));
