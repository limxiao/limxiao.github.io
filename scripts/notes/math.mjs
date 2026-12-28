import { readFileSync } from 'node:fs';
import { renderFormula } from './formula.mjs';

const formulas = JSON.parse(readFileSync(0, 'utf8'));
const output = formulas.map(({ tex, display }) => {
  try {
    return { html: renderFormula(tex, display) };
  } catch (error) {
    return { error: error.message };
  }
});
process.stdout.write(JSON.stringify(output));
