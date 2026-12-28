import katex from 'katex';
import macros from './macros.json' with { type: 'json' };

// Shared by the published article builder and the editor's preview worker.
export function renderFormula(tex, displayMode) {
  return katex.renderToString(tex, {
    displayMode, output: 'htmlAndMathml', macros: { ...macros },
    throwOnError: true, strict: 'error', trust: false, maxExpand: 500,
  });
}
