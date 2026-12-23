"use strict";
const assert = require("node:assert/strict");
const {variants,gap,msp,accepted} = require("./lab.js");
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-10);
const {a,b} = variants.tail;
close(gap(a,3),4.5);
close(gap(b,3),1.5);
close(gap(a,6),6);
close(gap(b,6),6.6);
close(gap([3,-1,7,2],2),4);
close(gap([3,3,3],3),0);
assert.equal(accepted(3.5,3.5),true);
assert.equal(accepted(3.49,3.5),false);
assert.throws(()=>gap(a,1),RangeError);
assert.throws(()=>gap(a,7),RangeError);
assert.throws(()=>gap(a,2.5),RangeError);
for (const pair of Object.values(variants)) {
  for (const vector of [pair.a,pair.b]) {
    const values = [2,3,4,5,6].map(n=>gap(vector,n));
    assert.ok(values.every((value,index)=>index===0 || value>=values[index-1]));
  }
}
for (const n of [2,3,4,5,6]) close(gap(variants.shift.a,n),gap(variants.shift.b,n));
close(msp(variants.shift.a),msp(variants.shift.b));
console.log("Formula, ordering reversal, monotonicity, common shift and threshold tests passed.");

const {proxyData,proxyCurve} = require("./lab.js");
const {evaluateDigits} = require("./results.js");
const {readFileSync} = require("node:fs");
const read = file => readFileSync(require("node:path").join(__dirname,file),"utf8").trim();
const data = JSON.parse(read("digits.js").slice("const digitsRun = ".length,-1));
const csvRows = read("metrics.csv").split(/\r?\n/).slice(1);
assert.equal(csvRows.length,35);
assert.equal(data.runs.length,35);
assert.equal(data.samples.length,1797);
assert.equal(data.train,2297);
assert.ok(data.samples.every(s => /^[0-9a-g]{64}$/.test(s.pixels) && s.z.length===6));
assert.throws(()=>gap([7,Infinity,2],2),RangeError);
for (const [key,best] of [["near",3],["broad",6]]) {
  const curve = proxyCurve(proxyData.id,proxyData[key]);
  assert.equal(curve.reduce((a,b)=>a.difference>b.difference?a:b).n,best);
}
for (const [i,row] of data.runs.entries()) {
  const csv = csvRows[i].split(",");
  row.forEach((x,j)=>assert.equal(x, j===1 ? csv[j] : Number(csv[j])));
  const [seed,method,,cutoff,recall,fpr,auc] = row;
  if (seed!==0) continue;
  const {threshold,groups:{tp,tn,fp,fn}} = evaluateDigits(data.samples,method,95,{gap,msp,accepted});
  close(threshold,cutoff);
  close(100*tp.length/1083,recall);
  close(100*fp.length/714,fpr);
  const ood = tn.concat(fp);
  let count = 0;
  for (const a of tp.concat(fn)) for (const b of ood) {
    count += a.score>b.score ? 1 : a.score===b.score ? .5 : 0;
  }
  close(100*count/(1083*714),auc);
  assert.equal(evaluateDigits(data.samples,method,100,{gap,msp,accepted}).groups.fn.length,0);
}
console.log("Adaptive N, all 35 CSV rows and seven seed 0 ROC calculations passed.");
