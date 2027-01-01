/**
 * 野球ロボット（ball-engine・ball-plays）の 検算。画面は 使わない。
 * どの 場面も お手本で できる・組んだ とおりに いつも 同じ 動き（成功は 100%）・かならず 終わる、を 見る。
 */
import { BASE, FIELD, goingTo, leadOf, run } from "../src/todo_app_frontend/src/ball-engine.mjs";
import { PLAYS } from "../src/todo_app_frontend/src/ball-plays.mjs";
import { HOLDS, build, count, keyOf, lead } from "../src/todo_app_frontend/src/code-engine.mjs";

let n = 0, bad = 0;
const check = (name, ok, more = "") => { n += 1; if (!ok) { bad += 1; console.log("FAIL  " + name + "  " + more); } };
const why = (short, sets) => run(build(short), sets).end.why;
const play = id => PLAYS.find(s => s.id === id);

for (const s of PLAYS) {
  const prog = build(s.best), got = run(prog, s.sets), text = JSON.stringify(got);
  check(s.id + ": お手本で 全部 できる", got.end.why === "clean" && got.end.room === s.sets.length - 1, JSON.stringify(got.end));
  check(s.id + ": お手本の 数が めあて", count(prog) === s.par, count(prog) + " / " + s.par);
  check(s.id + ": 100 回 やっても 同じ 動き", Array.from({ length: 100 }, () => JSON.stringify(run(prog, s.sets))).every(x => x === text));
  const used = JSON.stringify(prog).match(/"t":"\w+"(,"c":"\w+")?/g).map(x => keyOf(JSON.parse("{" + x + "}")));
  check(s.id + ": お手本の ブロックは 棚に ある", used.every(k => s.use.includes(k)), used.join());
  check(s.id + ": 何も 組まない うちは 終わりに ならない", why([], s.sets) === "empty");
  for (const a of s.sets) check(s.id + ": 打球・投球が 正しい", a.pitch ? /^[0-4]{3,8}$/.test(a.pitch) : [a.at, a.ball].every(([x, y]) => x >= 0 && y >= 0 && x < FIELD.w && y < FIELD.h));
  // 1 手で 1 マス、球は 1 手で 1 つだけ 近づく
  let was = null, ok = true;
  for (const p of got.steps) {
    if (was && was.room === p.room && (Math.abs((was.x || 0) - (p.x || 0)) + Math.abs((was.y || 0) - (p.y || 0)) > 1 || (p.t || 0) - (was.t || 0) > 1)) ok = false;
    was = p;
  }
  check(s.id + ": とびこえない", ok);
}

// センサーの 場面は、数を 決め打ちした プログラムでは できない（どの 1 つに 合わせても、ほかで しくじる）
for (const id of ["which", "home", "every", "speed", "aim", "eye", "reach", "column", "both", "around", "choose", "three", "touchfirst", "doubles", "wherefirst", "triplemix", "wide", "master", "arrive", "ready", "chase", "leave", "empty", "fields", "spot", "change", "pick", "bfull", "bmaster"]) {
  const s = play(id), acts = s.use.filter(k => !/^(if-|repeat|forever|until|make|call)/.test(k));
  let won = 0, seed = 11;
  const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };
  for (let i = 0; i < 4000; i += 1) if (why(Array.from({ length: 2 + rnd(8) }, () => acts[rnd(acts.length)]), s.sets) === "clean") won += 1;
  check(id + ": センサーなしでは 全部は できない", won === 0, won + " 本 できて しまった");
}

const f = [{ at: [3, 2], ball: [4, 2], to: "1", time: 5 }], h = [{ at: [3, 2], ball: [4, 2], to: "H", time: 5 }];
check("ボールの ない 所では 捕れない", why(["catch"], f) === "nocatch");
check("捕る 前には 投げられない", why(["right", "to1"], f) === "noball");
check("ちがう ベースへ 投げると アウトに ならない", why(["right", "catch", "to1"], h) === "wrong" && why(["right", "catch", "toH"], f) === "wrong");
check("寄り道すると 間に 合わない", why(["left", "right", "right", "catch", "left", "to1"], f) === "late");
check("ちょうどの 時間なら 間に 合う", why(["left", "right", "right", "catch", "to1"], f) === "clean");
check("1 歩ごとに 捕ろうと したら、歩数では なく 場所が ちがうと 言う", why([["repeat", 5, ["right", "catch"]]], [{ at: [0, 2], ball: [4, 2], to: "1", time: 9 }]) === "tooSoon");
check("はしから 出ない", why([["repeat", 5, ["up"]]], f) === "edge");
check("投げずに 終わると のこる", why(["right", "catch"], f) === "left");
const d = [{ at: [2, 1], ball: [1, 1], to: "1", two: true, time: 9 }];
check("場面は 守備 32・バッティング 25、名前は 1 つずつ", PLAYS.filter(s => s.group === "field").length === 32 && PLAYS.length === 57 && new Set(PLAYS.map(s => s.id)).size === 57);
check("ダブルプレーは、二塁を ふんでから 一塁へ", why(["left", "catch", "right", "right", "touch", "to1"], d) === "clean" && why(["left", "catch", "to1"], d) === "needtwo2" && why(["left", "catch", "touch"], d) === "nobase");
{
  // ダブルプレー: 棚に 4 つの 塁が 全部 出て、いちばん 前の ランナーから なら どの 組でも できる。受けた 人が 次へ 投げる
  const go = (two, ...to) => why(["left", "catch", ...to], [{ at: [2, 1], ball: [1, 1], to: "1", two, time: 9 }]), all = ["toH", "to3", "to2", "to1"];
  for (const s of PLAYS.filter(x => x.sets[0].two)) check(s.id + ": 投げる 所を 4 つ とも 選べる", all.every(k => s.use.includes(k)));
  for (const [two, from] of [["H", 0], ["3", 1], [true, 2]]) for (const a of all) for (const b of all) {
    const want = all.indexOf(a) < from ? "norunner" : a !== all[from] ? "needtwo" + all[from].slice(2) : all.indexOf(b) < from ? "norunner" : a === b ? "already" : "clean", got = go(two, a, b);
    check(`ダブルプレー ${two}: ${a} → ${b}`, got === want, got + " / " + want);
  }
  check("投げた あとは、ロボットは ボールを 持って いない", go(true, "to2", "touch") === "gone" && go(true, "to2", "catch") === "gone" && go(true, "to2") === "left");
  check("ふんだ あとは、ロボットが 持った まま 投げる", why(["left", "catch", "right", "right", "touch", "to1"], [{ at: [2, 1], ball: [1, 1], to: "1", two: true, time: 9 }]) === "clean");
  check("つないでも、おそければ 間に 合わない", why(["left", "right", "left", "catch", "to2", "to1"], [{ at: [2, 1], ball: [1, 1], to: "1", two: true, time: 5 }]) === "late");
}
{
  // 本物の 野球で できる「歩いて ふむ」も、時間の 中で できる
  for (const s of PLAYS) for (const [i, a] of s.sets.entries()) if (a.two) {
    const lead = leadOf(a), go = (from, to) => [...Array(Math.abs(to[0] - from[0])).fill(to[0] > from[0] ? "right" : "left"), ...Array(Math.abs(to[1] - from[1])).fill(to[1] > from[1] ? "down" : "up")];
    const rest = goingTo(a).slice(1, a.need || 2).map(k => "to" + k), end = why([...go(a.at, a.ball), "catch", ...go(a.ball, BASE[lead]), "touch", ...rest], [a]);
    check(`${s.id} ${i + 1}: 歩いて ふんでも 間に 合う`, end === "clean", end);
  }
  // トリプルプレー: 前から 順なら、どの 3 つでも できる。全部の 並べ方を 試す
  const all = ["toH", "to3", "to2", "to1"], set = two => [{ at: [2, 1], ball: [1, 1], to: "1", two, need: 3, time: 9 }], won = two => all.flatMap(a => all.flatMap(b => all.map(c => [a, b, c]))).filter(x => why(["left", "catch", ...x], set(two)) === "clean").map(x => x.join("")).join();
  check("トリプルプレーは、前から 順に 3 つ 取る", won("3") === "to3to2to1" && won("H") === "toHto3to2,toHto3to1,toHto2to1", won("3") + " / " + won("H"));
  check("後ろを 先に 取ると、わけを 言う・2 つでは まだ 終わらない", why(["left", "catch", "to3", "to1", "to2"], set("3")) === "order" && why(["left", "catch", "to3", "to2"], set("3")) === "left" && why(["left", "catch", "to2"], set("3")) === "needtwo3");
  const said = run(build(["left", "catch", "to3", "to2", "to1"]), set("3")).steps.map(x => x.kind).join();
  check("あと 何人かを 言う", said === "left,catch,more2,more1,out", said);
}
check("ベースを ふんでも アウトに なる", why(["right", "catch", "right", "down", "touch"], [{ at: [3, 2], ball: [4, 2], to: "1", time: 9 }]) === "clean" && why(["touch"], d) === "noball");
const b = [{ pitch: "222" }], g = [{ pitch: "222", gap: "R" }];
check("守る 人の いる 所へ 打つと 捕られる", why(["wait", "wait", "swingR"], g) === "clean" && why(["wait", "wait", "swing"], g) === "caught" && why(["wait", "wait", "swingL"], g) === "caught" && why(["wait", "wait", "swingL"], b) === "clean");
check("早く 振ると 当たらない", why(["wait", "swing"], b) === "early");
check("振らずに いると 見のがす", why(["wait", "wait", "wait"], b) === "look");
check("高さが ちがうと 当たらない", why(["higher", "wait", "swing"], b) === "height");
check("ボール球は 振らなければ よい", why(["wait", "wait", "wait"], [{ pitch: "100" }]) === "clean" && why(["wait", "wait", "swing"], [{ pitch: "100" }]) === "chase");
{
  const up = run(build(["higher", "higher", "lower", "lower", "lower"]), [{ pitch: "2222222" }]).steps.map(x => x.kind).join();
  check("動かなかった バットを「上げた」「下げた」と 言わない", up === "higher,top,lower,lower,bottom", up);
}
for (const s of PLAYS.filter(x => x.start)) {
  const part = build(s.start), used = JSON.stringify(part).match(/"t":"\w+"(,"c":"\w+")?/g).map(x => keyOf(JSON.parse("{" + x + "}")));
  check(s.id + ": はじめから 入れて おく 形だけでは、まだ できない", run(part, s.sets).end.why !== "clean" && count(part) < s.par && used.every(k => s.use.includes(k)));
}
check("バットは 上と 下で 止まる", run(build(["higher", "higher", "higher"]), [{ pitch: "22222" }]).steps.at(-1).bat === 1);
check("動かない「もし」の くり返しは すぐ 止まる", why([["forever", [["if", "near", ["swing"], []]]]], b) === "idle");

for (const s of PLAYS.filter(x => x.lead)) {
  const prog = [], want = build(s.best);
  let next = 100;
  const seek = (list, id) => list.flatMap(x => (x.id === id ? [x] : [...seek(x.a || [], id), ...seek(x.b || [], id)]));
  for (let i = 0; i < 60; i += 1) {
    const go = lead(prog, want);
    if (go === "done" || !go) break;
    if (go.num) { seek(prog, go.num)[0].n += go.up ? 1 : -1; continue; }
    const [t, c] = go.key.split("-"), one = { id: next += 1, t };
    if (t === "repeat") one.n = 2;
    if (c) one.c = c;
    if (HOLDS.includes(t)) one.a = [];
    if (t === "if") one.b = [];
    (go.at.p ? seek(prog, go.at.p)[0][go.at.k] : prog).splice(go.at.i, 0, one);
  }
  check(s.id + ": 案内の とおりに 押すと できる", run(prog, s.sets).end.why === "clean");
}

let seed = 5, most = 0;
const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };
const junk = (s, d) => Array.from({ length: rnd(4) }, () => {
  const k = s.use[rnd(s.use.length)];
  if (d > 3 && /^(if-|repeat|forever|until|make)/.test(k)) return s.use[0];
  return k === "repeat" ? [k, 2 + rnd(8), junk(s, d + 1)] : k === "forever" || k === "make" ? [k, junk(s, d + 1)] : k.startsWith("until-") ? ["until", k.slice(6), junk(s, d + 1)] : k.startsWith("if-") ? ["if", k.slice(3), junk(s, d + 1), junk(s, d + 1)] : k;
});
for (let i = 0; i < 3000; i += 1) { const s = PLAYS[i % PLAYS.length]; most = Math.max(most, run(build(junk(s, 0)), s.sets).steps.length); }
check("でたらめな 3,000 本も 全部 終わる", most < 3000, String(most));

console.log(`${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
