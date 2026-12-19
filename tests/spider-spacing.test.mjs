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

  // Keep checking the geometry independently of the column layout code.
  // Measure every cubic control point. Matching just the two ends would
  // let a curved wire pass.
  function vertical(e) {
    const pts = controls(e)
    assert(pts.every(p => Math.abs(p.x - pts[0].x) < 1e-6), g.name + ' bent wire ' + e.i)
  }
  function terminals() {
    return g.e.filter(e => node(e.u).t === 'p' || node(e.v).t === 'p')
  }
  function example(op, opts = {}) {
    g = empty(op)
    const n = makeBox(op, 123, -23, opts)
    sel = [n.i]
    return n
  }
  const initial = actions
  for (const tr of [false, true]) for (const conj of [false, true]) {
    for (const op of Object.keys(boxTypes)) {
      const options = { tr, conj, ...op === 'SP' ? { ins: 2, outs: 2 } : {} }
      if (processBox({ op }) && tr) continue
      if (!processBox({ op }) || ['keep', 'dephase'].includes(op)) {
        const n = example(op, { ...options, q: processBox({ op }) })
        if (matches('decompose', 0).length) {
          const ends = g.n.filter(m => m.t === 'p').map(m => ({ ...m }))
          rule('decompose')
          for (const p of ends) assert.equal(node(p.i).y, p.y, 'height changed')
          if (op === 'CNOT') {
            for (const p of ends) {
              const sign = Math.sign(p.x - n.x)
              assert.equal(node(p.i).x, n.x + sign * 64)
              const dot = neighbors(p.i)[0]
              assert.equal(past.at(-1).map.origins[dot].x, p.x, 'animation starts off socket')
            }
          }
          if (op === 'SWAP') {
            for (const e of g.e) assert.notEqual(node(e.u).x, node(e.v).x)
          } else if (['COPY', 'ADD', 'SP'].includes(op)) {
            for (const p of ends) assert.equal(node(p.i).x, p.x, 'collapsed a fan')
          } else terminals().forEach(vertical)
        }
      }
      example(op, options)
      rule('unpack')
      for (const e of terminals()) {
        const p = node(e.u).t === 'p' ? node(e.u) : node(e.v)
        const q = node(other(e, p.i))
        const siblings = neighbors(q.i).map(i => node(i)).filter(m => m.t === 'p' && m.y === p.y)
        if (spider(q) && siblings.length === 2) {
          assert.equal((siblings[0].x + siblings[1].x) / 2, q.x)
          assert.notEqual(siblings[0].x, siblings[1].x)
        } else vertical(e)
      }
    }
  }
  for (const op of ['outcome', 'outcome2', 'sum', 'sum2']) for (const conj of [true, false]) {
    example(op, { conj })
    const points = endpoints().map(i => node(i).x)
    edit(() => runRoutine('separate'))
    g.e.forEach(vertical)
    edit(() => runRoutine('separate'))
    g.e.forEach(vertical)
    assert.deepEqual(endpoints().map(i => node(i).x), points)
  }
  for (const op of ['noise', 'dephase']) {
    example(op)
    edit(() => runRoutine('env'))
    terminals().forEach(vertical)
  }
  const chain = example('CNOT', { q: false })
  const first = sockets(chain)[0]
  node(other(first, chain.i)).y += 240
  insert(first, ['h', 'g'], [0, .25])
  const far = add('g', 800, 410)
  rule('decompose', 0, [chain.i])
  const pair = sel.slice()
  const trunk = g.e.filter(e => !pair.includes(e.u) || !pair.includes(e.v))
  trunk.forEach(vertical)
  assert.deepEqual([node(far).x, node(far).y], [800, 410])
  example('CNOT', { q: false })
  rule('decompose')
  edit(() => runRoutine('fold'))
  terminals().forEach(vertical)
  edit(() => runRoutine('open'))
  terminals().forEach(vertical)
  for (const kind of ['tilt', 'cup', 'cap', '']) {
    const n = example('CNOT', { q: false })
    const leg = sockets(n)[0]
    leg.k = kind
    const tip = node(other(leg, n.i))
    tip.x -= 121
    const x = tip.x
    rule('decompose', 0, [n.i])
    assert.equal(node(tip.i).x, x)
    assert.equal(edge(leg.i).k, kind)
  }
  console.log(suiteName, actions - initial, 'box edits with port and history checks OK')

  // A gate opens into neighbouring vertical columns. The free space between
  // columns is consumed first. A remote column must stay exactly where it was.
  const beforePush = actions
  for (const sign of [-1, 1]) for (const conj of [false, true]) {
    for (const tr of [false, true]) for (const pad of [0, 3, 12, 40]) {
      g = empty('cascade')
      const gate = makeBox('CNOT', 0, 0, { q: false, conj, tr })
      const columns = []
      for (let j = 0; j < 5; j++) {
        const x = sign * (84 + j * (75 + pad))
        const dot = add(j % 2 ? 'r' : 'g', x, -130, j / 4)
        columns.push([dot, leg(dot, x, -220), leg(dot, x, -40)])
      }
      const far = makeBox('X', sign * 800, 0, { q: false })
      const old = clone(g)
      rule('decompose', 0, [gate.i])
      for (const i of sel) {
        assert.equal(Math.abs(node(i).x), 64)
        assert.equal(node(i).y, 0)
      }
      for (const [j, ids] of columns.entries()) for (const i of ids) {
        const a = node(i, old), b = node(i)
        assert.equal(b.x, a.x + sign * Math.max(0, 29 - j * pad), 'wrong residual shift')
        assert.equal(b.y, a.y)
        assert.equal(b.a, a.a)
      }
      for (const i of [far.i, ...neighbors(far.i)]) assert.deepEqual(node(i), node(i, old))
      terminals().forEach(vertical)
    }
  }
  for (const op of ['H', 'CNOT', 'SP']) {
    g = empty('push whole box')
    const gate = makeBox('CNOT', 0, 0, { q: false })
    const obstacle = makeBox(op, op === 'CNOT' ? 145 : 119, 0, { q: false, tr: true })
    const old = clone(g)
    rule('decompose', 0, [gate.i])
    const dx = node(obstacle.i).x - node(obstacle.i, old).x
    assert(dx > 0)
    for (const i of neighbors(obstacle.i)) assert.equal(node(i).x, node(i, old).x + dx)
    terminals().forEach(vertical)
  }
  // A blocked port can lead to more than a single dot.
  {
    const n = example('CNOT', { q: false })
    const wire = sockets(n)[1]
    node(other(wire, n.i)).y += 280
    const via = insert(wire, ['h', 'g'], [0, .25])
    const x = n.x + 110
    const dot = add('r', x, node(via[1]).y)
    leg(dot, x, node(dot).y + 105)
    rule('decompose', 0, [n.i])
    assert(node(dot).x > x)
    for (const i of via) assert.equal(node(i).x, n.x + 64)
    for (const e of g.e) if (!sel.includes(e.u) || !sel.includes(e.v)) vertical(e)
  }
  for (const kind of ['', 'tilt', 'cup', 'cap', 'snake']) {
    g = empty('push wire ' + kind)
    const n = makeBox('CNOT', 0, 0, { q: false })
    const bend = ['cup', 'cap'].includes(kind)
    const a = add('p', 76, bend ? (kind === 'cup' ? -130 : 130) : 186)
    const b = add('p', kind ? 240 : 76, bend ? node(a).y : -186)
    const path = wire(a, b, undefined, undefined, false, kind, 135)
    const old = clone(controls(path))
    rule('decompose', 0, [n.i])
    const moved = controls(edge(path.i))
    const dx = moved[0].x - old[0].x
    if (kind !== 'tilt') assert(dx > 0, 'wire was not moved ' + kind)
    for (const [k, p] of moved.entries()) {
      assert(Math.abs(p.x - old[k].x - dx) < 1e-6)
      assert.equal(p.y, old[k].y)
    }
  }
  console.log(suiteName, actions - beforePush, 'push and clearance checks OK')

  // With snap on, a drag can retreat or change direction before release.
  // Each frame must be based on the grab positions, without accumulating motion.
  {
    g = empty('reverse drag')
    const ids = [-180, -85, 0, 85, 180].map(x => {
      const dot = add('g', x, 0)
      leg(dot, x, 115)
      leg(dot, x, -115)
      return dot
    })
    const drag = { key: ids[2], moving: [ids[2]], before: snapshot(), start: { x: 0, y: 0 } }
    for (const dx of [50, 15, -50, 0]) {
      restorePushed(drag)
      dragColumns(drag, { x: dx, y: 0 })
      const xs = [Math.min(-180, dx - 150), Math.min(-85, dx - 75), dx,
        Math.max(85, dx + 75), Math.max(180, dx + 150)]
      assert.deepEqual(ids.map(i => node(i).x), xs)
      g.e.forEach(vertical)
      separated()
    }
    assert.deepEqual(g, drag.before.g)
  }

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
