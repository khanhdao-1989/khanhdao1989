import test from "node:test";
import assert from "node:assert/strict";
import { decide, targetForDecision, type Snapshot, type Decision } from "./racer.js";
import { sizeAndStops } from "./risk.js";

const snap = (direction: number, width = 0.002): Snapshot => ({
  asset:"BTC", interval:"4h", candles:Array.from({length:60},(_,i)=>{
    const c=100+direction*i*0.16+0.4*Math.sin(i*1.8);
    return {t:i*14_400_000,o:c,h:c*(1+width),l:c*(1-width),c,v:100};
  })
});
const d = (size:number,action:Decision["action"]="long"):Decision => ({size,action,stop:null,take:null,reason:"test"});
test("EMA-RSI directional signals and stop geometry",async()=>{
  const a=await decide(snap(1)); const b=await decide(snap(-1));
  assert.equal(a.action,"long"); assert.equal(b.action,"short");
  assert.ok(a.stop! < a.take! && b.stop! > b.take!);
});
test("base 0.20 and capped strong calm target",()=>{
  const s=snap(1,0.0003);
  const sig={bias:"long" as const, strength:0.5,reason:"test"};
  assert.equal(sizeAndStops(s,sig,"trending").size,0.2);
  assert.ok(sizeAndStops(s,{...sig,strength:0.9},"trending").size > 0.5);
  assert.equal(targetForDecision(d(2)),1);
  assert.equal(targetForDecision(d(2,"short")),-1);
});
test("volatile weak signal may be below 0.10 without minimum",()=>{
  const r=sizeAndStops(snap(1,0.025),{bias:"long",strength:0.4,reason:"test"},"volatile");
  assert.ok(r.size>0 && r.size<0.1); assert.ok(targetForDecision(d(r.size))!<0.1);
});
test("invalid history holds, valid flat exits",async()=>{
  const s=snap(1); s.candles[10].c=NaN;
  assert.equal(targetForDecision(await decide(s),0.3),null);
  assert.equal(targetForDecision(d(0,"flat"),0.3),0);
  assert.equal(targetForDecision(d(NaN),0.3),null);
});
test("same-direction deadband, reversals, reductions from excess",()=>{
  assert.equal(targetForDecision(d(0.07)),0.07);
  assert.equal(targetForDecision(d(0.22),0.2),0.2);
  assert.equal(targetForDecision(d(0.23),0.2),0.23);
  assert.equal(targetForDecision(d(0.2,"short"),0.2),-0.2);
  assert.equal(targetForDecision(d(1),1.01),1);
});
