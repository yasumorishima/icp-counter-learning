/**
 * 掃除ロボットの 計算。画面なしで 動く（tests/clean.test.mjs）。ブロックの 動かし方は code-engine。
 * 動きは fwd（1 マス 進む）・right / left（その 場で 向きを 変える）、センサーは wall（前が 壁）・right / left（右／左が 空いて いる）。
 */
import { runAll } from "./code-engine.mjs";

/** 1 つの 部屋で 使える 電池（進む・曲がるで 1 ずつ へる） */
export const BATTERY = 60;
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
  const room = readRoom(rows), s = { ...room.start, battery: BATTERY }, dirt = new Set(room.dirt);
  const open = turn => { const [dx, dy] = DIR[(s.d + turn) % 4]; return !room.blocked(s.x + dx, s.y + dy); };
  return {
    pose: () => ({ x: s.x, y: s.y, d: s.d, battery: s.battery, left: dirt.size }),
    same: () => [s.x, s.y, s.d, dirt.size].join(),
    rest: () => ({ left: dirt.size }),
    ask: c => (c === "wall" ? !open(0) : open(c === "right" ? 1 : 3)),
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

export const run = (prog, rooms) => runAll(prog, rooms, world);
