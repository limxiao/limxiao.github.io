// node tests/spider-spacing.test.mjs
// Exercise both distributable HTML files directly. Only DOM, rendering and
// persistence are stubbed. Use an independent distance check in diagram units.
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
    const stub={open:false,close(){},clientWidth:1200,clientHeight:820,classList:{add(){},remove(){},toggle(){}}}
    const document={querySelector(){return stub}},localStorage={setItem(){}}
  `
  new Function('assert', 'rows', 'suiteName', env + source + '\n(' + check.toString() + ')()')(assert, rows, suiteName)
}

function check() {
  render = animate = () => {}
  toast = msg => { throw Error(msg) }
  let actions = 0
  function separated() {
    const dots = g.n.filter(colorSpider)
    for (const a of dots) for (const b of g.n) {
      if (a === b) continue
      // The circular glyph is 64 units across with a 3.25-unit stroke.
      // A quantum spider may extend farther on the horizontal axis.
      const rx = n => spider(n) ? 0 : Math.max(0, 33 * Math.max(n.ins, n.outs) - 32)
      const dx = Math.abs(a.x - b.x) - rx(a), dy = Math.abs(a.y - b.y)
      const text = g.name + ' overlapping ' + a.i + ' and ' + b.i
      if (colorSpider(b)) assert(Math.hypot(Math.max(0, dx - rx(b)), dy) >= 68 - 1e-5, text)
      if (b.t === 'h') assert(Math.hypot(Math.max(0, dx - 23), Math.max(0, dy - 23)) >= 34, text)
    }
    for (const e of g.e) if (e.route) assert(railValid(e), 'broken route ' + e.i)
    validate(clone(g))
  }
  function edit(fn) {
    past = []
    future = []
    const before = JSON.stringify(snapshot())
    fn()
    assert.equal(past.length, 1)
    separated()
    const after = JSON.stringify(snapshot())
    step()
    assert.equal(JSON.stringify(snapshot()), before, 'undo')
    step(true)
    assert.equal(JSON.stringify(snapshot()), after, 'redo')
    actions++
  }
  function rule(r, v = 0, ids = matches(r, v)[0]) {
    active = r
    variant = v
    sel = ids.slice()
    assert(target(), r + v)
    edit(() => doRule({ color: 'g', count: 1, phase: .25, legs: incident(ids[0]).slice(0, 1).map(e => e.i) }))
  }

  for (const vertical of [true, false]) {
    g = empty('fan-out')
    const c = add('g', 0, 0)
    join(c, add('r', vertical ? 0 : 145, vertical ? 145 : 0, 1))
    for (let j = -2; j <= 2; j++) leg(c, vertical ? j * 106 : -175, vertical ? -175 : j * 106)
    rule('copy')
    assert.equal(sel.length, 5)
    for (const i of sel) {
      const q = node(neighbors(i)[0])
      assert(vertical ? node(i).x === q.x : node(i).y === q.y)
    }
  }

  buildLesson('hidden', { phase: 1 })
  rule('fuse')
  edit(() => runRoutine('reveal'))
  rule('square')
  assert.equal(new Set(g.n.filter(spider).map(n => n.x)).size, 3)
  sample(14)
  rule('color', 3)
  assert(g.n.every(n => n.x === 0))
  for (let j = 0; j < 7; j++) rule('plain', 2, [g.e[0].i])
  assert(g.n.every(n => n.x === 0), 'straight wire tilted')
  buildLesson('phone', { input: 4 })
  rule('unpack')
  while (matches('decompose', 0).length) rule('decompose')

  for (const width of [88, 132, 176, 264]) {
    for (const where of ['first', 'middle', 'last', 'longest']) {
      g = empty('zigzag')
      wire(add('p', -width / 2, 130), add('p', width / 2, -130), undefined, undefined, false, 'snake', 132)
      for (let j = 0; j < 16; j++) {
        const run = railRuns(g)[0]
        const s = run.ts.map(t => railLookup(run.points, t))
        const longest = run.edges.map((e, i) => i).sort((a, b) => (s[b+1]-s[b]) - (s[a+1]-s[a]))[0]
        const at = { first: 0, middle: Math.floor(run.edges.length / 2), last: j, longest }[where]
        rule('plain', 2, [run.edges[at].i])
        const next = railRuns(g)[0]
        assert.deepEqual(next.ids.filter(id => !sel.includes(id)), run.ids, 'wire order')
        if (width >= 176) assert.equal(Math.abs(next.rail[0].x - next.rail.at(-1).x), width)
      }
    }
  }
  sample(8)
  rule('plain', 2)
  const dot = sel[0]
  edit(() => change('add H', () => insert(g.e[0], ['h'])))
  sel = [dot, g.n.find(isHGate).i]
  edit(() => duplicate())
  assert.equal(railRuns(g).length, 2)

  // An unrelated edit must leave even a deliberately overlapped import alone.
  g = empty('import')
  const a = add('g', 0, 0), b = add('r', 0, 0)
  change('new dot', () => add('g', 300, 0))
  assert.equal(dist(node(a), node(b)), 0)

  let count = 0
  for (const row of rows) for (const entry of row.steps) {
    g = clone(entry.diagram)
    uid = Math.max(0, ...g.n.concat(g.e).map(n => n.i))
    sel = []
    separated()
    if (entry.next) rule(entry.next.active, entry.next.variant, entry.next.sel)
    count++
  }
  assert.equal(count, 179)
  console.log(suiteName, count, 'notebook diagrams,', actions, 'edits with undo/redo OK')
}
