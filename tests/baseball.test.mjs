/**
 * ブロック野球の 検算（画面なし）。
 *
 *   1. ブロック・チーム・説明の ことばが、英語にも 日本語にも 全部 ある
 *   2. どの 相手との 試合も 最後まで 進み、野球の きまりが くずれない（アウト・点・塁・打順）
 *      どの 作戦も、必ず 成功する ことは ない
 *   3. 同じ 種（seed）なら 同じ 試合に なる
 *   4. ブロックを 直すと 強く なる。はじめの ブロックでは 上の 相手に 勝てず、直せば 勝てる
 */
import { PROGRAMS, START, decide, wordKey } from "../src/todo_app_frontend/src/baseball-blocks.mjs";
import { HOME, TEAMS } from "../src/todo_app_frontend/src/baseball-teams.mjs";
import { createGame } from "../src/todo_app_frontend/src/baseball-engine.mjs";
import { advice } from "../src/todo_app_frontend/src/baseball-advice.mjs";
import { baseballEn, baseballJa } from "../src/todo_app_frontend/src/i18n-baseball.js";

let done = 0, bad = 0;
const check = (name, ok, detail = "") => {
  done += 1;
  if (ok) return;
  bad += 1;
  console.log("FAIL  " + name + (detail ? "  — " + detail : ""));
};
const said = key => key in baseballEn && key in baseballJa;

// --- 1. ことば ---
for (const [k, P] of Object.entries(PROGRAMS)) {
check("ことば " + k, said("bb_n_" + k));
  for (const list of ["conds", "acts", "places"]) for (const b of P[list] || []) {
    check("ことば " + wordKey(k, list, b.id), said(wordKey(k, list, b.id)));
    check(`説明 ${k} ${list} ${b.id}`, said(list === "acts" ? `bb_s_${k}_${b.id}` : list === "places" ? "bb_dp_" + b.id : "bb_d_" + (k === "bat" || k === "pitch" ? "" : k + "_") + b.id));
  }
}
for (const team of [HOME, ...TEAMS]) {
check("チーム " + team.id, said("bb_t_" + team.id) && said("bb_ts_" + team.id) && (team === HOME || said("bb_says_" + team.id)));
check("選手 9 人 " + team.id, team.players.length === 9 && team.players.every(p => said(p.name[0])));
}

// --- ブロックの 形（相手の ものも、こどもが 組める 部品だけで できて いる） ---
for (const [who, src] of [["はじめ", START()], ...TEAMS.map(x => [x.id, x])]) for (const [k, P] of Object.entries(PROGRAMS)) {
  const rows = src[k], has = (list, id) => P[list].some(b => b.id === id);
  check(`${who} ${k} の 形`, rows.length > 0 && !rows.at(-1).if && rows.every((r, i) =>
    has("acts", r.do) && (!P.places || has("places", r.to)) && (i === rows.length - 1 || r.if.every(c => has("conds", c)))));
}
const pick = decide([{ if: ["a", "b"], do: 1 }, { if: ["a"], do: 2 }, { do: 3 }], new Set(["a"]));
check("上から 見て、はじめに 合った 行を 使う", pick.row === 1 && pick.trace.join() === "no,yes");

// --- 2. きまり ---
/** 1 試合。みだれが あれば それを 返す */
function run(prog, foe, seed, look = false) {
  const g = createGame({ away: { ...HOME, ...prog }, home: foe, seed });
  const wrong = [];
  let pitches = 0;
  while (!g.over && pitches < 3000) {
    const order = g.order.slice(), score = g.score.slice(), r = g.pitch();
    pitches += 1;
    if (!look) continue;
    if (g.outs > 2 && !g.over) wrong.push("3 アウトで 代わらない");
    if (r.outsBefore + r.outs > 3) wrong.push("1 回に 4 アウト");
    if (g.balls > 3 || g.strikes > 2) wrong.push("数えまちがい");
    if (g.score[r.half] - score[r.half] !== r.runs || g.score[1 - r.half] !== score[1 - r.half]) wrong.push("点が 合わない");
    if (r.runs > 4) wrong.push("1 球で 5 点");
    if (g.order[r.half] - order[r.half] !== (r.play || r.end ? 1 : 0)) wrong.push("打順が とぶ");
    const on = g.bases.filter(Boolean);
    if (new Set(on).size !== on.length) wrong.push("同じ 人が 2 つの 塁に いる");
    if (r.play && ![r.play.tEnd, r.play.t ?? 0, ...r.play.path.flat()].every(Number.isFinite)) wrong.push("球の 道が こわれて いる");
  }
  if (!g.over) wrong.push("終わらない");
  if (g.line.some((l, i) => l.reduce((a, b) => a + (b || 0), 0) !== g.score[i])) wrong.push("回ごとの 点の 合計が ちがう");
  if (g.inning > 5) wrong.push("6 回に 入った");
  return { g, wrong, pitches };
}

for (const foe of TEAMS) {
  const wrong = new Set();
  let most = 0;
  for (let s = 0; s < 300; s += 1) {
    const one = run(START(), foe, s * 7 + 1, true);
    one.wrong.forEach(w => wrong.add(w));
    most = Math.max(most, one.pitches);
    const tip = advice(one.g, START(), s % 5);
    if (!said(tip[0]) || !tip.slice(1).every(x => typeof x === "number" || said(x.key))) wrong.add("ひとことが 無い " + tip);
  }
check("きまり " + foe.id, wrong.size === 0, [...wrong].join("／"));
check("長すぎない " + foe.id, most < 300, most + " 球");
}

// --- 必ず 成功する 作戦は 無い（野球は プログラムどおりには いかない。持ち主の 方針） ---
{
  const sum = {}, add = (key, ok) => { const x = sum[key] ||= [0, 0]; x[0] += 1; x[1] += ok ? 1 : 0; };
  const mix = PROGRAMS.bat.acts.map(b => b.id), kinds = PROGRAMS.pitch.acts.map(b => b.id), places = PROGRAMS.pitch.places.map(b => b.id);
  // いちばん うまい 相手どうしでも 100% に ならない ことを 見る。守備の 作戦は「ねらった 塁で アウトに できたか」
  const best = TEAMS[4], base = { to1: 1, to2: 2, home: 4 };
  for (let s = 0; s < 3600; s += 1) {
    const hold = PROGRAMS.field.acts.filter(b => b.id in base)[s % 3].id, go = ["go", "norm", "stop"][s % 3];
    const prog = { bat: [{ do: mix[s % mix.length] }], run: s % 2 ? [{ if: ["on1"], do: "steal" }, { if: ["on2"], do: "steal" }, { do: go }] : [{ do: go }],
      pitch: [{ do: kinds[s % kinds.length], to: places[s % places.length] }], field: [{ do: hold }] };
    const g = createGame({ away: { ...best, ...prog }, home: { ...best, ...prog }, seed: s * 11 + 3 });
    while (!g.over) {
      const r = g.pitch(), want = r.bat.decision.act.do;
      add("bat " + want, want === "take" ? r.kind === "take" : want === "bunt" ? r.play && r.play.label !== "FO" : r.play && /^(1B|2B|3B|HR)$/.test(r.play.label));
      add("pitch " + r.pitch.to, r.pitch.region === r.pitch.to);
      add("pitch " + r.pitch.type, !(r.play && /^(1B|2B|3B|HR)$/.test(r.play.label)));
      if (r.stealDone) r.steals.forEach((x, i) => add("run steal" + (r.steals.length > 1 ? i + 1 : ""), x.safe));
      if (r.play?.fieldDecision) add("field " + r.play.fieldDecision.act.do, r.play.runners.some(x => x.out && x.to === base[r.play.fieldDecision.act.do]));
      if (r.play?.fieldDecision && r.hit.bunt) add("field バントの 処理", !r.play.error);
    }
  }
  console.log("成功した 割合  " + Object.entries(sum).map(([k, [n, ok]]) => `${k} ${(ok / n * 100).toFixed(1)}%`).join(" / "));
  for (const [k, [n, ok]] of Object.entries(sum)) check("必ず 成功は しない " + k, n > 30 && ok > 0 && ok < n, `${ok}/${n}`);
  for (const k of ["take", "bunt", "meet", "power", "pull", "push", "wait"]) check("数えた bat " + k, "bat " + k in sum);
}

// --- 3. 同じ 種 ---
const same = s => { const { g, pitches } = run(START(), TEAMS[2], s); return [g.score, pitches, g.hits].join(); };
check("同じ 種なら 同じ 試合", same(42) === same(42));
check("種が ちがえば ちがう 試合", new Set([1, 2, 3, 4, 5].map(same)).size > 1);

// --- 4. 強さ ---
const rate = (prog, foe, n = 500) => {
  let win = 0;
  for (let s = 0; s < n; s += 1) if (run(prog, foe, s * 13 + 5).g.winner === 0) win += 1;
  return win / n;
};
/** そこまでに 出て いる ブロックだけで、相手の 弱点を ついた 組み方 */
const BETTER = [
  START(),
  { bat: [{ if: ["ball"], do: "take" }, { if: ["curve"], do: "wait" }, { if: ["mid"], do: "power" }, { do: "push" }],
    pitch: [{ if: ["first"], do: "curve", to: "low" }, { if: ["aS"], do: "curve", to: "low" }, { if: ["aC"], do: "curve", to: "low" }, { do: "straight", to: "low" }] },
  { bat: [{ if: ["ball"], do: "take" }, { if: ["in"], do: "pull" }, { if: ["out"], do: "push" }, { do: "power" }], pitch: [{ do: "curve", to: "low" }] },
  { bat: [{ if: ["ball"], do: "take" }, { if: ["mid"], do: "power" }, { do: "take" }], pitch: [{ if: ["aS"], do: "fork", to: "low" }, { do: "straight", to: "low" }] },
  { bat: [{ if: ["curve"], do: "wait" }, { if: ["fork"], do: "wait" }, { if: ["in"], do: "pull" }, { if: ["straight"], do: "power" }, { if: ["out"], do: "push" }, { do: "meet" }],
    pitch: [{ if: ["aS"], do: "fork", to: "low" }, { if: ["runner"], do: "straight", to: "ball" }, { if: ["s2"], do: "fork", to: "low" }, { if: ["first"], do: "straight", to: "high" }, { do: "curve", to: "low" }] },
];
const first = TEAMS.map(x => rate(START(), x)), better = TEAMS.map((x, i) => rate({ ...START(), ...BETTER[i] }, x));
console.log("はじめの ブロック  " + first.map(x => (x * 100).toFixed(1) + "%").join(" / "));
console.log("直した ブロック    " + better.map(x => (x * 100).toFixed(1) + "%").join(" / "));
check("はじめの 相手には、はじめの ブロックで 勝てる", first[0] > 0.9);
check("相手は だんだん 強く なる", first.every((x, i) => !i || x < first[i - 1] + 0.05));
check("4・5 番めは、はじめの ブロックでは 勝てない", first[3] < 0.15 && first[4] < 0.05);
check("その 組み方は、そこまでに 出て いる ブロックだけで できて いる", BETTER.every((p, i) => Object.entries(p).every(([k, rows]) => {
    const P = PROGRAMS[k], ok = (list, id) => P[list].find(b => b.id === id).lv <= i;
    return rows.length <= P.rows[i] && rows.every(r => ok("acts", r.do) && (!r.to || ok("places", r.to)) && (r.if || []).every(c => ok("conds", c)));
  })));
check("直せば どの 相手にも 勝てる", better.every(x => x > 0.4), better.join());

console.log(`${done - bad}/${done} 項目`);
if (bad) process.exit(1);
