/** 自分で 絵を 描く 窓。できた 絵は PNG の 文字列で 返す（端末の 中だけ） */
import { t, tm } from "./i18n";
import { COLORS } from "./program-blocks.mjs";
import { PNG_SCALE, pictureOf } from "./program-stage";
import { confirmBox, el, openPanel } from "./program-dialog";

const TOOLS = ["penTool", "line", "rect", "circle", "fill", "eraser"];
const ICONS = {
  penTool: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  line: '<path d="M4 20 20 4"/>',
  rect: '<rect x="4" y="6" width="16" height="12"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  fill: '<path d="M5 12 12 5l7 7-7 7zM5 12h14M20 16q2 3 0 4q-2-1 0-4z"/>',
  eraser: '<path d="M8 20 3 15 14 4l6 6-10 10zM8 9l7 7M8 20h12"/>',
};
const WIDTHS = [["thin", 4], ["medium", 12], ["thick", 30]];
const SPRITE_PX = 240;

/** costume を わたすと、その 上に 描き足す。できたら PNG、やめたら null */
export async function paint({ backdrop = false, costume = null } = {}) {
  const base = costume ? await pictureOf(costume).done : null;
  const w = backdrop ? 720 : base ? Math.max(SPRITE_PX, base.mask.w * PNG_SCALE) : SPRITE_PX;
  const h = backdrop ? 540 : base ? Math.max(SPRITE_PX, base.mask.h * PNG_SCALE) : SPRITE_PX;
  const title = costume ? "pg_edit" : "pg_paint";
  return openPanel({ plain: t(title), marked: tm(title) }, (body, close) => {
    const canvas = el("canvas", { class: "pg-paint" + (backdrop ? " is-backdrop" : ""), width: w, height: h, role: "img", "aria-label": t("pg_canvas") });
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.lineCap = "round";
    g.lineJoin = "round";
    if (base && base.ready) {
      const bw = base.mask.w * PNG_SCALE, bh = base.mask.h * PNG_SCALE;
      g.drawImage(base.img, ...(backdrop ? [0, 0, w, h] : [(w - bw) / 2, (h - bh) / 2, bw, bh]));
    } else if (backdrop) { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); }

    const state = { tool: "penTool", color: "#ef4444", width: 12 };
    const past = [];
    let drawn = false;
    body.unsaved = () => drawn;
    const keep = () => { past.push(g.getImageData(0, 0, w, h)); if (past.length > 15) past.shift(); drawn = true; undo.disabled = false; };

    const group = (label, buttons) => el("div", { class: "pg-tools", role: "group", "aria-label": t(label) }, ...buttons);
    const press = (list, on) => list.forEach(b => b.setAttribute("aria-pressed", String(b === on)));
    const tools = TOOLS.map(id => {
      const b = el("button", { type: "button", class: "pg-tool", "aria-label": t("pg_" + id), "aria-pressed": String(id === state.tool), onclick: () => { state.tool = id; press(tools, b); } });
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id]}</svg>`;
      return b;
    });
    const colors = COLORS.map(([hex, name]) => {
      const b = el("button", { type: "button", class: "pg-color", style: `--c:${hex}`, "aria-label": t("pc_" + name), "aria-pressed": String(hex === state.color), onclick: () => { state.color = hex; press(colors, b); } });
      return b;
    });
    const widths = WIDTHS.map(([name, px]) => {
      const b = el("button", { type: "button", class: "pg-tool", "aria-label": t("pg_" + name), "aria-pressed": String(px === state.width), onclick: () => { state.width = px; press(widths, b); } });
      b.append(el("i", { class: "pg-width", style: `--w:${Math.round(px / 2) + 2}px` }));
      return b;
    });
    const undo = el("button", { type: "button", class: "btn-ghost", marked: tm("pg_undo"), disabled: true, onclick: () => {
      const last = past.pop();
      if (last) g.putImageData(last, 0, 0);
      undo.disabled = !past.length;
    } });
    const clear = el("button", { type: "button", class: "btn-ghost", marked: tm("pg_clear"), onclick: () => {
      keep();
      g.clearRect(0, 0, w, h);
      if (backdrop) { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); }
    } });

    let from = null, last = null, before = null, finger = null;
    const at = e => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h]; };
    const style = () => {
      g.globalCompositeOperation = state.tool === "eraser" && !backdrop ? "destination-out" : "source-over";
      g.strokeStyle = state.tool === "eraser" ? "#ffffff" : state.color;
      g.lineWidth = state.width;
    };
    const stroke = (a, b) => { style(); g.beginPath(); g.moveTo(...a); g.lineTo(b[0], b[1] + 0.01); g.stroke(); g.globalCompositeOperation = "source-over"; };
    canvas.addEventListener("pointerdown", e => {
      if (finger !== null) return;
      e.preventDefault();
      keep();
      const p = at(e);
      if (state.tool === "fill") { flood(g, w, h, p, state.color); return; }
      finger = e.pointerId;
      canvas.setPointerCapture(finger);
      from = last = p;
      before = past[past.length - 1];
      if (state.tool === "penTool" || state.tool === "eraser") stroke(p, p);
    });
    canvas.addEventListener("pointermove", e => {
      if (e.pointerId !== finger) return;
      const p = at(e);
      if (state.tool === "penTool" || state.tool === "eraser") { stroke(last, p); last = p; return; }
      g.putImageData(before, 0, 0);
      style();
      g.beginPath();
      if (state.tool === "line") { g.moveTo(...from); g.lineTo(...p); }
      if (state.tool === "rect") g.rect(Math.min(from[0], p[0]), Math.min(from[1], p[1]), Math.abs(p[0] - from[0]), Math.abs(p[1] - from[1]));
      if (state.tool === "circle") g.ellipse((from[0] + p[0]) / 2, (from[1] + p[1]) / 2, Math.abs(p[0] - from[0]) / 2, Math.abs(p[1] - from[1]) / 2, 0, 0, Math.PI * 2);
      g.stroke();
    });
    const end = e => { if (e.pointerId === finger) finger = null; };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);

    body.append(
      group("pg_tools", [...tools, ...widths]), group("pg_colors", colors), canvas,
      el("div", { class: "pg-row" }, undo, clear, el("button", { type: "button", class: "btn-ghost pg-main-btn", marked: tm("pg_done"), onclick: () => close(canvas.toDataURL("image/png")) })),
    );
  }, { wide: true, leave: () => confirmBox({ plain: t("pg_leaveAsk"), marked: tm("pg_leaveAsk") }, "pg_leave") });
}

/** 同じ 色で つながった 所を ぬる */
function flood(g, w, h, [px, py], color) {
  const x0 = Math.floor(px), y0 = Math.floor(py);
  if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return;
  const image = g.getImageData(0, 0, w, h), d = image.data, n = parseInt(color.slice(1), 16);
  const s = (y0 * w + x0) * 4, was = [d[s], d[s + 1], d[s + 2], d[s + 3]];
  const seen = new Uint8Array(w * h);
  const same = i => (was[3] < 40 ? d[i * 4 + 3] < 200
    : d[i * 4 + 3] >= 40 && Math.abs(d[i * 4] - was[0]) + Math.abs(d[i * 4 + 1] - was[1]) + Math.abs(d[i * 4 + 2] - was[2]) < 90);
  const todo = [y0 * w + x0];
  seen[todo[0]] = 1;
  while (todo.length) {
    const i = todo.pop(), x = i % w;
    d[i * 4] = n >> 16; d[i * 4 + 1] = (n >> 8) & 255; d[i * 4 + 2] = n & 255; d[i * 4 + 3] = 255;
    for (const [j, inside] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, i >= w], [i + w, i < w * (h - 1)]]) {
      if (inside && !seen[j]) { seen[j] = 1; if (same(j)) todo.push(j); }
    }
  }
  g.putImageData(image, 0, 0);
}
