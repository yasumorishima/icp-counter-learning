/**
 * 自分で 部屋や 場面を 作って、友だちに 解いて もらう ための 計算（画面なしで 動く。tests/make-sets.test.mjs）。
 *
 * 作った ものは 短い 文字に して、リンクの # の 後ろに 入れる。サーバーには 何も 送らない。
 * 入れるのは 問題と「作った 人が 何個の ブロックで 解いたか」だけ。名前や ことばは 入れる 所が 無い。
 *   c（掃除の 部屋）… 1c4.7x5r2o3P…  幅 × 高さと、マスの 字（つづきは 数で まとめる）
 *   f（守備）… 1f4.32341  ロボット x y・ボール x y・行き先（1 2 3 H、ダブルプレーは D = ランナー 一塁・T = 一・二塁・M = 満塁、トリプルプレーは U = 一・二塁・W = 満塁）
 *   b（バッティング）… 1b5.2223R  球の 高さの 並びと、守る 人の いない 所（N = どこでも）
 * よその 人が 書きかえた リンクも 来る。少しでも おかしければ 開かない。
 */
import { readRoom } from "./clean-engine.mjs";
import { BASE, FIELD, leadOf } from "./ball-engine.mjs";
import { MAX_BLOCKS } from "./code-engine.mjs";

/** 1 つの 問題に 入れられる 部屋・球の 数 */
export const MAX_SETS = 3;
export const SIZES = [[5, 4], [7, 5], [9, 6]];
export const PITCH = [3, 8];

// --- 掃除の 部屋 -----------------------------------------------------------------
// 図の 字のうち、リンクに そのまま 書けない ものだけ 置きかえる
const SAFE = { ".": "o", " ": "-", "^": "u", ">": "r", v: "d", "<": "l", T: "T", S: "S", B: "B", P: "P", C: "C" };
const BACK = Object.fromEntries(Object.entries(SAFE).map(([a, b]) => [b, a]));

export const blankRoom = ([w, h] = SIZES[1]) => Array.from({ length: h }, (_, y) => (y === h >> 1 ? ">" : " ") + " ".repeat(w - 1));
const put = (rows, x, y, c) => rows.map((r, i) => (i === y ? r.slice(0, x) + c + r.slice(x + 1) : r));

/** tool = 図の 字か "bot"。ロボットの いる マスに ほかの ものは 置けない */
export function paintRoom(rows, x, y, tool) {
  const was = rows[y][x], here = "^>v<".indexOf(was);
  if (tool !== "bot") return here >= 0 ? rows : put(rows, x, y, tool);
  if (here >= 0) return put(rows, x, y, "^>v<"[(here + 1) % 4]);
  const { start } = readRoom(rows);
  return put(put(rows, start.x, start.y, " "), x, y, "^>v<"[start.d]);
}

export function resizeRoom(rows, [w, h]) {
  const cut = Array.from({ length: h }, (_, y) => (rows[y] || "").padEnd(w).slice(0, w));
  if (cut.some(r => /[\^>v<]/.test(r))) return cut;
  const { start } = readRoom(rows);
  return put(cut, Math.min(start.x, w - 1), Math.min(start.y, h - 1), "^>v<"[start.d]);
}

/** 部屋が 問題に なって いない わけ。無ければ "" */
export function flawOfRoom(rows) {
  const room = readRoom(rows);
  if (!room.dirt.length) return "nodust";
  const seen = new Set([room.start.x + "," + room.start.y]), todo = [[room.start.x, room.start.y]];
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const k = (x + dx) + "," + (y + dy);
      if (!room.blocked(x + dx, y + dy) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); }
    }
  }
  return room.dirt.every(k => seen.has(k)) ? "" : "far";
}

// --- 守備 --------------------------------------------------------------------------
const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
/** いちばん 短い 手数に 2 つ よゆうを つけた 時間 */
const timeOf = s => far(s.at, s.ball) + 2 + (s.two ? far(s.ball, BASE[leadOf(s)]) + 1 : 0) + (s.need ? 1 : 0) + 2;
const TWO = { D: true, T: "3", M: "H", U: "3", W: "H" }, THREE = "UW";
export const goalOf = s => (s.two ? Object.keys(TWO).find(k => TWO[k] === s.two && THREE.includes(k) === !!s.need) : s.to);
export function makeField(at, ball, goal) {
  const set = { at, ball, to: TWO[goal] ? "1" : goal, ...(TWO[goal] && { two: TWO[goal] }), ...(TWO[goal] && THREE.includes(goal) && { need: 3 }) };
  return { ...set, time: timeOf(set) };
}
export const blankField = () => makeField([3, 2], [4, 4], "1");

// --- バッティング --------------------------------------------------------------------
export const makeBat = (pitch, gap) => (gap === "N" || !gap ? { pitch } : { pitch, gap });
export const blankBat = () => makeBat("22222");
export function paintBat(set, i, h) { return makeBat(set.pitch.slice(0, i) + h + set.pitch.slice(i + 1), set.gap); }
/** 遠さを 変える。打つ ところ（いちばん 後ろ）の 高さは そのまま */
export function lengthBat(set, n) {
  const p = set.pitch;
  return makeBat(n > p.length ? p[0].repeat(n - p.length) + p : p.slice(p.length - n), set.gap);
}

// --- 棚に 出す ブロック（その 問題に 関係の ある ものだけ）-----------------------------------
const NAME = ["make", "call"];
export function useFor(kind, sets) {
  if (kind === "c") return ["fwd", "right", "left", "repeat", "forever", "until-wall", "until-right", "if-wall", "if-right", "if-left", "if-dirt", ...NAME];
  const some = f => sets.some(f), kinds = f => new Set(sets.map(f)).size > 1;
  if (kind === "f") {
    const goals = new Set(sets.map(goalOf)), mixed = goals.size > 1, has = (...g) => g.some(x => goals.has(x)), twice = has("D", "T", "M", "U", "W");
    return ["right", "left", "up", "down", "catch",
      ...["1", "2", "3", "H"].filter(g => twice || goals.has(g)).map(g => "to" + g), ...(twice ? ["touch"] : []),
      "repeat", "until-here", ...(twice ? ["until-base"] : []), "if-right", "if-left", "if-up", "if-down",
      ...(mixed ? [[has("H", "M", "W"), "if-home"], [has("2", "D"), "if-two"], [has("3", "T", "U"), "if-three"], [has("D", "T", "M") && has("1", "2", "3", "H"), "if-double"]].filter(x => x[0]).map(x => x[1]) : []), ...NAME];
  }
  return ["wait", ...(some(s => /[^2]/.test(s.pitch)) ? ["higher", "lower"] : []), ...(some(s => s.gap) ? ["swingL", "swing", "swingR"] : ["swing"]),
    "repeat", "until-near", ...(kinds(s => s.pitch) && some(s => /[^2]/.test(s.pitch)) ? ["if-high", "if-low"] : []), ...(some(s => /[04]$/.test(s.pitch)) ? ["if-out"] : []),
    ...(kinds(s => s.gap) ? ["if-gapL", "if-gapR"] : []), ...NAME];
}

// --- リンクに 入れる 文字 -----------------------------------------------------------------
const ONE = {
  c: {
    to: rows => rows[0].length + "x" + rows.length + rows.join("").replace(/(.)\1*/g, m => SAFE[m[0]] + (m.length > 1 ? m.length : "")),
    from(text) {
      const m = /^(\d)x(\d)((?:[orudlTSBPC-]\d{0,2})+)$/.exec(text);
      if (!m || !SIZES.some(([w, h]) => w === +m[1] && h === +m[2])) return null;
      const all = m[3].replace(/(\D)(\d*)/g, (_, c, n) => BACK[c].repeat(n ? +n : 1)), w = +m[1];
      if (all.length !== w * m[2] || all.replace(/[^\^>v<]/g, "").length !== 1) return null;
      return Array.from({ length: +m[2] }, (_, y) => all.slice(y * w, y * w + w));
    },
  },
  f: {
    to: s => [...s.at, ...s.ball].join("") + goalOf(s),
    from(text) {
      const m = /^(\d)(\d)(\d)(\d)([123HDTMUW])$/.exec(text), [a, b, c, d] = m ? m.slice(1, 5).map(Number) : [];
      return m && a < FIELD.w && c < FIELD.w && b < FIELD.h && d < FIELD.h ? makeField([a, b], [c, d], m[5]) : null;
    },
  },
  b: {
    to: s => s.pitch + (s.gap || "N"),
    from(text) { const m = /^([0-4]{3,8})([LCRN])$/.exec(text); return m && makeBat(m[1], m[2]); },
  },
};

/** par = 作った 人の ブロックの 数（まだ 解いて いなければ 0） */
export const pack = (kind, sets, par) => ["1" + kind + par, ...sets.map(ONE[kind].to)].join(".");

/** おかしければ null。書き方の ちがう 同じ 問題も 受けつけない（1 つの 問題は 1 つの 文字） */
export function unpack(text) {
  if (typeof text !== "string" || text.length > 600) return null;
  const [head, ...rest] = text.split("."), m = /^1([cfb])(\d{1,2})$/.exec(head);
  if (!m || !rest.length || rest.length > MAX_SETS || +m[2] > MAX_BLOCKS) return null;
  const sets = rest.map(ONE[m[1]].from);
  if (sets.some(s => !s) || pack(m[1], sets, +m[2]) !== text) return null;
  return { kind: m[1], par: +m[2], sets };
}

/** 友だちに 出せる 問題か（解いて あって、部屋に おかしい 所が 無い） */
export const ready = got => !!got && got.par > 0 && (got.kind !== "c" || got.sets.every(r => !flawOfRoom(r)));
