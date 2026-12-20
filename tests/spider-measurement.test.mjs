// node tests/spider-measurement.test.mjs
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

function check(){
  render=animate=()=>{}
  extractCircuit=()=>{throw Error('Unexpected circuit conversion')}
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)
  const same=(a,b)=>{
    const v=a.flat(3),w=b.flat(3)
    assert.equal(v.length,w.length)
    v.forEach((x,i)=>near(x,w[i]))
  }
  function lines(n,q){
    g=empty('identity')
    for(let i=0;i<n;i++)wire(add('p',i*120,160),add('p',i*120,-160),undefined,undefined,q)
    const p=simPlan(g),cut=entCut(g,p,g.e.map(e=>wirePick(g,e.i)))
    return text=>entDensity(g,p,cut,{joint:simParse(text,2**n)})
  }
  const scores=(m,x,y)=>{
    near(entSplit(m.outcomes[0].rho,2).score,x)
    near(entSplit(m.outcomes[1].rho,2).score,y)
  }
  const axes=['Z','X','Y']
  let cases=0,zero=0
  function checkAll(rho){
    const saved=JSON.stringify(rho)
    const n=Math.log2(rho.length)
    for(let i=0;i<n;i++)for(const basis of axes){
      const {before,outcomes}=measureOne(rho,i,basis)
      const expected=measureLocal(rho,i).r['XYZ'.indexOf(basis)]
      near(outcomes[0].p,(1+expected)/2)
      near(outcomes[1].p,(1-expected)/2)
      for(const r of outcomes){
        if(!r.p){assert.equal(r.rho,null);zero++;continue}
        simCheckBlock(r.rho)
        near(r.rho.reduce((v,row,k)=>v+row[k][0],0),1)
      }
      // Ignoring the outcome must leave the entire remaining matrix
      // unchanged, including every off-diagonal complex element.
      before.forEach((row,u)=>row.forEach((z,v)=>z.forEach((x,j)=>
        near(x,outcomes.reduce((s,r)=>r.p?s+r.p*r.rho[u][v][j]:s,0)))))
      cases++
    }
    assert.equal(JSON.stringify(rho),saved)
  }
  for(const q of [false,true]){
    const pair=lines(2,q),bell=pair(entPreset('ghz',2))
    for(const which of [0,1]){
      for(const basis of axes){
        const {before,outcomes,split}=measureOne(bell,which,basis)
        near(split.score,1)
        near(entPurity(before),.5)
        for(const [i,o] of outcomes.entries()){
          near(o.p,.5)
          const v=measureLocal(o.rho,0)
          near(v.purity,1)
          assert.equal(wireKet(v),{Z:['|0⟩','|1⟩'],X:['|+⟩','|−⟩'],Y:['|−i⟩','|+i⟩']}[basis][i])
        }
      }
    }
    const asymmetric=pair('1 0 0 2i')
    const cond=measureOne(asymmetric,0,'Z')
    near(cond.outcomes[0].p,.2)
    near(cond.outcomes[1].p,.8)
    const certain=measureOne(pair('1 0 i 0'),0,'Y')
    near(certain.outcomes[0].p,1)
    assert.equal(certain.outcomes[1].rho,null)
    checkAll(asymmetric)
    assert.throws(()=>measureOne(bell,2,'X'))
    assert.throws(()=>measureOne(bell,0,'Q'))

    const trio=lines(3,q),ghz=trio(entPreset('ghz',3)),w=trio(entPreset('w',3))
    for(let i=0;i<3;i++){
      const mz=measureOne(ghz,i,'Z'),mx=measureOne(ghz,i,'X')
      assert.equal(entSplit(mx.before,2).status,'separable')
      scores(mz,0,0)
      scores(mx,1,1)
      same(mx.outcomes[0].rho,bell)
      near(mx.outcomes[1].rho[3][0][0],-.5)
      near(measureOne(ghz,i,'Y').outcomes[0].rho[3][0][1],-.5)
      const mw=measureOne(w,i,'Z')
      near(mw.outcomes[0].p,2/3)
      near(mw.outcomes[1].p,1/3)
      scores(mw,1,0)
      near(entSplit(mw.before,2).score,Math.log2((2+Math.sqrt(5))/3))
      near(mw.outcomes[1].rho[0][0][0],1)
    }
    const b=trio(entPreset('bell',3))
    const detached=measureOne(b,2,'X')
    scores(detached,1,1)
    near(detached.split.score,0)
    const mixed=entReduce(ghz,6)
    const mx=measureOne(mixed,1,'X')
    for(const r of mx.outcomes)same(r.rho,mx.before)
    checkAll(mixed)
    checkAll(w)
    checkAll(ghz)
  }

  // Non-adjacent wires, arbitrary complex coefficients and all target bits.
  for(let n=2;n<=6;n++){
    const get=lines(n,false)
    const vector=Array.from({length:2**n},(_,i)=>((i*11+2)%17-8)+(i%3?'i':'')).join(' ')
    checkAll(get(vector))
  }
  let graphs=0,outputs=0,cuts=0
  for(const row of rows)for(const step of row.steps){
    g=simPhaseDiagram(step.diagram,{v0:.5,v1:.25,v2:1,v3:.75,v4:1.25})
    const saved=JSON.stringify(g),p=simPlan(g)
    graphs++
    if(p.oq.filter(q=>q||!p.density).length>=2){
      checkAll(entDensity(g,p,entOutputs(g,p)))
      outputs++
    }
    for(const e of g.e){
      const pick=wirePick(g,e.i),arc=entPoint(g,pick)
      if(arc.bottom-arc.top<.002||p.density&&!e.q)continue
      const cut=entCut(g,p,[pick])
      if(cut.visible.length<2)continue
      cut.selected=cut.visible.slice(0,entLimit)
      checkAll(entDensity(g,p,cut))
      cuts++
    }
    assert.equal(JSON.stringify(g),saved)
  }
  assert.equal(graphs,179)
  assert.ok(outputs>=62&&cuts>=526&&zero>0)
  console.log(suiteName,{graphs,outputs,cuts,cases,zero},'conditional states and Born probabilities OK')
}
