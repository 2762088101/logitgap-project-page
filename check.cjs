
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


