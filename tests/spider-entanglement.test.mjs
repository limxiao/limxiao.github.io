// node tests/spider-entanglement.test.mjs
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
  extractCircuit = () => { throw Error('Unexpected circuit conversion') }
  const near = (x,y) => assert.ok(Math.abs(x-y)<1e-9,x+' != '+y)
  function lines(n,q=false){
    g=empty('identity')
    for(let i=0;i<n;i++)wire(add('p',i*120,160),add('p',i*120,-160),undefined,undefined,q)
    return simPlan(g)
  }
  const picks=()=>g.e.map(e=>wirePick(g,e.i))
  const input=(name,n)=>({joint:simParse(entPreset(name,n),2**n)})
  const probe=(p,state,subset=picks())=>entDensity(g,p,entCut(g,p,subset),state)
  for(const q of [false,true]){
    let p=lines(2,q)
    const complex={joint:simParse('1 0 0 i',4)}
    const z=probe(p,complex)
    near(z[3][0][1],.5)
    near(z[0][3][1],-.5)
    near(entSplit(z,2).score,1)
    near(entSplit(z,1).neg,.5)
    assert.equal(entSplit(probe(p,{states:Object.fromEntries(p.inputs.map(i=>[i,simKets['+']]))}),2).status,'product')
    p=lines(3,q)
    const before=JSON.stringify(g)
    const ghz=input('ghz',3),group=probe(p,ghz)
    assert.deepEqual(group,entDensity(g,p,entOutputs(g,p),ghz))
    const a=entAnalysis(group)
    near(a.purity,1)
    assert.equal(a.genuine,true)
    for(const m of entPartitions(3))near(entSplit(group,m).score,1)
    for(const pair of a.pairs){
      near(pair.score,0)
      assert.equal(pair.status,'separable')
      near(entPurity(pair.rho),.5)
    }
    const ab=probe(p,ghz,picks().slice(0,2))
    assert.deepEqual(ab,a.pairs[0].rho)
    const w=entAnalysis(probe(p,input('w',3)))
    assert.equal(w.genuine,true)
    for(const pair of w.pairs)near(pair.score,Math.log2((2+Math.sqrt(5))/3))
    assert.equal(JSON.stringify(g),before)

    g=empty('cup')
    const cup=wire(add('p',-85,0),add('p',85,0),undefined,undefined,q,'cup',135)
    p=simPlan(g)
    const both=[.5,1.5].map(t=>({id:cup.i,t}))
    near(entSplit(probe(p,{},both),2).score,1)
    near(entSplit(entDensity(g,p,entOutputs(g,p)),2).score,1)
    const first=entEdit(g,p,entStart(),'outputs')
    const left=entEdit(g,p,first,'wire',both[1])
    assert.equal(left.cut.selected[0].id,cup.u)
    cup.k='cap'
    p=simPlan(g)
    near(entSplit(probe(p,input('ghz',2),both),2).score,1)
  }
  sample(8)
  const snake=[-132,0,132].map(x=>wirePick(g,g.e[0].i,{x,y:0}))
  const seq=entAnalysis(probe(simPlan(g),{},snake))
  assert.deepEqual(seq.pairs.map(v=>v.status),['product','product','entangled'])
  near(seq.pairs[2].score,1)
  assert.equal(seq.genuine,false)

  let p=lines(4)
  const twoBells=probe(p,{joint:simParse('1 0 0 1 0 0 0 0 0 0 0 0 1 0 0 1',16)})
  const a=entAnalysis(twoBells,12)
  assert.equal(a.genuine,false)
  assert.equal(a.split.status,'product')
  assert.equal(a.pairs.filter(b=>b.status==='entangled').length,2)
  near(entSplit(twoBells,10).score,2)
  const mix=Array.from({length:8},(_,i)=>Array.from({length:8},(_,j)=>[(i+j===0?.5:0)+1/16,0]))
  assert.equal(entSplit(mix,4).status,'unknown')
  const correlated=mix.map((row,i)=>row.map(([v],j)=>[i===j?v:0,0]))
  assert.equal(entSplit(correlated,4).status,'separable')
  p=lines(6)
  const six=probe(p,input('ghz',6))
  near(entAnalysis(six).split.score,1)
  assert.equal(entAnalysis(six).genuine,true)
  assert.equal(entPartitions(6).length,31)
  p=lines(7)
  assert.throws(()=>probe(p,{}),/2〜6/)
  assert.throws(()=>probe(p,{},picks().slice(0,1)),/2〜6/)
  g.s=[0,0]
  assert.throws(()=>probe(p,{},picks().slice(0,2)),/正規化/)
  g=empty('classical record')
  const record=sockets(makeBox('keep',0,0))[2]
  assert.throws(()=>entCut(g,simPlan(g),[wirePick(g,record.i)]),/古典/)
  buildLesson('gate')
  p=simPlan(g)
  const plus={states:{[p.inputs[0]]:simKets['+']}}
  const [one,two,three,four]=picks()
  assert.equal(entSplit(probe(p,plus,[one,two]),2).status,'product')
  near(entSplit(probe(p,plus,[three,four]),2).score,1)
  near(entSplit(entDensity(g,p,entOutputs(g,p),plus),2).score,1)
  assert.throws(()=>probe(p,plus,[one,three]),/同じ時点/)

  // Sweep every diagram. Compare selected subsystems with their marginals
  // from the single-wire inspector at a common cut.
  let graphs=0,outputs=0,cuts=0,compared=0
  for(const row of rows)for(const step of row.steps){
    g=simPhaseDiagram(step.diagram,{v0:.5,v1:.25,v2:1,v3:.75,v4:1.25})
    graphs++
    const before=JSON.stringify(g)
    p=simPlan(g)
    if(p.oq.filter(q=>q||!p.density).length>=2){
      const a=entAnalysis(entDensity(g,p,entOutputs(g,p)))
      assert.ok(a.purity>0&&a.purity<=1)
      outputs++
    }
    for(const pick of picks()){
      const arc=entPoint(g,pick)
      if(arc.bottom-arc.top<.002||p.density&&!edge(pick.id).q)continue
      const cut=entCut(g,p,[pick])
      if(cut.visible.length<2)continue
      cut.selected=cut.visible.slice(0,entLimit)
      const rho=entDensity(g,p,cut)
      const analysis=entAnalysis(rho)
      for(const pair of analysis.pairs){
        assert.ok(pair.score>=0&&pair.score<=1)
        if(analysis.n===2)near(pair.score,analysis.split.score)
      }
      cut.selected.forEach((w,i)=>{
        const reduced=entReduce(rho,1<<(cut.selected.length-1-i))
        const ref=inspectWire(g,w.pick).rho
        const actual=[reduced[0][0],reduced[1][0],reduced[0][1],reduced[1][1]]
        actual.flat().forEach((v,j)=>near(v,ref.flat()[j]))
        compared++
      })
      cuts++
    }
    assert.equal(JSON.stringify(g),before)
  }
  assert.equal(graphs,179)
  assert.ok(outputs>0&&cuts>0)
  console.log(suiteName,{graphs,outputs,cuts,compared},'multipartite states, complex phases, cuts and reductions OK')
}
