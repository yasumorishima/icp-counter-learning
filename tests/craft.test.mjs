/**
 * しかけ作り（マイクラ）の 検算。手順どおりに 置いたら ほんとうに つながって いるかと、ことばの ぬけを 見る。
 */
import assert from "node:assert/strict";
import { FIND, SETS, hasDemo, readSave } from "../src/todo_app_frontend/src/craft-sets.mjs";
import { craftEn, craftJa } from "../src/todo_app_frontend/src/i18n-craft.js";

let n = 0;
const ok = (value, why) => { assert.ok(value, why); n += 1; };
const near = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) === 1;
const one = (set, k) => set.parts.filter(p => p.k === k).map(p => p.at);

for (const set of SETS) {
  const parts = set.parts || [], spots = new Set();
  for (const p of parts) {
    ok(p.at[0] >= 0 && p.at[0] < set.size[0] && p.at[1] >= 0 && p.at[1] < set.size[1], `${set.id}: ${p.k} が 地面の 外`);
    ok(!spots.has(p.at.join()), `${set.id}: 同じ 所に 2 つ ${p.at}`);
    spots.add(p.at.join());
    // 上に のる ものは、下が 先に 置いて ある
    if (p.at[2]) ok(parts.some(q => q.s < p.s && q.at[0] === p.at[0] && q.at[1] === p.at[1] && q.at[2] === p.at[2] - 1), `${set.id}: ${p.k} の 下が ない`);
    if (p.s) ok(set.steps[p.s - 1].use === p.k, `${set.id}: 手順 ${p.s} で 使う ものと 絵が ちがう`);
  }
  // 使う ものの 数と、置く 数が 同じ
  for (const [k, count] of set.items || []) ok(one(set, k).length === count, `${set.id}: ${k} の 数`);
  const keys = [`cr_${set.id}`, ...set.steps.map((_, i) => `cr_${set.id}_${i + 1}`)];
  if (hasDemo(set)) keys.push(...["what", "if", "then", "q1", "q2", "q3", "think", "more"].map(x => `cr_${set.id}_${x}`), ...["", "Go"].map(x => `cr_${set.act}${x}`));
  if (["walk", "burst", "rise"].includes(set.act)) keys.push(`cr_${set.act}End`);
  for (const step of set.steps) {
    if (step.use) keys.push(`cr_i_${step.use}`, ...(FIND.includes(step.use) ? [`cr_f_${step.use}`] : []));
    if (step.cmd) { ok(!/ {2}|^ | $/.test(step.cmd), "命令の スペース"); if (step.cmd.startsWith("cr_")) keys.push(step.cmd); }
  }
  for (const key of keys) ok(craftJa[key] && craftEn[key], `ことばが ない ${key}`);
  ok(!craftJa[`cr_${set.id}_${set.steps.length + 1}`], `${set.id}: 出ない 手順の ことばが のこって いる`);
}

const by = id => SETS.find(s => s.id === id);
for (const plate of one(by("door"), "plate")) ok(near(plate, one(by("door"), "door")[0]), "感圧板が ドアの となりに ない");
// ランプ → 粉 3 つ → レバーが、まっすぐ すき間なく ならぶ
const line = [...one(by("lamp"), "lamp"), ...one(by("lamp"), "dust"), ...one(by("lamp"), "lever")];
line.slice(1).forEach((at, i) => ok(near(at, line[i]) && at[1] === line[0][1], "ランプの 線が 切れて いる"));
for (const [id, k] of [["fire", "shoot"], ["block", "cmd"]]) ok(near(one(by(id), k)[0], one(by(id), "stone")[0]), `${id}: 石が となりに ない`);

for (const bad of ["", "x", "null", "[]", '{"at":99}', '{"at":-1,"steps":[99,-1,"a"],"done":1}']) {
  const s = readSave(bad);
  ok(s.at === 0 && s.steps.every(x => x === 0) && s.done.length === SETS.length && !s.done.some(Boolean), "こわれた 記録 " + bad);
}
ok(readSave('{"at":2,"steps":[0,1,3,0,0,8],"done":[true]}').steps.join() === "0,1,3,0,0,8", "記録を 読む");
console.log(`ok    ${n} 項目`);
