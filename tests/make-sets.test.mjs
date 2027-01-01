/**
 * 自分で 作る 部屋・場面（make-sets）の 検算。
 * リンクの 文字が 元に もどる・よその 人が 書きかえた 文字は 開かない・作った 問題は 棚の ブロックで 解ける、を 見る。
 */
import { flawOfRoom, SIZES, blankBat, blankField, blankRoom, goalOf, lengthBat, makeBat, makeField, pack, paintBat, paintRoom, ready, resizeRoom, unpack, useFor } from "../src/todo_app_frontend/src/make-sets.mjs";
import { readRoom, run as clean } from "../src/todo_app_frontend/src/clean-engine.mjs";
import { FIELD, run as ball } from "../src/todo_app_frontend/src/ball-engine.mjs";
import { ROOMS } from "../src/todo_app_frontend/src/clean-rooms.mjs";
import { PLAYS } from "../src/todo_app_frontend/src/ball-plays.mjs";
import { build } from "../src/todo_app_frontend/src/code-engine.mjs";

let n = 0, bad = 0;
const check = (name, ok, more = "") => { n += 1; if (!ok) { bad += 1; console.log("FAIL  " + name + "  " + more); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let seed = 3;
const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };

// でたらめに 描いた 部屋: 元に もどる・ロボットは いつも 1 台・リンクに そのまま 書ける
let long = 0, good = 0;
for (let i = 0; i < 2000; i += 1) {
  let r = blankRoom(SIZES[rnd(3)]);
  for (let k = rnd(60); k > 0; k -= 1) r = paintRoom(r, rnd(r[0].length), rnd(r.length), [".", ".", " ", "T", "S", "B", "P", "C", "bot"][rnd(9)]);
  if (rnd(3) === 0) r = resizeRoom(r, SIZES[rnd(3)]);
  const code = pack("c", [r, r, r], 12), got = unpack(code);
  long = Math.max(long, code.length);
  if (!got || !same(got.sets, [r, r, r]) || got.par !== 12 || encodeURI(code) !== code || r.join("").replace(/[^\^>v<]/g, "").length !== 1 || !SIZES.some(([w, h]) => r.length === h && r.every(x => x.length === w))) { check("描いた 部屋は 元に もどる", false, code); break; }
  if (!flawOfRoom(r)) good += 1;
}
check("でたらめな 2,000 部屋が 元に もどり、いちばん 長くても QR に 入る", good > 100 && long < 520, `${good} / ${long}`);
for (let i = 0; i < 2000; i += 1) {
  const f = makeField([rnd(FIELD.w), rnd(FIELD.h)], [rnd(FIELD.w), rnd(FIELD.h)], "123HDTMUW"[rnd(9)]), b = makeBat(Array.from({ length: 3 + rnd(6) }, () => rnd(5)).join(""), "LCRN"[rnd(4)]);
  if (!same(unpack(pack("f", [f], 3))?.sets, [f]) || !same(unpack(pack("b", [b, b], 3))?.sets, [b, b])) { check("場面は 元に もどる", false, pack("f", [f], 3) + pack("b", [b], 3)); break; }
}

// 書きかえられた リンクは 開かない
const room = ["> .", "..."], ok = pack("c", [paintRoom(blankRoom(SIZES[0]), 3, 1, ".")], 3);
check("ふつうの 1 つは 開く", ready(unpack(ok)), ok);
for (const x of ["", null, 5, "x", "1c3", "1c3.", "2" + ok.slice(1), ok + ".", ok + "<b>", ok.replace("1c3", "1c99"), ok.replace("1c3", "1c03"), pack("c", [room], 3), ok.replace("r", "o"), ok + "r", "1c3.5x4o99o99o99", "1f3.93441", "1f3.36441", "1f3.3244Z", "1f3.32441.32441.32441.32441", "1b3.22", "1b3.222222222N", "1b3.225N", "1b3.222X", "1b3.<script>", "1c3." + "o".repeat(700)]) check("おかしな リンクは 開かない", unpack(x) === null, String(x).slice(0, 60));
check("まだ 解いて いない・ごみに 行けない 部屋は 出せない", !ready(unpack(pack("c", [blankRoom()], 3))) && !ready(unpack(ok.replace("1c3", "1c0"))));
check("ごみの 無い 部屋・行けない ごみに 気づく", flawOfRoom(blankRoom()) === "nodust" && flawOfRoom([">T.", " TT"]) === "far" && flawOfRoom([">T.", "   "]) === "");

// 描く
check("ロボットの 上に 物は 置けない・もう 1 回 押すと 回る・動かすと 元の 所は 床", (() => { const r = blankRoom(SIZES[0]); const at = readRoom(r).start; return same(paintRoom(r, at.x, at.y, "T"), r) && readRoom(paintRoom(r, at.x, at.y, "bot")).start.d === 2 && readRoom(paintRoom(r, 3, 3, "bot")).start.x === 3 && paintRoom(r, 3, 3, "bot")[at.y][at.x] === " "; })());
check("せまく しても ロボットは 部屋の 中に のこる", (() => { const r = resizeRoom(paintRoom(blankRoom(SIZES[2]), 8, 5, "bot"), SIZES[0]); return readRoom(r).start.x === 4 && readRoom(r).start.y === 3; })());
check("球の 遠さを 変えても、打つ 所の 高さは そのまま", lengthBat(paintBat(blankBat(), 4, 1), 7).pitch.at(-1) === "1" && lengthBat(paintBat(blankBat(), 4, 1), 3).pitch === "221");

// 作った 問題は、棚に 出す ブロックだけで 解ける。用意した 問題を 作った ものと 見なして 確かめる
const used = list => list.flatMap(b => (typeof b === "string" ? [b] : [b[0] === "if" || b[0] === "until" ? b[0] + "-" + b[1] : b[0], ...b.filter(Array.isArray).flatMap(used)]));
const WALK = [["until", "here", [["if", "right", ["right"], [["if", "left", ["left"], [["if", "up", ["up"], ["down"]]]]]]]], "catch"];
for (let i = 0; i < 300; i += 1) {
  const goals = ["1", "2", "3", "H"].slice(0, 1 + rnd(4)).slice(-3), sets = goals.map(g => makeField([rnd(7), rnd(6)], [rnd(7), rnd(6)], g));
  const pick = gs => (gs.length === 1 ? ["to" + gs[0]] : (() => { const g = gs.find(x => x !== "1"); return [["if", { H: "home", 2: "two", 3: "three" }[g], ["to" + g], pick(gs.filter(x => x !== g))]]; })());
  const p = [...WALK, ...pick(goals)], use = useFor("f", sets);
  if (ball(build(p), sets).end.why !== "clean" || !used(p).every(k => use.includes(k))) { check("作った 守備は 棚の ブロックで できる", false, JSON.stringify([sets, p, use])); break; }
}
for (const [g, ...first] of [["D", "to2"], ["T", "to3"], ["M", "toH"], ["U", "to3", "to2"], ["W", "toH", "to3"]]) for (let i = 0; i < 100; i += 1) {
  const s = makeField([rnd(7), rnd(6)], [rnd(7), rnd(6)], g), p = [...WALK, ...first, "to1"], use = useFor("f", [s]);
  if (ball(build(p), [s]).end.why !== "clean" || !["to1", "to2", "to3", "toH", ...used(p)].every(k => use.includes(k)) || goalOf(s) !== g) { check("投げて つなぐ ダブルプレーも 作れて、4 つの 塁が 棚に 出る", false, JSON.stringify([s, p])); break; }
}
for (let i = 0; i < 300; i += 1) {
  const s = makeField([rnd(7), rnd(6)], [rnd(7), rnd(6)], "D"), dx = 3 - s.ball[0], dy = 1 - s.ball[1];
  const p = [...WALK, ...Array(Math.abs(dx)).fill(dx > 0 ? "right" : "left"), ...Array(Math.abs(dy)).fill(dy > 0 ? "down" : "up"), "touch", "to1"], use = useFor("f", [s]);
  if (ball(build(p), [s]).end.why !== "clean" || !used(p).every(k => use.includes(k)) || goalOf(s) !== "D") { check("作った ダブルプレーも できる", false, JSON.stringify([s, p])); break; }
}
for (let i = 0; i < 300; i += 1) {
  const gaps = ["N", "L", "C", "R"], sets = Array.from({ length: 1 + rnd(3) }, () => makeBat(Array.from({ length: 3 + rnd(6) }, () => rnd(5)).join(""), gaps[rnd(4)])), use = useFor("b", sets);
  const has = k => use.includes(k), hit = has("if-gapR") ? [["if", "gapR", ["swingR"], [["if", "gapL", ["swingL"], ["swing"]]]]] : [{ L: "swingL", C: "swing", R: "swingR" }[sets[0].gap] || "swing"];
  const track = has("if-high") ? [["if", "high", ["higher"], [["if", "low", ["lower"], ["wait"]]]]] : null;
  // 球が 1 とおりの ときは、数えて 合わせられる
  if (!track) continue;
  const p = [["until", "near", track], ...(has("if-out") ? [["if", "out", ["wait"], hit]] : hit)], end = ball(build(p), sets).end;
  // 打つ 直前に 2 つ 動く 球は、追いかけるだけでは 間に 合わない（先に 合わせて おけば 打てる）
  if (!["clean", "height"].includes(end.why) || !used(p).every(has)) { check("作った 球は 棚の ブロックで 打てる", false, JSON.stringify([sets, p, end])); break; }
}
for (const s of ROOMS) check(s.id + ": 用意した 部屋の お手本は、作る ときの 棚でも できる（はじめて 出る ものは のぞく）", clean(build(s.best), s.rooms).end.why === "clean" && s.rooms.every(r => !flawOfRoom(r)));
check("棚の 数は 25 まで", [["f", [blankField()]], ["b", [blankBat()]], ["c", [blankRoom()]], ["f", PLAYS.filter(s => s.group === "field").slice(-3).map(s => s.sets[0])]].every(([k, sets]) => useFor(k, sets).length <= 25 && new Set(useFor(k, sets)).size === useFor(k, sets).length));

console.log(`${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
