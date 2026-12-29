/**
 * 掃除ロボットの 画面。ブロックを 並べて、部屋の ごみを 全部 取らせる。画面の しくみは code-screen（野球ロボットと 共通）。
 * 開いた ときだけ 読み込む（index.js の import()）。
 */
import { t, th, tm } from "./i18n";
import { createCode } from "./code-screen";
import { facing, readRoom, run } from "./clean-engine.mjs";
import { ROOMS } from "./clean-rooms.mjs";
import { drawRoom, place, toolIcon } from "./clean-view";
import { SIZES, blankRoom, flawOfRoom, paintRoom, resizeRoom } from "./make-sets.mjs";

const screen = createCode({
  p: "cl", body: "clean-body", key: "clean-robot.v1", stages: ROOMS, groups: ["order", "loop", "sensor", "train", "until", "dirt2", "make", "big"], link: ["#/program/free", "cl_free"], run,
  icon: {
    fwd: '<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500"/>',
    right: '<path d="M6 20v-7a5 5 0 0 1 5-5h8M14.500 3.500L19 8l-4.500 4.500"/>',
    left: '<path d="M18 20v-7a5 5 0 0 0-5-5H5M9.500 3.500L5 8l4.500 4.500"/>',
  },
  /** 向きが 決まらない ときの 絵（どちらを 向いて いても 合う） */
  plain: {
    fwd: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1.500"/>',
    right: '<path d="M5.500 8.500a8 8 0 1 1-1 6M19.500 3v5.500H14" transform="translate(1 0)"/>',
    left: '<path d="M5.500 8.500a8 8 0 1 1-1 6M19.500 3v5.500H14" transform="matrix(-1 0 0 1 23 0)"/>',
  },
  path: "#/program/robot",
  maker: {
    kinds: ["c"], keys: [], groupOf: () => "", kindOf: () => "c",
    blank: (_, like) => blankRoom(like && [like[0].length, like.length]),
    tools: () => [[".", "dust"], ["T", "T"], ["S", "S"], ["B", "B"], ["P", "P"], ["C", "C"], ["bot", "bot"], [" ", "floor"]].map(([id, name]) => ({ id, name, icon: toolIcon(id) })),
    grid: (_, rows) => [rows[0].length, rows.length],
    cell: (_, rows, x, y) => { const c = [Math.floor(x / 100), Math.floor(y / 100)]; return rows[c[1]]?.[c[0]] === undefined ? null : c; },
    step: (_, rows, x, y, dx, dy) => [Math.max(0, Math.min(rows[0].length - 1, x + dx)), Math.max(0, Math.min(rows.length - 1, y + dy))],
    center: (_, rows, x, y) => [x * 100 + 50, y * 100 + 50, 96],
    at: (_, rows, x, y) => "t_" + ({ ".": "dust", " ": "floor" }[rows[y][x]] || ("^>v<".includes(rows[y][x]) ? "bot" : rows[y][x])),
    toggle: (_, rows, x, y, tool) => (rows[y][x] === tool ? " " : tool),
    paint: (_, rows, x, y, tool) => paintRoom(rows, x, y, tool),
    drags: (_, tool) => tool !== "bot",
    guide: () => "", view: () => "",
    options: (_, rows) => [{ title: "size", items: SIZES.map((s, i) => ({ name: "size" + i, on: rows[0].length === s[0], to: () => resizeRoom(rows, s) })) }],
    flaw: sets => sets.map(flawOfRoom).find(Boolean) || "",
  },
  sets: s => s.rooms,
  facing,
  turned: p => (p.d + (p.kind === "right" ? 3 : p.kind === "left" ? 1 : 0)) % 4,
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
