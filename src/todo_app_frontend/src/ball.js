/**
 * 野球ロボットの 画面。守備と バッティングの 動きを ブロックで プログラムする。画面の しくみは code-screen（掃除ロボットと 共通）。
 * 試合では ない。動きの 話なので、組んだ とおりに いつも 同じに 動く（持ち主の 方針。2026-12-28）。
 * 開いた ときだけ 読み込む（index.js の import()）。
 */
import { t, th, tm } from "./i18n";
import { createCode } from "./code-screen";
import { FIELD, run } from "./ball-engine.mjs";
import { PLAYS } from "./ball-plays.mjs";
import { batCell, batSpot, draw, place, toolIcon } from "./ball-view";
import { PITCH, blankBat, blankField, goalOf, lengthBat, makeBat, makeField, paintBat } from "./make-sets.mjs";

const screen = createCode({
  p: "ba", body: "ball-body", key: "ball-robot.v1", stages: PLAYS, groups: ["field", "bat"], tabs: true, think: true, run,
  icon: {
    right: '<path d="M4 12h15M13 5.500L19.500 12 13 18.500"/>',
    left: '<path d="M20 12H5M11 5.500L4.500 12l6.500 6.500"/>',
    up: '<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500"/>',
    down: '<path d="M12 4v15M5.500 12.500L12 19l6.500-6.500"/>',
    catch: '<path d="M5 11V8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v3a2 2 0 0 1 3 2c0 5-3 8-8 8s-7-4-7-9z"/>',
    // 投げる 向きは 立って いる 所で 変わる。矢印では なく、ベースの 形で 行き先を 見せる
    to1: '<path d="M12 3l9 9-9 9-9-9z"/><path d="M10.500 10l2-1.500V15.500"/>',
    toH: '<path d="M5 5h14v8l-7 7-7-7z"/>',
    to2: '<path d="M12 3l9 9-9 9-9-9z"/><path d="M10 10.200a2 2 0 1 1 3.500 1.500L10 15.500h4"/>',
    to3: '<path d="M12 3l9 9-9 9-9-9z"/><path d="M10 8.500h4l-2.200 2.700a2.200 2.200 0 1 1-2 3.500"/>',
    touch: '<path d="M4 19h16M7 15h10M12 3v8M8.500 8L12 11.500 15.500 8"/>',
    swingL: '<path d="M20 20C20 12 14 7 5 7M10 2L5 7l5 5"/>',
    swingR: '<path d="M4 20C4 12 10 7 19 7M14 2l5 5-5 5"/>',
    wait: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
    higher: '<path d="M4 19h16M12 15V4M7 9l5-5 5 5"/>',
    lower: '<path d="M4 5h16M12 9v11M7 15l5 5 5-5"/>',
    swing: '<path d="M4 20l3-3M7 17L17.500 4.500q2.500-1 3 1.500L9.500 18.500z"/>',
  },
  path: "#/program/yakyu",
  maker: {
    kinds: ["f", "b"], keys: ["if-three", "if-double"], groupOf: k => (k === "f" ? "field" : "bat"), kindOf: g => (g === "bat" ? "b" : "f"),
    blank: k => (k === "f" ? blankField() : blankBat()),
    tools: k => (k === "f" ? [{ id: "me", name: "me", icon: toolIcon("me") }, { id: "ball", name: "ball", icon: toolIcon("ball") }] : []),
    grid: (k, set) => (k === "f" ? [FIELD.w, FIELD.h] : [set.pitch.length, 5]),
    cell: (k, set, x, y) => { if (k === "b") return batCell(set, x, y); const c = [Math.floor(x / 100), Math.floor(y / 100)]; return c[0] >= 0 && c[1] >= 0 && c[0] < FIELD.w && c[1] < FIELD.h ? c : null; },
    // バッティングは 左の ほうが 後の 球なので、左右の キーは 絵の とおりに 動かす
    step: (k, set, x, y, dx, dy) => (k === "f" ? [Math.max(0, Math.min(FIELD.w - 1, x + dx)), Math.max(0, Math.min(FIELD.h - 1, y + dy))] : [Math.max(0, Math.min(set.pitch.length - 1, x - dx)), Math.max(0, Math.min(4, y + dy))]),
    center: (k, set, x, y) => (k === "f" ? [x * 100 + 50, y * 100 + 50, 96] : [...batSpot(set, x, y), 50]),
    at: (k, set, x, y) => (k === "b" ? (Number(set.pitch[x]) === y ? "c_dot" : "c_none") : set.at.join() === [x, y].join() ? "t_me" : set.ball.join() === [x, y].join() ? "t_ball" : "c_none"),
    toggle: (k, set, x, y, tool) => tool,
    paint: (k, set, x, y, tool) => (k === "b" ? paintBat(set, x, y) : tool === "me" ? makeField([x, y], set.ball, goalOf(set)) : makeField(set.at, [x, y], goalOf(set))),
    drags: () => true,
    // 球の 通り道だけを 大きく 見せて、丸を 押しやすく する
    view: (k, set) => (k === "f" ? "" : `${batSpot(set, set.pitch.length - 1, 0)[0] - 75} 235 ${(set.pitch.length - 1) * 60 + 115} 300`),
    guide: (k, set) => (k === "f" ? "" : [...set.pitch].map((_, i) => [0, 1, 2, 3, 4].map(h => { const [x, y] = batSpot(set, i, h); return `<circle cx="${x}" cy="${y}" r="7" fill="#1f3a68" opacity="0.35"/>`; }).join("")).join("")),
    options: (k, set) => (k === "f"
      ? [["goal", "123H"], ["twoOuts", "DTM"], ["threeOuts", "UW"]].map(([title, all]) => ({ title, items: [...all].map(g => ({ name: "t_" + g, on: goalOf(set) === g, to: () => makeField(set.at, set.ball, g) })) }))
      : [{ title: "len", items: [["nearer", -1], ["farther", 1]].map(([name, n]) => ({ name, on: false, to: () => lengthBat(set, Math.max(PITCH[0], Math.min(PITCH[1], set.pitch.length + n))) })) },
        { title: "gap", items: ["N", "L", "C", "R"].map(g => ({ name: "t_" + g, on: (set.gap || "N") === g, to: () => makeBat(set.pitch, g) })) }]),
    flaw: () => "",
  },
  sets: s => s.sets,
  good: p => ["catch", "touch", "relay", "more2", "more1", "out", "hit", "take"].includes(p.kind),
  draw,
  place,
  label(set, now) {
    if (set.pitch) {
      const at = now || { t: 0, bat: 2, h: Number(set.pitch[0]) };
      return t("ba_stageBat", set.pitch.length - 1 - at.t, tm("ba_h" + at.h), tm("ba_h" + at.bat)) + (set.gap ? " / " + t("ba_open", tm("ba_gap" + set.gap)) : "");
    }
    const at = now || { x: set.at[0], y: set.at[1], time: 0 };
    return t("ba_stageField", at.x + 1, at.y + 1, set.ball[0] + 1, set.ball[1] + 1, tm("ba_to" + goalOf(set)), Math.max(0, set.time - at.time));
  },
  info(set, now) {
    if (set.pitch) return [th("ba_far", set.pitch.length - 1 - (now ? now.t : 0))];
    return [th("ba_time", Math.max(0, set.time - (now ? now.time : 0)))];
  },
});

export const renderBall = screen.render;
export const stopBall = screen.stop;
