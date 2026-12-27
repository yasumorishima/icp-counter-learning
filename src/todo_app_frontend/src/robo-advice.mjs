/**
 * ロボの 冒険で しくじった ときの ひとこと。わけと 直し方を、辞書の [キー, …] の 並びで 返す（文に する のは 画面の 側）
 */
import { PROGRAMS, wordKey } from "./robo-blocks.mjs";
import { crossing, foeTurn, meTurn, newFight } from "./robo-engine.mjs";
import { STAGES } from "./robo-stages.mjs";

/** 敵の かまえごとの、いちばん よい 手 */
const BEST = { guard: ["punch"], rush: ["kick"], shot: ["barrier"], air: ["kick"], charge: ["punch"], smash: ["kick"], open: ["beam"], gair: ["load", "barrier"] };
/** 何から 先に 直すか */
const RUN = ["zap", "fly", "tall", "wide", "mob", "box", "low", "pit"], FIGHT = ["smash", "charge", "guard", "air", "shot", "rush", "open"];

/** その 条件の 行が 無い（add）・動きが ちがう（act）・上の 行に 先を こされた（up） */
function fix(rows, facts, conds) {
  const cond = conds.find(c => facts.includes(c));
  if (!cond) return null;
  const own = rows.findIndex(r => r.if?.includes(cond) && r.if.every(c => facts.includes(c)));
  const ran = rows.findIndex(r => !r.if || r.if.every(c => facts.includes(c)));
  return { cond, how: own < 0 ? "add" : own === ran ? "act" : "up" };
}

/** 同じ ブロックで もう 1 度 戦って、いちばん 損を した かまえを さがす */
function worst(prog, stage, why) {
  const g = newFight(STAGES[stage].foe), lost = {}, good = new Set();
  while (!g.over) {
    const facts = [...foeTurn(g).facts], r = meTurn(g, prog.fight), pose = g.pose;
    const loss = r.me * 3 + (why === "empty" && !r.foe ? 1 : 0);
    if (BEST[pose].includes(r.act.do)) good.add(pose);
    else if (loss) (lost[pose] ??= { n: 0, facts }).n += loss;
  }
  // 大技は、力を ためて いる 間に 止めるのが いちばん
  if (lost.smash && !good.has("charge")) (lost.charge ??= { n: 0, facts: ["charge"] }).n += lost.smash.n + 1;
  if ((lost.smash || why === "empty") && !good.has("charge") && lost.charge) lost.charge.n += 99;
  return Object.entries(lost).sort((a, b) => b[1].n - a[1].n)[0];
}

/** ハートが 全部 ある まま 着いたら 勝てる 戦い方か */
function wins(rows, stage) {
  const g = newFight(STAGES[stage].foe);
  while (!g.over) { foeTurn(g); meTurn(g, rows); }
  return g.over === "win";
}

/**
 * last = 最後に しくじった こと、slips = 走りで しくじった こと 全部（robo-director）。
 * **いまの ブロックで まだ しくじる ことだけ**を 言う（途中で 直した ところを、もう 1 度 直せと 言わない）。
 * 走りの しくじりだけで 負けた ときは、戦いでは なく 走りの ほうを 言う。返す cond は、つぎに 足す 行の 条件の おすすめ
 */
export function advice(last, prog, lv, stage, slips = []) {
  const left = [...slips].reverse().find(x => crossing(prog.run, x.facts));
  const run = left ? one(left, prog, lv, stage) : null;
  if (last?.prog !== "fight") return run;
  // 元気な まま 着けば 勝てる 戦い方なら、走りの 直しが 先
  return (run && wins(prog.fight, stage) ? run : one(last, prog, lv, stage)) || run;
}

/** いま 当たった ことだけに ついて 言う（まだ 戦って いる 途中。まとめの ひとことは advice） */
export const adviceNow = (last, prog, lv, stage) => one(last, prog, lv, stage, true);

function one(last, prog, lv, stage, now = false) {
  if (!last) return null;
  const P = PROGRAMS[last.prog], rows = prog[last.prog];
  let facts = last.facts, conds = RUN;
  if (last.prog === "fight" && now) {
    facts = facts.filter(c => c !== "full");
    conds = FIGHT;
  } else if (last.prog === "fight") {
    const w = worst(prog, stage, last.why);
    if (!w) return lv >= 4 && last.why === "empty" ? { cond: "open", lines: [["rb_t_load"]] } : null;
    if (w[0] === "gair" && lv >= 4) return { cond: "guard", lines: [["rb_h_gair"], ["rb_t_gair"]] };
    facts = w[1].facts.filter(c => c !== "full");
    conds = FIGHT;
  }
  const x = fix(rows, facts, conds.filter(c => P.conds.find(b => b.id === c).lv <= lv));
  if (!x) return null;
  let how = x.how;
  if (how === "add" && rows.length >= P.rows[lv]) {
    // 行が 足りない ときは、1 つの 行で 2 つを 受けもつ
    const pit = rows.find(r => r.if?.length === 1 && r.if[0] === "pit");
    if (x.cond === "wide" && pit && pit.do !== "big") return { cond: "pit", lines: [["rb_t_wide"], ["rb_t_act", { key: wordKey("run", "conds", "pit") }]] };
    how = last.prog === "run" && rows.at(-1).do === "run" && x.cond !== "zap" ? "last" : "full";
  }
  const hint = facts.includes("box") && facts.includes("low") ? "rb_h_boxlow" : "rb_h_" + x.cond;
  return { cond: x.cond, lines: [...(x.how === "up" ? [] : [[hint]]), ["rb_t_" + how, { key: wordKey(last.prog, "conds", x.cond) }]] };
}
