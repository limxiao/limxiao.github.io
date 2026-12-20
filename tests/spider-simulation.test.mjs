// node tests/spider-simulation.test.mjs
// Test the exact standalone app and the editor embedded in the notebook.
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
    const stub={open:false,classList:{add(){},remove(){},toggle(){}}}
    const document={querySelector(){return stub}},localStorage={setItem(){}}
  `
  new Function('assert', 'rows', 'suiteName', env + source + '\n(' + check.toString() + ')()')(assert, rows, suiteName)
}

function check() {
  render = animate = () => {}
  extractCircuit = () => { throw Error('Simulation must not extract a circuit') }
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, x + ' != ' + y)
  function equal(actual, expected) {
    assert.equal(actual.length, expected.length)
    actual.forEach((x, i) => near(x, expected[i]))
  }
  const run = (keys = [], basis = 'Z') => {
    const s = Object.fromEntries(simPlan(g).inputs.map((i, k) => [i, simKets[keys[k] || '0']]))
    return simulateDiagram(g, { states: s, basis })
  }
  const line = (q, x = 0) => wire(add('p', x, 110), add('p', x, -110), undefined, undefined, q)
  for (const q of [false, true]) {
    g = empty('identity')
    line(q)
    for (const [axis, plus, minus] of [['X', '+', '−'], ['Y', '+i', '−i'], ['Z', '0', '1']]) {
      equal(run([plus], axis).probabilities, [1, 0])
      equal(run([minus], axis).probabilities, [0, 1])
    }
    equal(run(['+i']).state.flat(), q ? [0.5, 0, 0, 0.5, 0, -0.5, 0.5, 0] : [root, 0, 0, root])
    const v = simPolar(.5, .5)
    equal(v.flat(), [root, 0, 0, root])
    g = empty('CNOT')
    makeBox('CNOT', 0, 0, {q})
    equal(run(['1','0']).probabilities, [0, 0, 0, 1])
    equal(run(['+','0']).probabilities, [.5, 0, 0, .5])
    equal(run(['+','0'], 'X').probabilities, [.5, 0, 0, .5])
    equal(run(['+','0'], 'Y').probabilities, [0, .5, .5, 0])
    const joint = simParse('1 0 0 i', 4)
    equal(simulateDiagram(g, {joint}).probabilities, [.5, 0, .5, 0])
    equal(simulateDiagram(g, {joint, basis:'Y'}).probabilities, [.5, .5, 0, 0])
    assert.throws(() => simulateDiagram(g, {joint:simKets['0']}))
  }
  assert.throws(() => simParse('0 0', 2))
  assert.throws(() => simParse('1/0 i', 2))
  assert.throws(() => simParse('1 i 0', 2))
  equal(simParse('1/√2 −i/√2', 2).flat(), [root, 0, 0, -root])

  // A graph of actual H nodes and a Z spider, with no box conversion.
  g = empty('H Z(θ) H')
  const nodes = ['p','h','g','h','p'].map((t, i) => add(t, 0, 200 - 100*i))
  for(let i=1; i<nodes.length; i++) join(nodes[i-1], nodes[i])
  const z = node(nodes[2])
  for (const theta of [0, 1/4, 0.5, .84, 1, 1.25, 1.93]) {
    z.a = theta
    const p = Math.sin(Math.PI*theta/2)**2
    equal(run().probabilities, [1-p, p])
    equal(run(['1']).probabilities, [p, 1-p])
    equal(run().raw[1], [p, -Math.sin(Math.PI*theta)/2])
  }
  z.a = 0
  z.sym = [0,0,0,1,0]
  equal(simulateDiagram(simPhaseDiagram(g, {v3:1})).probabilities, [0,1])
  assert.ok(z.sym)
  assert.throws(() => run(), /文字/)
  g = empty('cup')
  join(add('p', -110, 0), add('p', 110, 0), 'cup', 120)
  near(run().weight, 2)
  equal(run().probabilities, [.5,0,0,.5])
  const [a,b] = run().outputs
  equal(simulateDiagram(g, {inputs:[a], states:{[a]:simKets['1']}}).probabilities, [0,1])
  equal(simulateDiagram(g, {inputs:[a,b], joint:simParse('1 0 0 1',4)}).raw[0], [Math.SQRT2,0])
  g.e[0].k = 'cap'
  equal(run(['1','0']).raw[0], [0,0])
  g = empty('scale')
  line(false)
  g.s = [2,.5]
  equal(run().state[0], [0,1])
  near(run().weight, 4)
  g.s = [0,0]
  assert.ok(run().zero && !run().probabilities)

  // The input is projected before internal indices are summed, so only
  // the remaining output indices count against the output size limit.
  g = empty('7 qubits')
  for(let i=0; i<7; i++) line(false, 100*i)
  near(run(['1']).probabilities[64], 1)
  assert.throws(() => simulateDiagram(g, {inputs:[]}), /12/)
  g = empty('unspecified')
  makeBox('custom',0,0)
  assert.throws(() => run(), /行列/)
  assert.throws(() => simCheckBlock([[[.5,0],[1,0]],[[1,0],[.5,0]]]), /密度行列/)
  g = empty('measurement')
  makeBox('measure',0,0)
  equal(run(['+']).probabilities, [.5,.5])
  equal(run(['1'], 'X').probabilities, [0,1])
  g = empty('measurement and retention')
  makeBox('keep',0,0)
  equal(run(['+']).probabilities, [.5,0,0,.5])
  equal(run(['+'],'X').probabilities, [.25,.25,.25,.25])
  g = empty('dephasing')
  makeBox('dephase',0,0)
  equal(run(['+']).state.flat(), [.5,0,0,0,0,0,.5,0])
  g = empty('classical probabilities')
  makeBox('custom',0,0,{q:false,matrix:[[.25,0],[0,0],[.75,0],[1,0]]})
  equal(simulateDiagram(g,{mode:'classical'}).probabilities,[.25,.75])
  equal(run().probabilities,[.1,.9])
  let j = 0
  equal(simSample([0,.25,0,.75], 4, () => [0,.2499,.25,.999][j++]), [0,2,0,2])

  buildLesson('bell')
  equal(run().records.probabilities, [.5,0,0,.5])
  near(run().weight, 1)
  buildLesson('success')
  const closed = JSON.stringify(g)
  equal(run().records.probabilities, [.25,.25,.25,.25])
  near(run().weight, .25)
  assert.equal(closed, JSON.stringify(g))
  buildLesson('tele')
  near(run().weight, .25)
  buildLesson('four')
  equal(run().probabilities, Array.from({length:16},(_,i)=>[1,2,13,14].includes(i)?.25:0))
  let count = 0
  for(const row of rows) for(const step of row.steps) {
    g = step.diagram
    const before = JSON.stringify(g)
    const d = simPhaseDiagram(g, {v0:.5, v1:.25, v2:1, v3:.75, v4:1.25})
    const r = simulateDiagram(d)
    if(r.probabilities) near(r.probabilities.reduce((a,b)=>a+b), 1)
    // Independent reference: enumerate all open legs first, then select
    // the rows where each input is zero (both bra and ket if doubled).
    const all = amplitudes(d, r.outputs.concat(r.inputs))
    const stride = 2**simWidth(r.iq)
    r.raw.forEach((z,i) => equal(z, all[i*stride]))
    assert.equal(JSON.stringify(g), before)
    count++
  }
  assert.equal(count, 179)
  console.log(suiteName, count, 'graphs and direct input, basis, scalar, density and sampling checks OK')
}
