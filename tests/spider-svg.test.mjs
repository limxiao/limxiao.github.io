// node tests/spider-svg.test.mjs
// Exercise both production editors with a fixed measurement box. Real layout
// and downloads are checked separately in Chromium and WebKit.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL('../projects/spider-lab/' + name, import.meta.url), 'utf8')
const report = read('notebook/index.html').split('\nconst rows=')[1].split('\n')[0]
const rows = JSON.parse(report.slice(0, report.indexOf(',app=')))
const embedded = JSON.parse(report.slice(report.indexOf(',app=') + 5))

for (const [suiteName, html] of [['main', read('index.html')], ['notebook', embedded]]) {
  const source = html.slice(html.indexOf('const icons='), html.indexOf("$('#file').onchange="))
    .replace('\nrefreshTheme()\n', '\n')
  const env = `
    'use strict'
    const window={addEventListener(){}}, location={search:''}, matchMedia=()=>({matches:false})
    const stub={append(){},open:false,close(){},clientWidth:1200,clientHeight:820,classList:{add(){},remove(){},toggle(){}}}
    const document={querySelector(){return stub},createElementNS(){return {
      setAttribute(){},getBBox(){return {x:-242,y:-240,width:484,height:486}},
      insertAdjacentHTML(){},remove(){}
    }}},localStorage={setItem(){}}
  `
  new Function('assert', 'rows', 'suiteName', env + source + '\n(' + check.toString() + ')()')(assert, rows, suiteName)
}

function check() {
  render = animate = () => {}
  buildLesson('four')
  const data = JSON.stringify(g)
  assert.equal(scalarText(), '1/√2')
  const plain = diagramSVG()
  const labeled = diagramSVG(true)
  assert.doesNotMatch(plain, /0\.707|1\/√2/)
  assert.match(plain, />π</)
  assert.match(labeled, />1\/√2</)
  assert.equal(plain, labeled.replace(/<text [^>]*>1\/√2<\/text>/, ''))
  assert.equal(diagramSVG(), plain)
  assert.equal(JSON.stringify(g), data)

  const circuit = extractCircuit(g)
  prepareCircuitUI(circuit)
  // Compiling a diagram can absorb a normalization into its gates.
  assert.equal(scalarText(circuit.s), '1')
  assert.doesNotMatch(circuitSVG(circuit, true), /× 1/)
  assert.match(circuitSVG(circuit, true, true), /× 1</)
  circuit.s = [Math.SQRT1_2, 0]
  const bareCircuit = circuitSVG(circuit, true)
  assert.doesNotMatch(bareCircuit, /0\.707|1\/√2/)
  assert.equal(circuitSVG(circuit, true, true).replace('　× 1/√2', ''), bareCircuit)
  assert.equal(circuitSVG(circuit, true), bareCircuit)

  for (const [value, label] of [
    [0, '0'], [1, '1'], [0.5, '1/2'], [1/3, '1/3'], [Math.SQRT2, '√2'],
    [1/Math.SQRT2, '1/√2'], [Math.sqrt(3)/2, '√3/2'], [Math.sqrt(8), '2√2'],
    [Math.SQRT1_2**3, '1/(2√2)'], [Math.SQRT1_2**21, '1/(1024√2)']
  ]) {
    assert.equal(scalarText([value, 0]), label)
    assert.ok(Math.abs(readMagnitude(label) - value) < 1e-14)
  }
  assert.equal(readMagnitude('1 / sqrt(2)'), 1/Math.SQRT2)
  for (const bad of ['-1', '1/0', '1/√0', '3//2', '√', '1e999', '', '0/0']) {
    assert.throws(() => readMagnitude(bad))
  }
  assert.notEqual(exactMagnitude(0.707107), '1/√2')
  assert.match(scalarText([Math.PI, 0]), /^≈ /)
  assert.equal(scalarText([Math.SQRT1_2, 0.25]), '1/√2 · exp(i·π/4)')
  degrees = true
  assert.equal(scalarText([Math.SQRT1_2, 0.25]), '1/√2 · exp(i·45°)')
  degrees = false
  let count = 0
  for (const row of rows) for (const {diagram} of row.steps) {
    const value = diagram.s[0]
    const exact = exactMagnitude(value)
    assert.ok(exact, diagram.name)
    assert.ok(Math.abs(readMagnitude(exact) - value) <= 1e-14 * value, diagram.name)
    count++
  }
  console.log(suiteName, 'SVG export, scalar input and', count, 'notebook magnitudes OK')
}
