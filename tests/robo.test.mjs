/**
 * ロボの 冒険の 検算（画面なし）。
 *
 *   1. ブロック・面・強敵・しくじった わけの ことばが、英語にも 日本語にも 全部 ある
 *   2. 同じ ブロックなら、いつも 同じ 結果に なる（くじ引きが 無い）
 *   3. はじめの ブロックで 1 面は 勝て、2 面からは 組みかえないと 勝てない
 *   4. **ひとことの とおりに 直して いくだけで、5 面とも 勝てる**（その 面までに 出る ブロックと 行の 数で）
 *   5. ぶつからずに 勝つ（星 3 つ）組み方も、どの 面にも ある
 */
import { readFileSync } from "node:fs";
import { decide } from "../src/todo_app_frontend/src/baseball-blocks.mjs";
import { AND_LV, NOT_LAST, PROGRAMS, START, wordKey } from "../src/todo_app_frontend/src/robo-blocks.mjs";
import { HEARTS, STAGES } from "../src/todo_app_frontend/src/robo-stages.mjs";
import { crossing, factsOf, foeTurn, meTurn, newFight, step, together } from "../src/todo_app_frontend/src/robo-engine.mjs";
import { advice } from "../src/todo_app_frontend/src/robo-advice.mjs";
import { roboEn, roboJa } from "../src/todo_app_frontend/src/i18n-robo.js";

let done = 0, bad = 0;
const check = (name, ok, detail = "") => {
  done += 1;
  if (ok) return;
  bad += 1;
  console.log("FAIL  " + name + (detail ? "  — " + detail : ""));
};
const said = key => key in roboEn && key in roboJa;

// --- 1. ことば ---
for (const [k, P] of Object.entries(PROGRAMS)) {
  check("ことば " + k, said("rb_n_" + k));
  for (const list of ["conds", "acts"]) for (const b of P[list]) {
    check("ことば " + wordKey(k, list, b.id), said(wordKey(k, list, b.id)));
    if (k !== "foe") check(`説明 ${k} ${b.id}`, said(`rb_${list === "acts" ? "s" : "d"}_${k}_${b.id}`));
  }
}
for (const s of STAGES) check("面 " + s.id, said("rb_w_" + s.id) && said("rb_f_" + s.foe.id) && said("rb_says_" + s.foe.id));
for (const c of [...PROGRAMS.run.conds, ...PROGRAMS.fight.conds].filter(x => x.id !== "full")) check("ひとこと " + c.id, said("rb_h_" + c.id));
const kinds = [...new Set(STAGES.flatMap(s => s.course))];
for (const kind of kinds) {
  const seen = [factsOf(kind)];
  for (const f of seen) for (const a of PROGRAMS.run.acts) {
    const r = step(f, a.id);
    if (r.why) check(`わけ ${kind} ${a.id}`, said("rb_y_" + r.why), r.why);
    if (r.f && seen.length < 20) seen.push(r.f);
  }
}
for (const name of ["robo-director.js", "robo-view.js", "robo.js"]) {
  const src = readFileSync(new URL("../src/todo_app_frontend/src/" + name, import.meta.url), "utf8");
  for (const [, key] of src.matchAll(/"(rb_\w*[a-z0-9])"/gi)) check(`${name} の ${key}`, said(key));
}
check("冒険の 計算に くじ引きが 無い", !/Math\.random/.test(readFileSync(new URL("../src/todo_app_frontend/src/robo-engine.mjs", import.meta.url), "utf8")));

// --- 1 面ぶんを 走る ---
function play(prog, i) {
  let hearts = HEARTS, last = null, slips = [], bumps = 0;
  const used = { run: new Set(), fight: new Set() };
  for (const kind of STAGES[i].course) {
    const x = crossing(prog.run, kind);
    for (let f = factsOf(kind), n = 0; f && n < 6; n += 1) { const d = decide(prog.run, f); used.run.add(d.act); f = step(f, d.act.do).f; }
    if (!x) continue;
    bumps += 1;
    hearts -= 1;
    last = { ...x, prog: "run", facts: [...(x.facts || [])] };
    slips.push(last);
    if (!hearts) return { win: false, bumps, last, slips, used, log: "run" };
  }
  const g = newFight(STAGES[i].foe, hearts), log = [];
  while (!g.over) {
    foeTurn(g);
    const facts = [...g.facts], r = meTurn(g, prog.fight);
    used.fight.add(r.act);
    log.push(g.pose, r.act.do, g.hp, g.me);
    if (r.me) { bumps += 1; last = { prog: "fight", facts, why: r.why, row: r.row }; }
  }
  if (g.over === "empty") last = { prog: "fight", why: "empty", row: -1, facts: [] };
  return { win: g.over === "win", bumps, last, slips, used, log: log.join() };
}

// --- 2・3. はじめの ブロック ---
STAGES.forEach((s, i) => {
  const a = play(START(), i), b = play(START(), i);
  check(`${s.id}: 2 回 走っても 同じ`, a.log === b.log && a.win === b.win);
  check(`${s.id}: はじめの ブロックで ${i ? "勝てない" : "勝てる"}`, a.win === !i);
});

// --- 4・5. ひとことの とおりに 直す ---
const DO = { run: { pit: "jump", wide: "big", mob: "beam", fly: "slide", box: "beam", tall: "big", low: "slide", zap: "stop" },
  fight: { guard: "punch", rush: "kick", shot: "barrier", air: "kick", charge: "punch", smash: "kick", open: "beam" } };

/** ひとこと 1 つぶん、ブロックを 直す。すなおな こどもの かわり */
function follow(prog, last, tip, used) {
  const rows = prog[last.prog], how = tip.lines.at(-1)[0];
  if (how === "rb_t_gair") { if (rows.length >= PROGRAMS.fight.rows[4]) rows.splice(rows.findIndex((r, i) => i < rows.length - 1 && !used.fight.has(r)), 1); rows.unshift({ if: ["guard", "air"], do: "load" }); return true; }
  if (how === "rb_t_load") return false;
  const own = rows.findIndex(r => r.if?.includes(tip.cond)), good = tip.lines[0][0] === "rb_t_wide" ? "big" : DO[last.prog][tip.cond];
  if (how === "rb_t_last") rows.at(-1).do = good;
  else if (how === "rb_t_act") rows[own].do = good;
  else if (how === "rb_t_up") rows.splice(own - 1, 0, rows.splice(own, 1)[0]);
  else {
    if (how === "rb_t_full") {
      const spare = rows.findIndex((r, i) => i < rows.length - 1 && !used[last.prog].has(r));
      rows.splice(spare < 0 ? 0 : spare, 1);
    }
    rows.unshift({ if: [tip.cond], do: good });
  }
  return true;
}
const prog = START();
STAGES.forEach((s, i) => {
  let tries = 0, r = play(prog, i), first = 0;
  const path = [];
  while (tries < 12 && (!r.win || r.bumps)) {
    if (r.win && !first) first = tries + 1;
    const tip = advice(r.last, prog, i, i, r.slips);
    if (!tip) break;
    // どちらの 棚の 話かは、すすめる 条件で 分かる
    const at = { prog: PROGRAMS.run.conds.some(c => c.id === tip.cond) ? "run" : "fight" };
    path.push(tip.lines.at(-1)[0].slice(5) + ":" + tip.cond);
    if (tip.cond) check(`${s.id}: すすめる ブロックは もう 出て いる`, PROGRAMS[at.prog].conds.find(c => c.id === tip.cond).lv <= i);
    if (!follow(prog, at, tip, r.used)) break;
    tries += 1;
    r = play(prog, i);
  }
  if (r.win && !first) first = tries + 1;
  for (const k of ["run", "fight"]) {
    const P = PROGRAMS[k];
    check(`${s.id}: ${k} は 出て いる ブロックと 行の 数に おさまる`, prog[k].length <= P.rows[i] && prog[k].every((x, n) => P.acts.find(a => a.id === x.do).lv <= i
      && (x.if || []).every(c => P.conds.find(b => b.id === c).lv <= i) && ((x.if || []).length < 2 || i >= AND_LV) && (n < prog[k].length - 1 || !NOT_LAST.includes(x.do))));
  }
  check(`${s.id}: ひとことの とおりに 直すと 勝てる`, first > 0, `${path.join(" ")} / ${JSON.stringify(prog)}`);
  console.log(`      ${s.id}: ${first} 回めで 勝ち、星 3 つは ${r.win && !r.bumps ? tries + 1 + " 回め" : "まだ（" + r.bumps + "）"}  ${path.join(" ")}`);
});

// 途中で 正しく 直した ものを、もう 1 度 直せと 言わない
{
  const was = START(), r = play(was, 0), now = START();
  now.run.unshift({ if: ["box"], do: "beam" });
  check("直した 後は、直した 行の ことを 言わない", advice(r.slips.at(-1), was, 0, 0, r.slips)?.cond === "box" && !advice(r.slips.at(-1), now, 0, 0, r.slips));
}

// 星 3 つ: 3 面までは ひとことだけで 取れる（上の 記録）。4・5 面は、少ない 行に まとめたり 敵の ブロックを 読んだり すると 取れる
const rule = (k, list, last) => [...list.map(c => (Array.isArray(c) ? { if: c[0], do: c[1] } : { if: [c], do: DO[k][c] })), { do: last }];
const best = {
  3: { run: rule("run", ["zap", "fly", "tall", "mob", "box", "low"], "big"), fight: rule("fight", ["guard", "charge", "air", "shot"], "beam") },
  4: { run: rule("run", ["zap", "fly", "tall", "wide", "mob", "box", "pit"], "slide"), fight: rule("fight", [[["guard", "air"], "barrier"], "charge", "air", "shot", [["guard"], "load"], "rush"], "beam") },
};
for (const i of [3, 4]) {
  const r = play(best[i], i), fits = ["run", "fight"].every(k => best[i][k].length <= PROGRAMS[k].rows[i]);
  check(`${STAGES[i].id}: 1 回も ぶつからずに 勝つ 組み方が ある`, r.win && !r.bumps && fits, JSON.stringify([r.win, r.bumps, r.last, r.log]));
}

check("「と」は 同時に 起きる 組だけ", together("fight", "guard", "air") && !together("fight", "rush", "shot") && together("run", "mob", "low") && !together("run", "wide", "tall") && !together("run", "pit", "pit"));

console.log(bad ? `\n${bad} / ${done} 失敗` : `ok    ロボの 冒険 ${done} 項目`);
process.exit(bad ? 1 : 0);
