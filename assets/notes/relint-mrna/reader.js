/* Time as the only control. Equations are exactly the two textbook examples in section 9.3. */
(() => {
  for (const img of document.querySelectorAll(".note-main-column img")) {
    if (img.closest("a")) continue;
    const link = document.createElement("a");
    link.href = img.src;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = "図を原寸で開く";
    img.replaceWith(link);
    link.append(img);
  }
  const plate = document.getElementById("ref-fig:cross") || document.getElementById("ref-fig:revisit");
  if (!plate) return;
  const original = plate.querySelector("img");
  if (!original) return;
  const x = t => 42 + 102*t;
  const y = value => 203 - 314*value;
  const A = t => 2*(Math.exp(-t)-Math.exp(-2*t));
  const B = t => A(t/2);
  const point = (t,fn) => x(t).toFixed(3)+","+y(fn(t)).toFixed(3);
  const path = fn => "M"+Array.from({length:251},(_,i)=>point(i/50,fn)).join(" L");
  const box = document.createElement("div");
  const crossing = -2*Math.log((Math.sqrt(5)-1)/2);
  const late = plate.id.endsWith("revisit");
  box.className = "rn-plot";
  const ticks = [0,1,2,3,4,5].map(i=>'<text x="'+x(i)+'" y="225" text-anchor="middle">'+i+'</text>').join('');
  box.innerHTML = '<svg viewBox="0 0 590 235" role="img" aria-labelledby="rn-title rn-desc">' +
    '<title id="rn-title">二つの発現曲線と観測時刻</title><desc id="rn-desc"></desc>'+
    '<g fill="currentColor" font-size="16"><path d="M42 19V203H568" fill="none" stroke="currentColor"/>'+
    '<path d="M42 46H552" stroke="#c6c8d0" stroke-dasharray="3 5"/>'+
    '<text x="4" y="52">0.5</text><text x="6" y="27">量</text><text x="550" y="193" text-anchor="end">時間</text>'+ticks+
    '<text x="350" y="31" fill="#48379c" font-weight="bold">A</text><path stroke="#48379c" stroke-width="3" d="M316 25H342"/>'+
    '<text x="454" y="31" fill="#00685e" font-weight="bold">B</text><path stroke="#00685e" stroke-dasharray="6 4" stroke-width="3" d="M420 25H446"/></g>'+
    (late?'<path fill="#00685e12" d="'+path(B)+' L552,203Z"/>':'')+
    '<path fill="none" stroke="#48379c" stroke-width="3" d="'+path(A)+'"/>'+
    '<path fill="none" stroke="#00685e" stroke-width="3" stroke-dasharray="7 5" d="'+path(B)+'"/>'+
    '<line id="rn-at" y1="22" y2="203" stroke="#454550" stroke-dasharray="3 3"/>'+
    '<circle id="rn-a" r="5.8" stroke="white" stroke-width="1.3" fill="#48379c"/>'+
    '<circle id="rn-b" r="5.8" stroke="white" stroke-width="1.3" fill="#00685e"/>'+
    '<circle id="rn-same" r="5.9" stroke="white" stroke-width="1.3" fill="#15151d"/></svg>'+
    '<div class="rn-buttons"><label for="rn-time">観測時刻 <span id="rn-t"></span></label>'+
    '<button type="button" data-rn="0.35">交点の前</button><button type="button" data-rn="cross">交点</button><button type="button" data-rn="2">交点の後</button></div>'+
    '<input id="rn-time" type="range" min="0" max="5" step="any" value="1" aria-describedby="rn-values">'+
    '<output id="rn-values" for="rn-time" aria-live="polite"></output>';
  const get = id=>box.querySelector("#rn-"+id);
  get("desc").textContent = original.alt;
  const input = get("time");
  function draw(t) {
    const a=A(t), b=B(t), same=Math.abs(a-b)<1e-8;
    input.value=String(t);
    input.setAttribute("aria-valuetext",t.toFixed(3));
    get("t").textContent=t.toFixed(3);
    ["x1","x2"].forEach(k=>get("at").setAttribute(k,x(t)));
    for (const [id,f] of [["a",A],["b",B],["same",A]]) {
      const dot=get(id);
      dot.setAttribute("cx",x(t));dot.setAttribute("cy",y(f(t)));
      dot.setAttribute("visibility",(id==="same")===same?"visible":"hidden");
    }
    const round = Math.abs(a-b)<.001&&!same?5:3;
    get("values").textContent="A = "+a.toFixed(round)+"　B = "+b.toFixed(round)+"　"+(same?"二つの量が一致":a>b?"A の方が多い":"B の方が多い");
  }
  box.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>draw(b.dataset.rn==="cross"?crossing:Number(b.dataset.rn))));
  input.addEventListener("input",()=>draw(Number(input.value)));
  draw(crossing);
  const row=original.closest("p");
  row.hidden=true;
  row.after(box);
})();
