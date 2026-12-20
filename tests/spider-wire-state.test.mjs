// node tests/spider-wire-state.test.mjs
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
  extractCircuit = () => { throw Error('Wire inspection must not use a gate sequence') }
  const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, a+' != '+b)
  function xyz(info, expected) {
    assert.ok(!info.classical)
    info.r.forEach((v,i)=>near(v,expected[i]))
    near(info.probabilities[0], (1+expected[2])/2)
    near(info.probabilities[0]+info.probabilities[1], 1)
    near(info.purity,(1+expected.reduce((s,x)=>s+x*x,0))/2)
    if(info.ket) {
      const [[x,y],[u,v]]=info.ket
      near(2*(x*u+y*v), expected[0])
      near(2*(x*v-y*u), expected[1])
      near(x*x+y*y-u*u-v*v, expected[2])
    }
  }
  const read=(id,options={},at)=>inspectWire(g,wirePick(g,id,at),options)
  g=empty('phase')
  const ns=['p','h','g','h','p'].map((t,i)=>add(t,0,200-100*i,t==='g'?.25:0))
  const es=ns.slice(1).map((id,i)=>join(ns[i],id))
  const before=JSON.stringify(g)
  xyz(read(es[0]),[0,0,1])
  xyz(read(es[1]),[1,0,0])
  xyz(read(es[2]),[root,root,0])
  xyz(read(es[3]),[0,-root,root])
  xyz(read(es[2],{inputs:[ns[4]]}),[1,0,0])
  assert.equal(JSON.stringify(g),before)
  node(ns[2]).a=.5
  xyz(read(es[1]),[1,0,0])
  xyz(read(es[2]),[0,1,0])
  xyz(read(es[3]),[0,-1,0])
  g.s=[.13,1.25]
  xyz(read(es[2]),[0,1,0])
  g.s=[0,0]
  assert.throws(()=>read(es[0]), /正規化/)

  for(const q of [false,true]){
    g=empty('CNOT with a downstream test')
    const c=makeBox('CNOT',0,90,{q},false)
    const one=addTail(c,0),two=addTail(c,1),control=addTail(c,2,300)
    const test=makeBox('outcome',40,-100,{q,result:1},false)
    attach(c,3,test,0)
    const options={states:{[one]:simKets['+']}}
    const id=incident(control)[0].i
    xyz(read(incident(one)[0].i,options),[1,0,0])
    xyz(read(incident(two)[0].i,options),[0,0,1])
    // Same wire, first before and then after projecting its partner.
    xyz(read(id,options,{x:-32.5,y:0}),[0,0,0])
    xyz(read(id,options,{x:-32.5,y:-164}),[0,0,-1])
    test.result=0
    xyz(read(id,options,{x:-32.5,y:0}),[0,0,0])
    xyz(read(id,options,{x:-32.5,y:-164}),[0,0,1])
    test.result=1
    assert.throws(()=>read(id,{}, {x:-32.5,y:-164}),/正規化/)
    g=empty('Joint inputs')
    const wires=[0,120].map(x=>wire(add('p',x,120),add('p',x,-120),undefined,undefined,q))
    const joint=simParse('1 0 0 i',4)
    for(const e of wires)xyz(read(e.i,{joint}),[0,0,0])
    xyz(read(wires[1].i,{joint:simParse('1 -i 0 0',4)}),[0,-1,0])
    xyz(read(wires[0].i,{joint:simParse('1 0 0 2',4)}),[0,0,-.6])
    g=empty('cup')
    const cup=wire(add('p',-85,0),add('p',85,0),undefined,undefined,q,'cup',135)
    xyz(read(cup.i),[0,0,0])
    xyz(read(cup.i,{}, {x:-85,y:40}),[0,0,0])
    cup.k='cap'
    const states={[cup.u]:simKets['+i'],[cup.v]:simKets['1']}
    xyz(read(cup.i,{states},{x:-85,y:-20}),[0,1,0])
    xyz(read(cup.i,{states},{x:85,y:-20}),[0,0,-1])
  }
  sample(8)
  const snake=g.e[0].i
  xyz(read(snake,{}, {x:-132,y:0}),[0,0,1])
  xyz(read(snake,{}, {x:0,y:0}),[0,0,0])
  xyz(read(snake,{}, {x:132,y:0}),[0,0,0])
  xyz(read(snake,{}, {x:132,y:-150}),[0,0,1])
  g=empty('keep')
  const keep=makeBox('keep',0,0)
  const keepIn=simPlan(g).inputs[0]
  const options={states:{[keepIn]:simKets['+']}}
  const [first,retained,record]=sockets(keep)
  xyz(read(first.i,options),[1,0,0])
  xyz(read(retained.i,options),[0,0,0])
  assert.ok(read(record.i,options).classical)
  near(read(record.i,options).probabilities[1],.5)
  g=empty('classical')
  const bit=join(add('p',0,100),add('p',0,-100))
  assert.ok(read(bit,{mode:'classical'}).classical)
  g=empty('horizontal')
  const link=join(add('g',-60,0),add('r',60,0))
  assert.throws(()=>read(link),/同じ高さ/)
  g=empty('custom')
  const box1=makeBox('custom',0,0)
  xyz(read(sockets(box1)[0].i),[0,0,1])
  assert.throws(()=>read(sockets(box1)[1].i),/行列/)

  // Sweep the midpoint of every wire. Horizontal links internal to the
  // same layer must not be passed off as an independent qubit in time.
  let diagrams=0,valid=0,horizontal=0,emptyCount=0
  for(const row of rows)for(const step of row.steps){
    g=simPhaseDiagram(step.diagram,{v0:.5,v1:.25,v2:1,v3:.75,v4:1.25})
    const state=JSON.stringify(g)
    let n=0
    for(const e of g.e){
      let info
      try{info=read(e.i)}catch(err){
        assert.match(err.message,/同じ高さ/)
        near(node(e.u).y,node(e.v).y)
        horizontal++;continue
      }
      near(info.probabilities[0]+info.probabilities[1],1)
      if(!info.classical){
        assert.ok(Math.hypot(...info.r)<=1+1e-9)
        assert.ok(info.purity>=.5 && info.purity<=1)
        if(info.ket)xyz(info,info.r)
      }
      valid++;n++
    }
    if(n)diagrams++
    else{assert.equal(g.e.length,0);emptyCount++}
    assert.equal(JSON.stringify(g),state)
  }
  assert.equal(diagrams+emptyCount,179)
  console.log(suiteName,{diagrams,emptyCount,valid,horizontal},'wire states, Bloch coordinates and cuts OK')
}
