/**
 * 野球ロボットの 画面。守備と バッティングの 動きを ブロックで プログラムする。画面の しくみは code-screen（掃除ロボットと 共通）。
 * 試合では ない。動きの 話なので、組んだ とおりに いつも 同じに 動く（持ち主の 方針。2026-12-28）。
 * 開いた ときだけ 読み込む（index.js の import()）。
 */
import { t, th, tm } from "./i18n";
import { createCode } from "./code-screen";
import { run } from "./ball-engine.mjs";
import { PLAYS } from "./ball-plays.mjs";
import { draw, place } from "./ball-view";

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
    wait: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
    higher: '<path d="M4 19h16M12 15V4M7 9l5-5 5 5"/>',
    lower: '<path d="M4 5h16M12 9v11M7 15l5 5 5-5"/>',
    swing: '<path d="M4 20l3-3M7 17L17.500 4.500q2.500-1 3 1.500L9.500 18.500z"/>',
  },
  sets: s => s.sets,
  good: p => ["catch", "out", "hit", "take"].includes(p.kind),
  draw,
  place,
  label(set, now) {
    if (set.pitch) {
      const at = now || { t: 0, bat: 2, h: Number(set.pitch[0]) };
      return t("ba_stageBat", set.pitch.length - 1 - at.t, tm("ba_h" + at.h), tm("ba_h" + at.bat));
    }
    const at = now || { x: set.at[0], y: set.at[1], time: 0 };
    return t("ba_stageField", at.x + 1, at.y + 1, set.ball[0] + 1, set.ball[1] + 1, tm("ba_to" + set.to), Math.max(0, set.time - at.time));
  },
  info(set, now) {
    if (set.pitch) return [th("ba_far", set.pitch.length - 1 - (now ? now.t : 0))];
    return [th("ba_time", Math.max(0, set.time - (now ? now.time : 0)))];
  },
});

export const renderBall = screen.render;
export const stopBall = screen.stop;
