/**
 * 掃除ロボットの 計算。画面なしで 動く（tests/clean.test.mjs）。ブロックの 動かし方は code-engine。
 * 動きは fwd（1 マス 進む）・right / left（その 場で 向きを 変える）、センサーは wall（前が 壁）・right / left（右／左が 空いて いる）・dirt（前に ごみが ある）。
 */
import { runAll } from "./code-engine.mjs";

/** 1 つの 部屋で 使える 電池（進む・曲がるで 1 ずつ へる）。大きい 部屋は 多い */
export const BATTERY = 60;
const batteryOf = room => (room.w * room.h > 40 ? 150 : BATTERY);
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

function world(rows) {
  const room = readRoom(rows), s = { ...room.start, battery: batteryOf(room) }, dirt = new Set(room.dirt);
  const open = turn => { const [dx, dy] = DIR[(s.d + turn) % 4]; return !room.blocked(s.x + dx, s.y + dy); };
  return {
    pose: () => ({ x: s.x, y: s.y, d: s.d, battery: s.battery, left: dirt.size }),
    same: () => [s.x, s.y, s.d, dirt.size].join(),
    rest: () => ({ left: dirt.size }),
    ask: c => (c === "wall" ? !open(0) : c === "dirt" ? dirt.has((s.x + DIR[s.d][0]) + "," + (s.y + DIR[s.d][1])) : open(c === "right" ? 1 : 3)),
    act(t) {
      if (t === "fwd" && !open(0)) return { kind: "bump", why: "bump" };
      s.battery -= 1;
      let ate = null;
      if (t === "fwd") {
        s.x += DIR[s.d][0];
        s.y += DIR[s.d][1];
        const at = s.x + "," + s.y;
        if (dirt.delete(at)) ate = at;
      } else s.d = (s.d + (t === "right" ? 1 : 3)) % 4;
      return { ate, why: !dirt.size ? "clean" : s.battery ? "" : "battery" };
    },
  };
}

/**
 * どの ブロックが、画面の どちら向きに 動くか（0 上 1 右 2 下 3 左）。ボタンの 矢印を、ほんとうに 動く 向きに する ため。
 * 「前へ 1 マス」に いつも 上向きの 矢印を 付けて いたら、右を 向いた ロボットが 横へ 進んで 話が ちがった（持ち主の 指摘。2026-12-29）。
 * 返す もの { of: { ブロックの 番号: 向き }, at: 次に 入る 所の 向き }。くり返しは 1 回目の 向き。
 * 向きが 回ごとに 変わる くり返しの 中の「もし」「〜まで」と、名前を 付けた 動きの 中は、何回目に 通るか 分からないので null（うその 向きを 言わない）
 */
export function facing(prog, rows, slot) {
  const of = {};
  let at = null;
  const turn = (d, n) => (d === null || n === null ? null : (((d + n) % 4) + 4) % 4);
  let made = null;
  /** list を 通ると 向きが いくつ 変わるか */
  function walk(list, p, k, from, loose = false) {
    let d = from, sum = 0;
    const see = i => { if (slot && slot.p === p && slot.k === k && slot.i === i) at = d; };
    list.forEach((b, i) => {
      see(i);
      of[b.id] = d;
      let n = b.t === "right" ? 1 : b.t === "left" ? 3 : 0;
      if (b.a) {
        const go = ((b.b || b.t === "until") && loose) || b.t === "make" ? null : d, a = walk(b.a, b.id, "a", go, loose), c = b.b ? walk(b.b, b.id, "b", go, loose) : a;
        if (!b.b && a !== 0 && !loose && b.t !== "make") walk(b.a, b.id, "a", d, true);
        n = b.t === "repeat" ? (a === null ? null : a * b.n) : b.t === "until" && a !== 0 ? null : a === c ? a : null;
        if (b.t === "make") { made = a; n = 0; }
      }
      if (b.t === "call") n = made;
      d = turn(d, n);
      sum = turn(sum, n);
    });
    see(list.length);
    return sum;
  }
  walk(prog, 0, "a", readRoom(rows).start.d);
  return { of, at };
}

export const run = (prog, rooms) => runAll(prog, rooms, world);
