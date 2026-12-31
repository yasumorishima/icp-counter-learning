/**
 * しかけ作り（マイクラ）の 検算。手順どおりに 置いたら ほんとうに つながって いるかと、ことばの ぬけを 見る。
 */
import assert from "node:assert/strict";
import { FIND, GROUPS, ORDER, SETS, hasDemo, readSave } from "../src/todo_app_frontend/src/craft-sets.mjs";
import { craftEn, craftJa } from "../src/todo_app_frontend/src/i18n-craft.js";

let n = 0;
const ok = (value, why) => { assert.ok(value, why); n += 1; };
const near = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) === 1;
const one = (set, k) => set.parts.filter(p => p.k === k).map(p => p.at);

/** 付いて いる ブロックの 場所 */
const root = ({ at: [x, y, z], side }) => (side === "x" ? [x - 1, y, z] : side === "y" ? [x, y - 1, z] : [x, y, z - 1]).join();

for (const set of SETS) {
  const parts = set.parts || [], spots = new Set();
  for (const p of parts) {
    ok(p.at[0] >= 0 && p.at[0] < set.size[0] && p.at[1] >= 0 && p.at[1] < set.size[1], `${set.id}: ${p.k} が 地面の 外`);
    // 取りのぞいた あとの 所と、上に のせる トロッコは べつ
    ok(p.on ? spots.has(p.at.join()) : !spots.has(p.at.join()) || parts.some(q => q.until === p.s && q.at.join() === p.at.join()), `${set.id}: 同じ 所に 2 つ ${p.at}`);
    spots.add(p.at.join());
    // 上に のる ものは、下が 先に 置いて ある
    if (p.side) ok(parts.some(q => q.s < p.s && q.at.join() === root(p)), `${set.id}: ${p.k} を 付ける 石が ない`);
    else if (p.at[2] && !p.only) ok(parts.some(q => (q.s < p.s || q.s === p.s && q.k === p.k) && q.at[0] === p.at[0] && q.at[1] === p.at[1] && q.at[2] === p.at[2] - 1), `${set.id}: ${p.k} の 下が ない`);
    if (p.s) ok(set.steps[p.s - 1].use === p.k, `${set.id}: 手順 ${p.s} で 使う ものと 絵が ちがう`);
  }
  // 使う ものの 数と、置く 数が 同じ
  for (const [k, count] of set.items || []) ok(one(set, k).length === count, `${set.id}: ${k} の 数`);
  const keys = [`cr_${set.id}`, ...set.steps.map((_, i) => `cr_${set.id}_${i + 1}`)];
  if (hasDemo(set)) keys.push(...["what", "if", "then", "q1", "q2", "q3", "think", "more"].map(x => `cr_${set.id}_${x}`), ...(["film", "flip"].includes(set.act) ? ["play", "go", "end"].map(x => `cr_${set.id}_${x}`) : ["", "Go"].map(x => `cr_${set.act}${x}`)));
  if (["walk", "burst", "rise"].includes(set.act)) keys.push(`cr_${set.act}End`);
  if (set.more) ok(!/ {2}|^ | $/.test(set.more), "命令の スペース");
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


// ---- 置いた ものを 本当に 動かして みる。きまりは 統合版の Wiki に ある ものだけ（craft-sets.mjs の はじめ）----
const SOLID = ["stone", "lamp", "note", "target", "oven"], INPUT = ["lever", "button", "trap", "target", "sensor"], SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const add = (a, b) => a.map((v, i) => v + b[i]), AIM = { x: [1, 0, 0], y: [0, 1, 0], "-y": [0, -1, 0] };
/** parts を 置いた 所で、input（いま はたらいて いる スイッチ）を 入れて time 回 すすめる。はたらいた ものを 1 回ごとに 返す */
function run(set, inputAt, time) {
  const parts = set.parts.filter(p => !p.only && !p.until && !p.on), at = new Map(parts.map(p => [p.at.join(), p]));
  const wait = set.steps.some(s => s.mark === "rep") ? 4 : 1, torch = new Map(), rep = new Map(), line = new Map();
  for (const p of parts) { if (p.k === "torch") torch.set(p, true); if (p.k === "rep") { rep.set(p, false); line.set(p, Array(wait).fill(false)); } }
  const log = [];
  for (let t = 0; t < time; t += 1) {
    const input = inputAt(t), live = p => p && (INPUT.includes(p.k) && input.has(p) || torch.get(p) === true);
    const feeds = (p, spot) => live(p) && !(p.k === "torch" && root(p) === spot);
    const strong = new Set(), weak = new Set(), dust = new Set();
    for (const p of parts) {
      if (["lever", "button"].includes(p.k) && input.has(p)) strong.add(root(p));
      if (p.k === "torch" && torch.get(p)) strong.add(add(p.at, [0, 0, 1]).join());
      if (p.k === "rep" && rep.get(p)) strong.add(add(p.at, AIM[p.dir]).join());
    }
    for (const spot of strong) if (!SOLID.includes(at.get(spot)?.k)) strong.delete(spot);
    const aimed = spot => parts.some(p => p.k === "rep" && rep.get(p) && add(p.at, AIM[p.dir]).join() === spot);
    const joins = (p, d) => { const q = at.get(add(p.at, d).join()); return q && (["dust", "lever", "button", "torch", "trap", "target"].includes(q.k) || q.k === "rep" && Math.abs(AIM[q.dir][0]) === Math.abs(d[0])); };
    for (let again = true; again;) {
      again = false;
      for (const p of parts.filter(q => q.k === "dust" && !dust.has(q.at.join()))) {
        if (aimed(p.at.join()) || SIDES.some(d => { const spot = add(p.at, d).join(); return feeds(at.get(spot), p.at.join()) || strong.has(spot) || dust.has(spot); })) { dust.add(p.at.join()); again = true; }
      }
    }
    for (const p of parts.filter(q => dust.has(q.at.join()))) {
      weak.add(add(p.at, [0, 0, -1]).join());
      // 粉が 力を 向けるのは、まっすぐ つながって きた 先だけ
      for (const d of SIDES.slice(0, 4)) if (joins(p, d.map(v => -v)) && !joins(p, [d[1], d[0], 0]) && !joins(p, [-d[1], -d[0], 0])) weak.add(add(p.at, d).join() + "!");
    }
    const powered = spot => SOLID.includes(at.get(spot)?.k) && (strong.has(spot) || weak.has(spot) || weak.has(spot + "!"));
    const works = p => aimed(p.at.join()) || weak.has(p.at.join() + "!") || SIDES.some(d => { const spot = add(p.at, d).join(); return feeds(at.get(spot), p.at.join()) || powered(spot); }) || powered(p.at.join());
    log.push(new Set(parts.filter(p => (["lamp", "note", "piston", "sticky", "gold", "door", "shoot", "cmd"].includes(p.k) && works(p)) || (p.k === "torch" && torch.get(p)))));
    for (const p of parts) {
      if (p.k === "rep") {
        const back = add(p.at, AIM[p.dir].map(v => -v)).join(), q = at.get(back), queue = line.get(p);
        queue.push(feeds(q, p.at.join()) || powered(back) || dust.has(back) || q?.k === "rep" && rep.get(q) && add(q.at, AIM[q.dir]).join() === p.at.join());
        queue.shift();
      }
    }
    const nextTorch = [...torch.keys()].map(p => [p, !powered(root(p))]);
    for (const [p, v] of nextTorch) torch.set(p, v);
    for (const p of rep.keys()) rep.set(p, line.get(p)[0]);
  }
  return log;
}
const kinds = (log, list) => [...log].filter(p => list.includes(p.k));
const named = (set, state) => new Set(set.parts.filter(p => INPUT.includes(p.k) && (state.lit?.includes(p.n) || p.k === "sensor" && state.night)));
const always = list => () => list;
// 絵で 光る ものと、計算で はたらく ものが 同じ（ひと足ずつ すすむ もの・くり返す ものは 下で）
for (const id of ["night", "target", "trap", "jump", "train", "hide", "chime", "not", "both", "farm"]) {
  const set = by(id);
  for (const state of [set.rest || {}, ...(set.film || []).map(f => f[1]), ...(set.flip ? [set.flip] : [])]) {
    const got = run(set, always(named(set, state)), 40).at(-1);
    for (const p of set.parts.filter(q => ["lamp", "note", "gold", "torch"].includes(q.k))) ok(got.has(p) === !!state.lit?.includes(p.n), `${id}: ${p.n} の 絵と 計算が ちがう`);
    // ピストンは、ボタンや レバーが はたらいて いる ときだけ のびる
    for (const p of kinds(new Set(set.parts), ["piston", "sticky"])) ok(got.has(p) === named(set, state).size > 0, `${id}: ピストン`);
  }
}
for (const [id, k, out] of [["lamp", "lever", "lamp"], ["fire", "button", "shoot"], ["block", "button", "cmd"], ["door", null, "door"]]) {
  if (k) for (const on of [true, false]) ok(run(by(id), always(new Set(on ? by(id).parts.filter(p => p.k === k) : [])), 9).at(-1).has(by(id).parts.find(p => p.k === out)) === on, `${id}: 動かない`);
}
// 1 つずつ 順番に、0.4 秒ずつ おくれて はたらく。ボタンは 1 秒で もどる
for (const [id, k, input, held] of [["song", "note", "button", 10], ["flow", "lamp", "lever", 99]]) {
  const set = by(id), on = new Set(set.parts.filter(p => p.k === input)), log = run(set, t => (t < held ? on : new Set()), 40);
  const first = set.parts.filter(p => p.k === k).map(p => log.findIndex(got => got.has(p)));
  ok(first.every((t, i) => t > 0 && (!i || t - first[i - 1] === 4)), `${id}: 順番に ならない ${first}`);
}
// くり返し: 止めて いる 間は 消えたまま。もどすと 点く・消えるを くり返し、0.5 秒より 速く ならない（まぶしい 点めつに しない）
{
  const set = by("loop"), lamp = set.parts.find(p => p.k === "lamp"), on = new Set(set.parts.filter(p => p.k === "lever"));
  const log = run(set, t => (t < 30 ? on : new Set()), 230).map(got => got.has(lamp));
  ok(!log.slice(10, 30).some(Boolean), "loop: 止まらない");
  const turns = log.map((v, i) => (i > 30 && v !== log[i - 1] ? i : 0)).filter(Boolean), gaps = turns.slice(1).map((v, i) => v - turns[i]);
  ok(gaps.length > 10 && gaps.every(g => g >= 5), `loop: ${gaps}`);
}
// カウントダウン: ボタンは オレンジだけを 動かし、矢印の 先が 次の 緑。待つ 長さは 手順の 文・絵の 動きと 同じ（20 で 1 秒、絵は 1 こま 60ms）
{
  const set = by("year"), cmds = set.parts.filter(p => ["cmd", "chain"].includes(p.k)), on = new Set(set.parts.filter(p => p.k === "button"));
  ok([...run(set, always(on), 9).at(-1)].map(p => p.n).join() === "c1" && run(set, always(new Set()), 9).at(-1).size === 0, "year: ボタンで オレンジだけが 動く");
  cmds.slice(1).forEach((p, i) => ok(p.k === "chain" && add(cmds[i].at, AIM[cmds[i].dir]).join() === p.at.join(), `year: ${p.n} が 矢印の 先に ない`));
  const typed = set.steps.map((s, i) => ({ ...s, i: i + 1 })).filter(s => s.mark);
  ok(typed.map(s => s.mark).join() === cmds.map(p => p.n).join(), "year: 打つ 順番");
  for (const s of typed.slice(1)) for (const words of [craftJa, craftEn]) ok(words[`cr_year_${s.i}`].includes("20") === (cmds.find(p => p.n === s.mark).wait === 20), `year: ${s.mark} の 遅延の 文`);
  let ticks = 0;
  for (const p of cmds.slice(0, 4)) {
    ticks += p.wait || 0;
    let from = 0;
    for (const [long, state] of set.film) { if (state.lit?.includes(p.n)) break; from += long; }
    ok(Math.abs(from * 60 - ticks * 50) <= 100, `year: ${p.n} の 絵の 時間`);
  }
  ok(ticks === 60, "year: 押してから 3 秒で お祝い（23 時 59 分 57 秒に 押す）");
}
// 線を 1 つ ぬくと 動かない（計算が 何でも「動く」と 言って いないか）
for (const [id, k] of [["not", "torch"], ["both", "dust"], ["flow", "rep"], ["hide", "lever"], ["night", "sensor"]]) {
  const set = by(id), cut = { ...set, parts: set.parts.filter(p => p !== set.parts.find(q => q.k === k)) }, state = id === "both" ? set.film[0][1] : set.film ? set.film.at(-1)[1] : id === "not" ? set.rest : set.flip;
  const want = p => state.lit?.includes(p.n), out = run(cut, always(named(cut, state)), 60).at(-1);
  ok(cut.parts.some(p => ["lamp", "sticky"].includes(p.k) && out.has(p) !== (p.k === "sticky" ? true : !!want(p))), `${id}: ${k} が 無くても 動く ことに なって いる`);
}
// ホッパーの 口の 先に 箱・かまど。サトウキビの となりに 水、ピストンの 先が 2 段目
ok(one(by("keep"), "hopper")[0][0] - 1 === one(by("keep"), "chest")[0][0] && near(one(by("keep"), "hopper")[0], one(by("keep"), "chest")[0]), "keep: 口の 先に 箱が ない");
ok(add(one(by("cook"), "hopper")[0], [0, 0, -1]).join() === one(by("cook"), "oven")[0].join(), "cook: 口の 先に かまどが ない");
ok(near(one(by("farm"), "cane")[0], one(by("farm"), "water")[0]) && add(one(by("farm"), "piston")[0], [1, 0, -1]).join() === one(by("farm"), "cane")[0].join(), "farm: ピストンか 水の 場所");
// トロッコは、パワードレールの 後ろの 石と 反対へ。レールが つながって いる
const track = [...one(by("train"), "stone"), ...one(by("train"), "gold"), ...one(by("train"), "rail")];
ok(track.every((at, i) => at[0] === i && at[1] === 1), "train: レールが 切れて いる");

// 選ぶ まとまりに、ぜんぶの しかけが 1 回ずつ 入って いる
ok(ORDER.length === SETS.length && new Set(ORDER).size === SETS.length && !ORDER.includes(-1), "まとまりに ぬけ");
for (const g of GROUPS) ok(craftJa[`cr_g_${g.id}`] && craftEn[`cr_g_${g.id}`] && g.sets.length >= 2 && g.sets.length <= 6, g.id);
// 記録は 番号で のこる。前から ある 6 つの 場所を 動かさない
ok(SETS.slice(0, 6).map(s => s.id).join() === "prep,door,lamp,fire,word,block", "前の 記録の 番号が ずれる");

for (const bad of ["", "x", "null", "[]", '{"at":99}', '{"at":-1,"steps":[99,-1,"a"],"done":1}']) {
  const s = readSave(bad);
  ok(s.at === 0 && s.steps.every(x => x === 0) && s.done.length === SETS.length && !s.done.some(Boolean), "こわれた 記録 " + bad);
}
ok(readSave('{"at":2,"steps":[0,1,3,0,0,8],"done":[true]}').steps.slice(0, 6).join() === "0,1,3,0,0,8", "記録を 読む");
console.log(`ok    ${n} 項目`);
