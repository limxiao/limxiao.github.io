import '../assets/diagram-model.js';
import '../assets/diagram-motion.js';
const Model=globalThis.DiagramModel,Motion=globalThis.DiagramMotion;
let assertions=0;const assert=(ok,message)=>{assertions++;if(!ok)throw new Error(message);};
const model=new Model({socialLinks:true});
const socials=Model.SOCIAL_SPEC;
assert(model.boxes.length===10,'Four social generators must join the six sections');
const orders=new Set();
for(let seed=1;seed<=40;seed++){
  let state=seed;const random=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
  model.reset();model.randomizeInitialBoxes(random);model.randomizeInitialWord(random);
  const layout=model.layout();
  const socialBoxes=Object.values(layout.boxes).filter(b=>b.social),pages=Object.values(layout.boxes).filter(b=>!b.social);
  assert(Math.max(...socialBoxes.map(b=>b.x))<Math.min(...pages.map(b=>b.x)),'Socials should initially stay left of sections');
  orders.add(socialBoxes.map(b=>b.id).join(','));
  for(const half of [95,106]){
    const g=model.layout(half),flow=new Motion();flow.setTarget(g,true);
    for(const b of Object.values(g.boxes)){
      assert(!b.social||b.half<half/2,'Social boxes should be smaller than section boxes');
      for(const port of b.ports)for(const sign of [-1,1])assert(flow.wires(half)[port.object].some(([x,y])=>x===b.x+sign*b.half&&y===port.y),'Small generator disconnected from its wire');
    }
  }
  const before=model.signature();for(const b of model.boxes)model.moveBox(b.id,600+random()*4000);
  assert(model.signature()===before,'Dragging social boxes must preserve the morphism');
}
assert(orders.size>1,'Social order should vary on reload');
// Every social symbol composes with every section, in either serial order.
for(const social of socials)for(const section of ['guide','about','research','projects','notes','coemergea'])for(const reverse of [false,true]){
  model.reset();model.crossings=[];
  const a=model.boxes.find(b=>b.id===social.id),b=model.boxes.find(b=>b.id===section);
  model.boxes=[a,b];a.object=b.object='A';a.x=reverse?1400:600;b.x=reverse?600:1400;model.boxes.sort((a,b)=>a.x-b.x);
  const before=model.signature(),result=model.compose('serial',[section,social.id]);
  assert(result.ok,'Social/section serial composition was rejected');
  const node=model.node(result.id),g=model.layout().boxes[result.id];
  assert(g.expression===(reverse?`${a.symbol}∘${b.symbol}`:`${b.symbol}∘${a.symbol}`),'Serial symbols must be written in composition order');
  assert(node.sections.join('/')===(reverse?[section,social.id]:[social.id,section]).join('/'),'Captions must follow input-to-output order');
  assert(model.signature()===before,'Serial composition changed the morphism');
  assert(model.decompose(result.id),'Social composition must expand again');
  assert(model.signature()===before,'Expanding social composition changed the morphism');
}
for(const first of socials)for(const second of socials.filter(s=>s.id!==first.id)){
  model.reset();model.crossings=[];model.boxes=model.boxes.filter(b=>[first.id,second.id].includes(b.id));
  const a=model.boxes.find(b=>b.id===first.id),b=model.boxes.find(b=>b.id===second.id);
  a.object='B';b.object='A';a.x=600;b.x=1000;
  const before=model.signature(),result=model.compose('tensor',[a.id,b.id],{includeIdentities:false});
  assert(result.ok,'Social/social tensor composition was rejected');
  assert(model.layout().boxes[result.id].expression===`${b.symbol} ⊗ ${a.symbol}`,'Tensor expression must follow top-to-bottom wire order');
  assert(model.signature()===before,'Tensor composition changed the morphism');
  assert(model.layout().boxes[result.id].half<106,'A two-icon tensor should stay narrower than a section box');
  const snap=model.snapshot();model.reset();model.restore(snap);assert(model.node(result.id).sections.every(id=>model.node(id).social),'Social-only status lost on history restore');
}
console.log(`Social diagram tests passed: ${assertions} assertions`);
