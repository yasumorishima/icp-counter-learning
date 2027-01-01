/**
 * 掃除ロボット（clean-engine・clean-rooms）の 検算。画面は 使わない。
 * どの 部屋も お手本で きれいに なる・同じ プログラムなら 同じ 動き・終わらない ことが 無い・家具を すりぬけない、を 見る。
 */
import { BATTERY, facing, readRoom, run } from "../src/todo_app_frontend/src/clean-engine.mjs";
import { ROOMS } from "../src/todo_app_frontend/src/clean-rooms.mjs";
import { HOLDS, build, count, keyOf, lead, safe as reread } from "../src/todo_app_frontend/src/code-engine.mjs";

const safe = x => reread(x, ROOMS.at(-1).use);
/** 星: 全部 きれいに したら 1 つ、めあての 数 以内の ブロックなら もう 1 つ */
const stars = (prog, s) => (run(prog, s.rooms).end.why !== "clean" ? 0 : count(prog) <= s.par ? 2 : 1);

let n = 0, bad = 0;
const check = (name, ok, more = "") => { n += 1; if (!ok) { bad += 1; console.log("FAIL  " + name + "  " + more); } };
const end = (short, rooms) => run(build(short), rooms).end;
const L = [["repeat", 2, ["fwd"]]];

for (const s of ROOMS) {
  const prog = build(s.best), got = run(prog, s.rooms);
  check(s.id + ": お手本で 全部 きれいに なる", got.end.why === "clean" && got.end.room === s.rooms.length - 1, JSON.stringify(got.end));
  check(s.id + ": お手本は 星 2 つ", stars(prog, s) === 2, count(prog) + " / " + s.par);
  check(s.id + ": 同じ プログラムなら 同じ 動き", JSON.stringify(run(prog, s.rooms)) === JSON.stringify(got));
  const used = JSON.stringify(prog).match(/"t":"\w+"(,"c":"\w+")?/g).map(x => { const b = JSON.parse("{" + x + "}"); return keyOf(b); });
  check(s.id + ": お手本の ブロックは 棚に ある", used.every(k => s.use.includes(k)), used.join());
  check(s.id + ": 何も 組まない うちは 終わりに ならない", run([], s.rooms).end.why === "empty");
  for (const rows of s.rooms) {
    const room = readRoom(rows);
    check(s.id + ": 図が 四角で、始まりと ごみが ある", rows.every(r => r.length === rows[0].length) && room.start && room.dirt.length > 0, rows.join("/"));
    // 届かない ごみは 無い
    const seen = new Set([room.start.x + "," + room.start.y]), todo = [[room.start.x, room.start.y]];
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const k = (x + dx) + "," + (y + dy);
        if (!room.blocked(x + dx, y + dy) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); }
      }
    }
    check(s.id + ": どの ごみにも 行ける", room.dirt.every(k => seen.has(k)));
  }
  // 1 手で 1 マスまで。家具の 上には 乗らない
  let at = null, ok = true;
  for (const p of got.steps) {
    const room = readRoom(s.rooms[p.room]);
    if (room.blocked(p.x, p.y)) ok = false;
    if (at && at.room === p.room && Math.abs(at.x - p.x) + Math.abs(at.y - p.y) > 1) ok = false;
    at = p;
  }
  check(s.id + ": とびこえない・すりぬけない", ok);
}

// 「どの 部屋でも」は、数を 決め打ちした プログラムでは できない（センサーが 要る）
const any = ROOMS.find(s => s.id === "any");
check("数の 決め打ちでは 2 つめの 部屋で しくじる", end([["repeat", 3, ["fwd"]], "right", "fwd", "fwd", "right", ["repeat", 3, ["fwd"]]], any.rooms).room === 1);
// 「まがりくねった 道」は、右に しか 曲がらない プログラムでは できない
check("右に 曲がるだけでは 道を たどれない", end([["forever", [["if", "wall", ["right"], ["fwd"]]]]], ROOMS.find(s => s.id === "winding").rooms).why !== "clean");
check("前の 部屋の プログラムでは 枝分かれを 残す", end(ROOMS.find(s => s.id === "winding").best, ROOMS.find(s => s.id === "maze").rooms).why !== "clean");

const box = [["....", ">...", "...."]];
check("足りないと ごみが 残る", end(L, box).why === "left" && end(L, box).left === 9);
check("ぶつかると 止まり、その ブロックが 分かる", (() => { const p = build(["fwd", "left", "fwd", "fwd"]); const e = run(p, box).end; return e.why === "bump" && e.id === p[3].id; })());
check("その 場で 回り続けたら、1 回りで 気づいて 終わる", end([["forever", ["right"]]], box).why === "round" && run(build([["forever", ["right"]]]), box).steps.length <= 5);
check("電池より 長くは 動かない", end([["repeat", 9, [["repeat", 9, ["right"]]]]], box).why === "battery" && run(build([["repeat", 9, [["repeat", 9, ["right"]]]]]), box).steps.length === BATTERY);
check("「ちがうなら」が 空で 動かない ときは、その「もし」を さして すぐ 終わる", (() => { const p = build([["forever", [["if", "wall", ["fwd"], []]]]]), g = run(p, box); return g.end.why === "idle" && g.end.id === p[0].a[0].id && g.end.said.yes === false && g.steps.length === 1; })());
check("空の「ずっと」は 止まる", end([["forever", []]], box).why === "idle");
check("動かない「もし」の くり返しも 止まる", end([["forever", [["if", "wall", ["left"], []]]]], box).why === "idle");
check("何重の 空の くり返しでも 止まる", end([["repeat", 9, [["repeat", 9, [["repeat", 9, [["repeat", 9, []]]]]]]]], box).why === "idle");
check("向きを 変えて 1 周すると もとの 向き", (() => { const g = run(build(["right", "right", "right", "right"]), box).steps; return g[3].d === 1 && g[0].d === 2; })());
check("何回めかが 分かる", (() => { const g = run(build([["repeat", 3, ["fwd"]]]), box).steps; return g.map(x => x.loops[0].i).join() === "1,2,3"; })());

// 光の 案内だけを たどると、お手本が でき上がる
for (const s of ROOMS.filter(x => x.lead)) {
  const prog = [], want = build(s.best);
  let next = 100, i = 0;
  for (; i < 60; i += 1) {
    const go = lead(prog, want);
    if (go === "done" || !go) break;
    const seek = (list, id) => list.flatMap(b => (b.id === id ? [b] : [...seek(b.a || [], id), ...seek(b.b || [], id)]));
    if (go.num) { seek(prog, go.num)[0].n += go.up ? 1 : -1; continue; }
    const [t, c] = go.key.split("-"), b = { id: next += 1, t };
    if (t === "repeat") b.n = 2;
    if (c) b.c = c;
    if (HOLDS.includes(t)) b.a = [];
    if (t === "if") b.b = [];
    (go.at.p ? seek(prog, go.at.p)[0][go.at.k] : prog).splice(go.at.i, 0, b);
  }
  check(s.id + ": 案内の とおりに 押すと お手本に なる", stars(prog, s) === 2, `${i} 手`);
  check(s.id + ": ちがう 組み方には 口を はさまない", lead(build(["fwd", "fwd", "fwd", "fwd", "fwd", "fwd", "fwd"]), want) === null);
}

check("部屋は 50、名前は 1 つずつ", ROOMS.length === 50 && new Set(ROOMS.map(s => s.id)).size === 50);
// 新しい ブロック: 〜まで・ごみの センサー・動きに 名前
const all = ["fwd", "right", "left", "repeat", "forever", "until-wall", "until-dirt", "if-wall", "if-dirt", "make", "call"];
check("「壁まで」は、壁の 手前で 止まる", (() => { const g = run(build([["until", "wall", ["fwd"]]]), box); return g.end.why === "left" && g.steps.at(-1).x === 3 && g.steps.at(-1).yes; })());
check("「壁まで」の 中で 動かなければ すぐ 終わる", (() => { const g = run(build([["until", "wall", []]]), box); return g.end.why === "idle" && g.steps.length < 4; })());
check("名前を 付けただけでは 動かない", end([["make", ["fwd"]]], box).why === "left" && run(build([["make", ["fwd"]]]), box).steps.length === 0);
check("名前が 無いのに 使うと、その ブロックを さす", (() => { const p = build(["fwd", "call"]), e = run(p, box).end; return e.why === "nomake" && e.id === p[1].id; })());
check("何も しないで 自分を 使い続けたら すぐ 終わる", (() => { const g = run(build([["make", ["call"]], "call"]), box); return g.end.why === "idle" && g.steps.length < 4; })());
check("自分を 使って 同じ 所に もどったら、1 回りで 気づく", (() => { const g = run(build([["make", ["right", "call"]], "call"]), box); return g.end.why === "round" && g.steps.length < 12; })());
check("新しい ブロックも のこした ものから 読み直せる", (() => { const p = build([["make", [["until", "dirt", ["right"]], "fwd"]], "call"]); return JSON.stringify(reread(p, all)) === JSON.stringify(p) && reread([{ t: "until", c: "zzz", a: [] }], all) === null && reread([{ t: "make" }], all) === null; })());

// のこした ものの 読み直し
check("読み直しても 同じ プログラム", JSON.stringify(safe(build(ROOMS[6].best))) === JSON.stringify(build(ROOMS[6].best)));
const deep = Array.from({ length: 20 }).reduce(a => [["repeat", 2, a]], ["fwd"]);
check("深い 入れ子も 消えずに のこる", JSON.stringify(reread(build(deep), ["fwd", "repeat"])) === JSON.stringify(build(deep)));
for (const x of [null, "x", [{ t: "zzz" }], [{ t: "repeat", n: 99, a: [] }], [{ t: "repeat", n: 2 }], [{ t: "if", c: "q", a: [], b: [] }], Array(50).fill({ t: "fwd" })]) check("おかしな 記録は 使わない", safe(x) === null, JSON.stringify(x));

// でたらめな プログラムでも かならず 終わる
let seed = 7;
const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };
const junk = d => Array.from({ length: rnd(4) }, () => {
  const k = rnd(d > 3 ? 4 : 9), c = ["wall", "right", "left", "dirt"][rnd(4)];
  return k < 3 ? ["fwd", "right", "left"][k] : k === 3 ? "call" : k === 4 ? ["repeat", 2 + rnd(8), junk(d + 1)] : k === 5 ? ["forever", junk(d + 1)] : k === 6 ? ["until", c, junk(d + 1)] : k === 7 ? ["make", junk(d + 1)] : ["if", c, junk(d + 1), junk(d + 1)];
});
let most = 0;
for (let i = 0; i < 3000; i += 1) most = Math.max(most, run(build(junk(0)), ROOMS[i % ROOMS.length].rooms).steps.length);
check("でたらめな 3,000 本も 全部 終わる", most < 12000, String(most));

// ボタンの 矢印は、ほんとうに 動く 向きと 同じ（2026-12-29。上向きの 矢印で 横へ 進んで いた）
const MOVED = { "0,-1": 0, "1,0": 1, "0,1": 2, "-1,0": 3 };
const arrows = (prog, rows) => {
  const { of } = facing(prog, rows), first = new Set(), wrong = [];
  let was = readRoom(rows).start, seen = 0, blank = 0;
  for (const p of run(prog, [rows]).steps) {
    if (["fwd", "right", "left"].includes(p.kind) && !first.has(p.id)) {
      first.add(p.id);
      if (of[p.id] === null) blank += 1;
      else { seen += 1; if ((p.kind === "fwd" ? MOVED[(p.x - was.x) + "," + (p.y - was.y)] : was.d) !== of[p.id]) wrong.push(p.id + " " + p.kind); }
    }
    was = p;
  }
  return { wrong, seen, blank };
};
for (const s of ROOMS) for (const rows of s.rooms) {
  const got = arrows(build(s.best), rows);
  check(s.id + ": お手本の 矢印は 動く 向きと 同じ", !got.wrong.length && (s.use.some(k => /^(if-|until-|make)/.test(k)) || (got.seen > 0 && !got.blank)), JSON.stringify(got));
}
// 「もし」や「ずっと」が 入った でたらめな 並びでも、うその 向きは 1 つも 見せない
for (let i = 0; i < 3000; i += 1) {
  const short = junk(1), got = arrows(build(short), ROOMS[i % ROOMS.length].rooms[0]);
  if (got.wrong.length) { check("うその 矢印は 出さない", false, JSON.stringify(short) + got.wrong); break; }
}
// まっすぐな プログラムと 数の くり返しは、どんな 並びでも 向きが 決まる
let lines = 0;
for (let i = 0; i < 2000; i += 1) {
  const prog = Array.from({ length: 1 + rnd(8) }, () => { const k = rnd(4); return k < 3 ? ["fwd", "right", "left"][k] : ["repeat", 2 + rnd(3), ["fwd", "right", "left"].slice(rnd(3))]; });
  const got = arrows(build(prog), ROOMS[i % ROOMS.length].rooms[0]);
  if (got.wrong.length || got.blank) { check("でたらめな 並びでも 矢印は 動く 向き", false, JSON.stringify(prog)); break; }
  lines += got.seen;
}
check("でたらめな 並びでも 矢印を たくさん くらべた", lines > 5000, String(lines));
check("次に 入る 所の 矢印は、そこまでの 動きの 後の 向き", facing(build(["fwd", "right", "fwd"]), box[0], { p: 0, k: "a", i: 3 }).at === 2 && facing([], box[0], { p: 0, k: "a", i: 0 }).at === 1);

console.log(`${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
