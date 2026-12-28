/**
 * 掃除ロボットの 画面。ブロックを 並べて、部屋の ごみを 全部 取らせる。画面の しくみは code-screen（野球ロボットと 共通）。
 * 開いた ときだけ 読み込む（index.js の import()）。
 */
import { t, th, tm } from "./i18n";
import { createCode } from "./code-screen";
import { readRoom, run } from "./clean-engine.mjs";
import { ROOMS } from "./clean-rooms.mjs";
import { drawRoom, place } from "./clean-view";

const screen = createCode({
  p: "cl", body: "clean-body", key: "clean-robot.v1", stages: ROOMS, groups: ["order", "loop", "sensor"], link: ["#/program/free", "cl_free"], run,
  icon: {
    fwd: '<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500"/>',
    right: '<path d="M6 20v-7a5 5 0 0 1 5-5h8M14.500 3.500L19 8l-4.500 4.500"/>',
    left: '<path d="M18 20v-7a5 5 0 0 0-5-5H5M9.500 3.500L5 8l4.500 4.500"/>',
  },
  sets: s => s.rooms,
  good: p => !!p.ate,
  draw: drawRoom,
  place,
  label(rows, now) {
    const room = readRoom(rows), at = now || { ...room.start, left: room.dirt.length };
    return t("cl_stage", at.x + 1, at.y + 1, tm("cl_d" + at.d), at.left);
  },
  info: (rows, now) => [th("cl_dirt", now ? now.left : readRoom(rows).dirt.length), ...(now ? [th("cl_battery", now.battery)] : [])],
});

export const renderClean = screen.render;
export const stopClean = screen.stop;
