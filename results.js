"use strict";

function evaluateDigits(samples, method, target, scoring) {
  const scored = samples.map(sample => {
    const z = sample.z;
    const score = method === "MaxLogit" ? Math.max(...z) :
      method === "MSP" ? scoring.msp(z) : scoring.gap(z, Number(method.slice(3)));
    return {...sample, score};
  });
  const known = scored.filter(s => s.y < 6).map(s => s.score).sort((a,b) => a-b);
  const threshold = known[Math.floor(known.length * (100-target) / 100)];
  const groups = {tp:[], tn:[], fp:[], fn:[]};
  for (const sample of scored) {
    const pass = scoring.accepted(sample.score, threshold);
    const group = sample.y < 6 ? (pass ? "tp" : "fn") : (pass ? "fp" : "tn");
    groups[group].push(sample);
  }
  return {groups, threshold};
}

function initResults(data) {
  const el = id => document.getElementById(id);
  const mean = a => a.reduce((x,y) => x+y, 0) / a.length;
  const pct = (n,total) => (100*n/total).toFixed(2) + "%";
  const methods = ["Gap2","Gap3","Gap4","Gap5","Gap6","MSP","MaxLogit"];
  const rows = methods.map(method => {
    const runs = data.runs.filter(row => row[1] === method);
    const rates = runs.map(row => row[5]);
    const avg = mean(rates);
    const sd = Math.sqrt(rates.reduce((s,r) => s+(r-avg)**2,0)/(rates.length-1));
    const label = method.startsWith("Gap") ? "Gap N = " + method.slice(3) :
      method === "MSP" ? "Max softmax" : method;
    return {label, avg, sd, auc:mean(runs.map(row => row[6])), baseline:!method.startsWith("Gap")};
  });

  function bar(label, value, baseline, sd=0, limit=100) {
    const width = x => 100*x/limit + "%";
    const whisker = sd ? '<i style="left:'+width(value-sd)+';width:'+width(2*sd)+'"></i>' : "";
    return '<div class="bar-row'+(baseline ? ' baseline' : '')+'"><span>'+label+'</span>'+
      '<div class="track" aria-hidden="true"><b style="width:'+width(value)+'"></b>'+whisker+
      '</div><strong>'+value.toFixed(2)+'%</strong></div>';
  }
  el("run-bars").innerHTML = rows.map(r => bar(r.label,r.avg,r.baseline,r.sd,60)).join("") +
    '<div class="bar-row"><span></span><div class="ticks"><span>0</span><span>20</span><span>40</span><span>60%</span></div></div>';
  el("all-metrics").innerHTML = '<table><thead><tr><th>Score</th><th>FPR95 ± SD</th><th>AUROC</th></tr></thead><tbody>'+
    rows.map(r => '<tr><th scope="row">'+r.label+'</th><td>'+r.avg.toFixed(2)+' ± '+r.sd.toFixed(2)+
      '%</td><td>'+r.auc.toFixed(2)+'%</td></tr>').join("")+'</tbody></table>';

  let result, index = 0;
  function inspect() {
    const list = result.groups[el("outcome").value];
    el("next-digit").disabled = list.length < 2;
    const host = el("example");
    if (!list.length) {
      host.textContent = "No examples match this outcome at the current recall target.";
      return;
    }
    const {y, z, pixels, score} = list[index];
    const prediction = z.indexOf(Math.max(...z));
    const pass = accepted(score,result.threshold);
    const precision = Math.abs(score-result.threshold) < .001 ? 6 : 3;
    host.innerHTML = '<canvas width="8" height="8" role="img" aria-label="Handwritten '+y+'"></canvas>'+
      '<div><small>Example '+(index+1)+' of '+list.length+'</small><h4>True digit '+y+' · Model choice '+prediction+
      '</h4><p>Score '+score.toFixed(precision)+(pass ? ' ≥ ' : ' &lt; ')+result.threshold.toFixed(precision)+
      ' cutoff</p><strong>'+(pass ? "Accepted as ID" : "Rejected as OOD")+'</strong></div>'+
      '<div class="logits">Logits for classes 0–5<br>['+z.map(x=>x.toFixed(2)).join(", ")+']</div>';
    const ctx = host.querySelector("canvas").getContext("2d");
    [...pixels].forEach((c,i) => {
      const v = Math.round(255*parseInt(c,17)/16);
      ctx.fillStyle = "rgb("+v+","+v+","+v+")";
      ctx.fillRect(i%8,Math.floor(i/8),1,1);
    });
  }
  function refresh() {
    const target = Number(el("recall").value);
    el("target").value = target+"%";
    result = evaluateDigits(data.samples,el("rule").value,target,{gap,msp,accepted});
    const {tp,tn,fp,fn} = result.groups;
    const metric = (label,ok,total) => '<div>'+label+'<strong>'+pct(ok,total)+'</strong>'+ok+' of '+total+'</div>';
    el("readout").innerHTML = metric("ID retained",tp.length,tp.length+fn.length) +
      metric("OOD accepted",fp.length,fp.length+tn.length);
    el("digit-bars").innerHTML = '<h4>False accepts by unseen digit</h4>' + [6,7,8,9].map(y => {
      const count = fp.filter(d => d.y===y).length;
      const total = count + tn.filter(d => d.y===y).length;
      return bar("Digit " + y, 100*count/total, true);
    }).join("");
    index = 0;
    inspect();
  }
  el("next-digit").addEventListener("click", () => {
    index = (index+1)%result.groups[el("outcome").value].length;
    inspect();
  });
  el("outcome").addEventListener("change", () => {index=0; inspect();});
  el("rule").addEventListener("change",refresh);
  el("recall").addEventListener("input",refresh);
  refresh();
}

if (typeof module !== "undefined") module.exports = {evaluateDigits};
if (typeof document !== "undefined") initResults(digitsRun);
