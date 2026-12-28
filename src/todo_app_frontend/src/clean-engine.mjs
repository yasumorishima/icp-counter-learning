/**
 * 掃除ロボットの 計算。画面なしで 動く（tests/clean.test.mjs）。
 *
 * プログラムは ブロックの 並び。上から 順に 1 つずつ 実行する。
 *   { id, t: "fwd" | "right" | "left" }            … 1 マス 進む・その 場で 右／左を 向く
 *   { id, t: "repeat", n, a: [...] }               … a を n 回
 *   { id, t: "forever", a: [...] }                 … a を ずっと
 *   { id, t: "if", c: "wall" | "right" | "left", a: [...], b: [...] } … センサーが「はい」なら a、「いいえ」なら b
 *
 * くじ引きは 1 つも 無い。同じ プログラムと 同じ 部屋なら、いつも 同じ 動きに なる。
 * run() は 終わりまで 先に 計算し、画面は その 手順を 1 つずつ 見せるだけ（だから 止めても 進めても 結果は 変わらない）。
 */
import { ROOMS } from "./clean-rooms.mjs";

export const TYPES = ["fwd", "right", "left", "repeat", "forever", "if"];
export const SENSORS = ["wall", "right", "left"];
export const REPEAT = [2, 9];
/** 1 つの 部屋で 使える 電池（進む・曲がるで 1 ずつ へる）。「ずっと くり返す」も ここで 終わる */
export const BATTERY = 60;
/** 動く 命令が 無い まま、これだけ 調べ続けたら 止める */
const IDLE = 60;
export const MAX_BLOCKS = 40;
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** 部屋の 図を 読む。. = ごみ、空白 = 床、^ > v < = ロボットの 始まり、ほかの 字 = 家具 */
export function readRoom(rows) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const room = { w, h, dirt: [], things: [], start: null };
  rows.forEach((row, y) => [...row.padEnd(w)].forEach((c, x) => {
    if (c === ".") room.dirt.push(x + "," + y);
    else if ("^>v<".includes(c)) room.start = { x, y, d: "^>v<".indexOf(c) };
    else if (c !== " ") room.things.push({ c, x, y });
  }));
  const full = new Set(room.things.map(o => o.x + "," + o.y));
  room.blocked = (x, y) => x < 0 || y < 0 || x >= w || y >= h || full.has(x + "," + y);
  return room;
}

export const count = list => list.reduce((n, b) => n + 1 + count(b.a || []) + count(b.b || []), 0);

export function find(list, id) {
  for (const b of list) {
    if (b.id === id) return b;
    const got = find(b.a || [], id) || find(b.b || [], id);
    if (got) return got;
  }
  return null;
}

/** 1 つの 部屋を 終わりまで 計算する */
function runRoom(prog, room, no, steps) {
  const s = { ...room.start, battery: BATTERY };
  const dirt = new Set(room.dirt), loops = [];
  let idle = 0, moves = 0, said = null;
  const open = turn => { const [dx, dy] = DIR[(s.d + turn) % 4]; return !room.blocked(s.x + dx, s.y + dy); };
  const push = (b, kind, more = {}) => steps.push({ room: no, id: b.id, kind, x: s.x, y: s.y, d: s.d, battery: s.battery, left: dirt.size, loops: loops.map(l => ({ ...l })), ...more });
  /** 終わる わけを 返す。続く ときは null */
  function walk(list) {
    for (const b of list) {
      if (b.t === "repeat" || b.t === "forever") {
        const loop = { id: b.id, i: 0, n: b.t === "repeat" ? b.n : 0 }, seen = new Set();
        loops.push(loop);
        for (let i = 1; !loop.n || i <= loop.n; i += 1) {
          loop.i = i;
          if (!b.a.length && (idle += 1) > IDLE) return { why: "idle", id: b.id };
          const was = moves;
          const end = walk(b.a);
          if (end) return end;
          if (loop.n) continue;
          // 「ずっと」は、1 回りして 何も 変わって いなければ、この 先も 永遠に 同じ。待たせずに ここで 終わる
          if (moves === was) return { why: "idle", id: said?.id || b.id, said };
          const now = [s.x, s.y, s.d, dirt.size].join();
          if (seen.has(now)) return { why: "round", id: 0 };
          seen.add(now);
        }
        loops.pop();
        continue;
      }
      if (b.t === "if") {
        const yes = b.c === "wall" ? !open(0) : open(b.c === "right" ? 1 : 3);
        push(b, "check", { yes, c: b.c });
        if (!(yes ? b.a : b.b).length) said = { id: b.id, yes };
        if ((idle += 1) > IDLE) return { why: "idle", id: b.id };
        const end = walk(yes ? b.a : b.b);
        if (end) return end;
        continue;
      }
      idle = 0;
      moves += 1;
      said = null;
      if (b.t === "fwd" && !open(0)) {
        push(b, "bump");
        return { why: "bump", id: b.id };
      }
      s.battery -= 1;
      let ate = null;
      if (b.t === "fwd") {
        s.x += DIR[s.d][0];
        s.y += DIR[s.d][1];
        const at = s.x + "," + s.y;
        if (dirt.delete(at)) ate = at;
      } else s.d = (s.d + (b.t === "right" ? 1 : 3)) % 4;
      push(b, b.t, { ate });
      if (!dirt.size) return { why: "clean", id: b.id };
      if (!s.battery) return { why: "battery", id: b.id };
    }
    return null;
  }
  return { ...(walk(prog) || { why: "left", id: 0 }), left: dirt.size, room: no };
}

/** 面の 部屋を 順に 全部。1 つでも 残したら そこで 終わる */
export function run(prog, rooms) {
  const steps = [];
  if (!prog.length) return { steps, end: { why: "empty", id: 0, room: 0, left: 0 } };
  let end = null;
  for (let i = 0; i < rooms.length; i += 1) {
    end = runRoom(prog, readRoom(rooms[i]), i, steps);
    if (end.why !== "clean") break;
  }
  return { steps, end };
}

/** 星: 全部 きれいに したら 1 つ、めあての 数 以内の ブロックなら もう 1 つ */
export const stars = (prog, stage) => (run(prog, stage.rooms).end.why !== "clean" ? 0 : count(prog) <= stage.par ? 2 : 1);

/** お手本の 短い 書き方を ブロックに する。["fwd", ["repeat", 4, [...]], ["forever", [...]], ["if", "wall", [...], [...]]] */
export function build(short, next = { id: 1 }) {
  return short.map(s => {
    const id = next.id++;
    if (typeof s === "string") return { id, t: s };
    if (s[0] === "repeat") return { id, t: "repeat", n: s[1], a: build(s[2], next) };
    if (s[0] === "forever") return { id, t: "forever", a: build(s[1], next) };
    return { id, t: "if", c: s[1], a: build(s[2], next), b: build(s[3], next) };
  });
}

/**
 * はじめて 出る ブロックの 部屋で、つぎに 押す 所を 光らせる ため。
 * お手本と くらべて { at: { p, k, i }, key }（ここに これを 入れる）か { num: id, n }（この 数に する）か
 * "done"（できた）か null（ちがう 組み方を して いる。口を はさまない）を 返す
 */
export function lead(prog, want, p = 0, k = "a") {
  for (let i = 0; i < Math.max(prog.length, want.length); i += 1) {
    const a = prog[i], b = want[i];
    if (!b) return null;
    if (!a) return { at: { p, k, i }, key: keyOf(b) };
    if (keyOf(a) !== keyOf(b)) return null;
    if (b.n && a.n !== b.n) return { num: a.id, n: b.n, up: a.n < b.n };
    for (const side of ["a", "b"]) {
      if (!b[side]) continue;
      const got = lead(a[side], b[side], a.id, side);
      if (got !== "done") return got;
    }
  }
  return "done";
}

/** 棚の ブロックの 名前。「もし」は 調べる ものごとに 分ける */
export const keyOf = b => (b.t === "if" ? "if-" + b.c : b.t);

/** 端末に のこした ものを 読み直す。おかしな ものが 1 つでも あれば 捨てる */
export function safe(list, next = { id: 1 }, depth = 0) {
  if (!Array.isArray(list) || depth > 8) return null;
  const out = [];
  for (const b of list) {
    if (!b || !TYPES.includes(b.t) || next.id > MAX_BLOCKS) return null;
    const one = { id: next.id++, t: b.t };
    if (b.t === "repeat") {
      if (!Number.isInteger(b.n) || b.n < REPEAT[0] || b.n > REPEAT[1]) return null;
      one.n = b.n;
    }
    if (b.t === "if") {
      if (!SENSORS.includes(b.c)) return null;
      one.c = b.c;
    }
    if (["repeat", "forever", "if"].includes(b.t) && !(one.a = safe(b.a, next, depth + 1))) return null;
    if (b.t === "if" && !(one.b = safe(b.b, next, depth + 1))) return null;
    out.push(one);
  }
  return out;
}

export { ROOMS };
