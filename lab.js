
"use strict";
const variants = {
  tail: {
    a: [8, 4, 3, 2, 1, 0], b: [8, 7, 6, 1, -2, -5],
    lesson: "当 N = 3，A 得 4.5，B 得 1.5。放到 N = 6，B 的极低尾部把它抬到 6.6，超过 A 的 6.0。用固定示意阈值比较时，增大 N 也可能让更多输入被接受。",
  },
  flat: {
    a: [8, 4, 3, 2, 1, 0], b: [8, 7, 6, 5, 4, 3],
    lesson: "两组最大 logit 都是 8。A 的第二名离最大值更远，且在每个 N 下都有更大的 LogitGap。",
  },
  shift: {
    a: [8, 4, 3, 2, 1, 0], b: [10, 6, 5, 4, 3, 2],
    lesson: "B 的每个 logit 都比 A 高 2。最大 logit 随之移动，LogitGap 与最大 Softmax 概率在所有 N 下保持原值。",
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
    el("rank-chart").innerHTML = svg(inner, "样本 A 与 B 的排序 logits，当前仅保留前 " + n + " 项");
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
    el("score-chart").innerHTML = svg(inner, "样本 A 与 B 的分数随 N 变化，接受阈值为 " + threshold);
  }

  function showSample(prefix, logits, n, threshold) {
    const r = sorted(logits);
    const mean = r.slice(1,n).reduce((sum, value)=>sum+value,0)/(n-1);
    const score = gap(r,n);
    const passes = accepted(score, threshold);
    const state = el(prefix + "-label");
    state.className = passes ? "accept" : "reject";
    state.textContent = passes ? "接受 · 判为 ID" : "拒绝 · 标记 OOD";
    el(prefix + "-arith").textContent = numbers(r[0]) + " − " + numbers(mean) + " = " + numbers(score);
    el(prefix + "-aux").textContent = "最大 logit " + r[0].toFixed(1) + "　最大 Softmax " + (100*msp(r)).toFixed(1) + "%";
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
    play.textContent = "播放 N 变化";
  }
  scenario.addEventListener("change", () => {stopPlayback(); render();});
  nRange.addEventListener("input", () => {stopPlayback(); render();});
  cutRange.addEventListener("input", render);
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
    play.textContent = "暂停";
    timer = window.setInterval(() => {
      nRange.value = String(Number(nRange.value) + 1);
      render();
      if (Number(nRange.value) === end) stopPlayback();
    }, 690);
  });
  render();
}

if (typeof document !== "undefined") initLab();

