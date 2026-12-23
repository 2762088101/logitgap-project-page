"use strict";
const variants = {
  tail: {
    a: [8, 4, 3, 2, 1, 0], b: [8, 7, 6, 1, -2, -5],
    lesson: "At N = 3, A leads 4.5 to 1.5. At N = 6, the low scores in B’s tail push its gap to 6.6, past A’s 6.0. With a fixed threshold, both samples may now pass.",
  },
  flat: {
    a: [8, 4, 3, 2, 1, 0], b: [8, 7, 6, 5, 4, 3],
    lesson: "Both peaks are 8. The runner-up in A sits further below the winner. A keeps the larger gap at every N.",
  },
  shift: {
    a: [8, 4, 3, 2, 1, 0], b: [10, 6, 5, 4, 3, 2],
    lesson: "Adding 2 to every logit raises the maximum by 2. LogitGap and maximum softmax probability stay the same.",
  },
};

function sorted(values) {
  return [...values].sort((x, y) => y - x);
}
function gap(values, n) {
  if (!Number.isInteger(n) || n < 2 || n > values.length || !values.every(Number.isFinite)) {
    throw new RangeError("Provide finite logits and an integer N between 2 and K.");
  }
  const ranked = sorted(values);
  const others = ranked.slice(1, n);
  return others.reduce((sum, value) => sum + (ranked[0] - value), 0) / others.length;
}
function msp(values) {
  const max = Math.max(...values);
  return 1 / values.reduce((sum, x) => sum + Math.exp(x - max), 0);
}
function accepted(score, threshold) {
  return score >= threshold;
}

if (typeof module !== "undefined") module.exports = { variants, gap, msp, accepted };

function initLab() {
  const el = (id) => document.getElementById(id);
  const scenario = el("scenario");
  const nRange = el("n-range");
  const cutRange = el("cut-range");
  const play = el("play");
  const mint = "#08795f", amber = "#ab5b12", grid = "#dce7e4", slate = "#546b64";
  const numbers = (x) => x.toFixed(2);
  const ranks = [1, 2, 3, 4, 5, 6];
  const steps = [2, 3, 4, 5, 6];
  const L = 49, R = 436, Y = 16, B = 191;
  let timer = null;

  function tag(kind, attrs, words = "") {
    const attribute = Object.entries(attrs).map(([key, val]) => key + '="' + val + '"').join(" ");
    return "<" + kind + " " + attribute + ">" + words + "</" + kind + ">";
  }
  function label(x, y, words, anchor = "end") {
    return tag("text", {x,y,fill:slate,"text-anchor":anchor,"font-family":"system-ui","font-size":13}, words);
  }
  function line(x1, y1, x2, y2, color = grid, dash = "", weight = 1) {
    return tag("line",{x1,y1,x2,y2,stroke:color,"stroke-width":weight,"stroke-dasharray":dash});
  }
  function point(cx, cy, color, size) {
    return tag("circle", {cx,cy,r:size,fill:color,stroke:"#fff","stroke-width":1.15});
  }
  function svg(contents, description) {
    return tag("svg", {xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 456 220",role:"img","aria-label":description}, contents);
  }

  function drawRanks(pair, n) {
    const a = sorted(pair.a), b = sorted(pair.b);
    const y = (s) => B - (s + 6) * (B - Y) / 17;
    const dx = (R - L) / ranks.length;
    const x = (i) => L + dx * (i + .5);
    let inner = tag("rect", {x:L,y:Y,width:dx*n,height:B-Y,fill:"#eef7f3"});
    for (const v of [-5, 0, 5, 10]) {
      inner += line(L, y(v), R, y(v), v === 0 ? "#a8bdb6" : grid);
      inner += label(L - 8, y(v) + 4, v);
    }
    inner += line(L + dx * n, Y, L + dx * n, B, "#63887b", "4 4");
    ranks.forEach((rank, i) => {
      for (const [values, color, offset] of [[a,mint,-11],[b,amber,4]]) {
        const top = Math.min(y(values[i]), y(0));
        inner += tag("rect", {x:x(i)+offset, y:top, width:10,height:Math.max(1,Math.abs(y(values[i])-y(0))), rx:1, fill:color, opacity:rank<=n ? .95:.23});
      }
      inner += label(x(i), B + 19, rank, "middle");
    });
    el("rank-chart").innerHTML = svg(inner, "Ranked logits for A and B. Only the top " + n + " count.");
  }

  function drawTraces(pair, n, threshold) {
    const x = (value) => L + 15 + (R - L - 30) * (value - 2) / (steps.length - 1);
    const y = (value) => B - value * (B - Y) / 8.4;
    let inner = "";
    for (const v of [0, 2, 4, 6, 8]) {
      inner += line(L,y(v),R,y(v)) + label(L-8,y(v)+4,v);
    }
    inner += line(L,y(threshold),R,y(threshold),"#687d77","5 4",1.5);
    inner += line(x(n),Y,x(n),B,"#b0cbc0","4 3");
    for (const [values,color,dash] of [[pair.a,mint,""],[pair.b,amber,"7 4"]]) {
      const xy = steps.map((value) => [x(value), y(gap(values,value))]);
      inner += tag("polyline",{points:xy.map(p=>p.join(",")).join(" "),fill:"none",stroke:color,"stroke-width":2.8,"stroke-dasharray":dash});
      xy.forEach(([px,py], i) => { inner += point(px,py,color,steps[i]===n ? 5.8 : 3.4); });
    }
    steps.forEach(value => { inner += label(x(value), B+19, value, "middle"); });
    el("score-chart").innerHTML = svg(inner, "Mean gap for A and B across N with a threshold of " + threshold);
  }

  function showSample(prefix, logits, n, threshold) {
    const r = sorted(logits);
    const mean = r.slice(1,n).reduce((sum, value)=>sum+value,0)/(n-1);
    const score = gap(r,n);
    const passes = accepted(score, threshold);
    const state = el(prefix + "-label");
    state.className = passes ? "accept" : "reject";
    state.textContent = passes ? "Accept · ID" : "Reject · OOD";
    el(prefix + "-arith").textContent = numbers(r[0]) + " − " + numbers(mean) + " = " + numbers(score);
    el(prefix + "-aux").textContent = "Max logit " + r[0].toFixed(1) + "  ·  Max softmax " + (100*msp(r)).toFixed(1) + "%";
  }

  function render() {
    const pair = variants[scenario.value];
    const n = Number(nRange.value);
    const threshold = Number(cutRange.value);
    el("n-out").value = String(n);
    el("cut-out").value = threshold.toFixed(1);
    drawRanks(pair,n);
    drawTraces(pair,n,threshold);
    showSample("a",pair.a,n,threshold);
    showSample("b",pair.b,n,threshold);
    el("lesson").textContent = pair.lesson;
  }
  function stopPlayback() {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
    play.textContent = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "Next N" : "Sweep N";
  }
  scenario.addEventListener("change", () => {stopPlayback(); render();});
  nRange.addEventListener("input", () => {stopPlayback(); render();});
  cutRange.addEventListener("input", () => {stopPlayback(); render();});

  el("reverse").addEventListener("click", () => {
    stopPlayback();
    scenario.value = "tail";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const showEnd = Number(nRange.value) !== 6;
      nRange.value = showEnd ? "6" : "3";

      render();
      return;
    }
    nRange.value = "3";

    render();
    play.textContent = "Pause";
    timer = window.setInterval(() => {
      const next = Number(nRange.value) + 1;
      nRange.value = String(next);
      if (next === 6) {
        stopPlayback();
      }
      render();
    }, 790);
  });

  play.addEventListener("click", () => {
    if (timer !== null) { stopPlayback(); return; }
    const end = Number(nRange.max);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      nRange.value = String(Number(nRange.value) === end ? Number(nRange.min) : Number(nRange.value) + 1);
      render();
      return;
    }
    nRange.value = nRange.min;
    render();
    play.textContent = "Pause";
    timer = window.setInterval(() => {
      nRange.value = String(Number(nRange.value) + 1);
      render();
      if (Number(nRange.value) === end) stopPlayback();
    }, 690);
  });
  stopPlayback();
  render();
}

if (typeof document !== "undefined") initLab();

const proxyData = {
  id: [[8,4,3,2,1,0],[8,5,4,2,1,0]],
  near: [[8,7,7,1,-2,-5],[8,6,6,2,-2,-4]],
  broad: [[8,5,5,4,4,3],[8,6,5,4,3,3]],
};

function proxyCurve(id, proxy) {
  function meanTail(rows, n) {
    const tails = rows.map(row => sorted(row).slice(1,n));
    return tails.flat().reduce((sum,value)=>sum+value,0)/(rows.length*(n-1));
  }
  return Array.from({length:id[0].length-1},(_,i)=>{
    const n=i+2, known=meanTail(id,n), other=meanTail(proxy,n);
    return {n, known, other, difference:other-known};
  });
}

function initWalkthrough() {
  const steps=[...document.querySelectorAll("[data-step]")];
  const host=document.querySelector("#walk-lanes");
  const caption=document.querySelector("#walk-caption");
  const play=document.querySelector("#walk-play");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const n=3, threshold=3.5;
  const ordering=[2,4,0,5,1,3];
  const lanes=["a","b"].map(key=>{
    const row=document.createElement("div");
    row.className="walk-lane is-"+key;
    const title=document.createElement("div");
    title.className="walk-lane-head";
    const name=document.createElement("strong");
    name.className="key "+key;
    name.textContent="Sample "+key.toUpperCase();
    const output=document.createElement("output");
    title.append(name,output);
    const track=document.createElement("div");
    track.className="walk-chips";
    row.append(title,track);
    host.append(row);
    const values=variants.tail[key];
    const chips=ordering.map((rank,index)=>{
      const value=values[rank];
      const chip=document.createElement("div");
      chip.className="logit-chip";
      chip.innerHTML='<div class="chip-core"><span></span><small></small></div>';
      chip.style.setProperty("--fill",Math.round((value+5)/13*100)+"%");
      chip.querySelector("span").textContent=value<0 ? "−"+Math.abs(value):String(value);
      chip.style.setProperty("--shift",rank);
      track.append(chip);
      return {chip,rank,index};
    });
    return {output,values,chips};
  });
  const captions=[
    "Read the six class scores in their original order. Both samples peak at 8.",
    "After sorting, the top two scores differ by 4 for A and 1 for B.",
    "Subtract the mean of ranks 2 and 3 from the maximum. A scores 4.5 and B scores 1.5.",
    "With a threshold of 3.5, A passes and B falls short. The classifier abstains on B.",
  ];
  let current=1, auto=null;
  function show(step) {
    current=step;
    caption.textContent=captions[step];
    steps.forEach((button,index)=>button.setAttribute("aria-pressed",String(index===step)));
    for (const {output,values,chips} of lanes) {
      const score=gap(values,n);
      output.textContent=[
        "max = " + Math.max(...values),
        "max = " + Math.max(...values),
        "S₃ = " + score.toFixed(1),
        accepted(score,threshold) ? "Accept · ID" : "Reject · OOD"
      ][step];
      for (const {chip,rank,index} of chips) {
        chip.style.setProperty("--shift",step===0 ? index : rank);
        chip.classList.toggle("ignored",step>=2 && rank>=n);
        chip.classList.toggle("winner",step>0 && rank===0);
        chip.querySelector("small").textContent=step===0 ? "Class "+String.fromCharCode(65+index) : "#"+(rank+1);
      }
    }
  }
  function stop() {
    if (auto!==null) clearInterval(auto);
    auto=null;
    play.textContent=reduced.matches ? "Next step" : "Play steps";
  }
  steps.forEach((button,index)=>button.addEventListener("click",()=>{stop(); show(index);}));
  play.addEventListener("click",()=>{
    if (reduced.matches) {show((current+1)%steps.length);return;}
    if(auto!==null){stop();return;}
    show(0);
    play.textContent="Pause";
    auto=setInterval(()=>{
      show(current+1);
      if(current===steps.length-1) stop();
    },1380);
  });
  reduced.addEventListener("change",stop);
  stop();
  show(1);
}

function initProxyDemo() {
  const selector=document.querySelector("#proxy-set");
  const bars=document.querySelector("#proxy-bars");
  const detail=document.querySelector("#proxy-detail");
  const values=document.querySelector("#proxy-values");
  const domain=[-1,3.5];
  const proportion=value=>100*(value-domain[0])/(domain[1]-domain[0]);
  const buttons=Array.from({length:5},(_,i)=>{
    const choice=document.createElement("button");
    choice.type="button";
    choice.className="proxy-choice";
    choice.innerHTML='<span class="proxy-score"></span><span class="proxy-track"><span class="proxy-column"></span></span><span>N = '+(i+2)+'</span>';
    choice.addEventListener("click",()=>show(i+2));
    bars.append(choice);
    return choice;
  });
  let points=[];
  let best=0;
  function show(n) {
    buttons.forEach((button,i)=>button.setAttribute("aria-pressed",String(n===i+2)));
    const selected=points[n-2];
    const verdict=n===best ? "This N gives the largest difference." : "The largest difference occurs at N = "+best+".";
    detail.innerHTML="<strong>N = "+n+" · Difference "+selected.difference.toFixed(2)+"</strong><p>Proxy OOD mean μ<sub>N</sub> = "+selected.other.toFixed(2)+"<br>ID mean μ<sub>N</sub> = "+selected.known.toFixed(2)+"</p><p>"+verdict+"</p>";
  }
  function refresh() {
    const proxy=proxyData[selector.value];
    points=proxyCurve(proxyData.id,proxy);
    best=points.reduce((winner,point)=>point.difference>winner.difference ? point:winner).n;
    points.forEach(({n,difference},i)=>{
      const choice=buttons[i], column=choice.querySelector(".proxy-column");
      choice.querySelector(".proxy-score").textContent=difference.toFixed(2);
      choice.classList.toggle("best",n===best);
      choice.setAttribute("aria-label","N = "+n+", difference "+difference.toFixed(2)+(n===best ? ", best":""));
      column.style.bottom=Math.min(proportion(0),proportion(difference))+"%";
      column.style.height=Math.max(1,Math.abs(proportion(0)-proportion(difference)))+"%";
      column.classList.toggle("negative",difference<0);
    });
    values.replaceChildren();
    for (const [name,rows] of [["ID",proxyData.id],["Proxy OOD",proxy]]) {
      const p=document.createElement("p");
      p.textContent=name+"  "+rows.map(row=>"["+row.join(", ")+"]").join("  ");
      values.append(p);
    }
    show(best);
  }
  selector.addEventListener("change",refresh);
  refresh();
}

if (typeof module !== "undefined") Object.assign(module.exports,{proxyCurve,proxyData});
if (typeof document !== "undefined") {
  initWalkthrough();
  initProxyDemo();
}
