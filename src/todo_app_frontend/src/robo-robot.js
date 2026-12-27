/**
 * ロボの 絵と 動き
 */
import { INK, box, glow, grad, limb, mix, oval, poly, shape } from "./robo-draw";

const P = (o) => ({ hip: 25, lean: 0.05, head: 0, sq: 1, hf: [16, -34], hb: [-13, -34], ff: [8, 0], fb: [-8, 0], tf: 0, tb: 0, rot: 0, eye: "on", ...o });
export const lerp = (A, B, k) => {
  const r = {};
  for (const q in A) r[q] = Array.isArray(A[q]) ? A[q].map((v, i) => mix(v, B[q][i], k)) : typeof A[q] === "number" ? mix(A[q], B[q], k) : k < 0.5 ? A[q] : B[q];
  return r;
};
const keys = (list, u) => {
  if (u <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (u <= list[i][0]) {
    const k = (u - list[i - 1][0]) / (list[i][0] - list[i - 1][0]);
    return lerp(list[i - 1][1], list[i][1], k * k * (3 - 2 * k));
  }
  return list.at(-1)[1];
};
const guardHands = { hf: [20, -44], hb: [2, -42] };
export const POSE = {
  stand: (t) => P({ hip: 25 + Math.sin(t * 4) * 1, head: Math.sin(t * 2) * 0.03 }),
  run: (ph) => {
    const s = Math.sin(ph), k = Math.cos(ph), up = (v) => Math.max(0, v);
    return P({ hip: 25 + Math.abs(k) * 4, lean: 0.24, head: -0.1 + s * 0.03, hf: [4 - s * 20, -38 - up(-s) * 7], hb: [-2 + s * 20, -38 - up(s) * 7], ff: [2 + s * 21, -up(k) * 15], fb: [2 - s * 21, -up(-k) * 15], tf: -s * 0.3 + up(k) * 0.7, tb: s * 0.3 + up(-k) * 0.7 });
  },
  jump: (v) => v > 0 ? P({ hip: 27, lean: 0.12, head: -0.16, hf: [30, -40], hb: [-6, -88], ff: [12, -13], fb: [-12, 0], tf: -0.2, tb: 0.7 }) : P({ hip: 28, lean: 0.02, head: 0.12, hf: [28, -40], hb: [-26, -62], ff: [11, -4], fb: [-6, -9], tf: -0.25, tb: 0.1 }),
  slide: () => P({ hip: 9, lean: -0.95, head: 0.62, hf: [-4, -16], hb: [-32, -4], ff: [34, -3], fb: [22, -8], tf: -0.5, tb: -0.3 }),
  stop: (t) => P({ hip: 21, lean: -0.24, head: 0.12, hf: [20, -46], hb: [-20, -36], ff: [20, 0], fb: [2, 0], tf: -0.45 }),
  beam: (u) => P({ hip: 24, lean: -0.1 - 0.1 * Math.max(0, 1 - u * 2), head: -0.05, hf: [10, -30], hb: [-14, -30], ff: [15, 0], fb: [-13, 0] }),
  punch: (u) => keys([[0, P({ hip: 22, lean: -0.1, hf: [-14, -40], hb: [18, -44], ff: [12, 0], fb: [-14, 0] })], [0.35, P({ hip: 21, lean: -0.22, hf: [-24, -42], hb: [20, -46], ff: [10, 0], fb: [-14, 0] })], [0.55, P({ hip: 21, lean: 0.42, hf: [48, -42], hb: [-14, -34], ff: [24, 0], fb: [-22, 0], tb: 0.4 })], [1, P({ hip: 24, lean: 0.1, hf: [24, -36], hb: [-12, -34], ff: [12, 0], fb: [-12, 0] })]], u),
  kick: () => P({ hip: 27, lean: -0.5, head: 0.3, hf: [18, -34], hb: [-30, -58], ff: [44, -16], fb: [2, -18], tf: -0.2, tb: 0.9 }),
  shield: () => P({ hip: 21, lean: 0.12, ...guardHands, ff: [14, 0], fb: [-14, 0], eye: "tight" }),
  load: (t) => P({ hip: 19 + Math.sin(t * 30) * 0.8, lean: 0.05, hf: [17, -26], hb: [-15, -26], ff: [15, 0], fb: [-15, 0], eye: "tight" }),
  hurt: () => P({ hip: 26, lean: -0.5, head: -0.2, hf: [20, -66], hb: [-28, -58], ff: [20, -10], fb: [2, -4], tf: -0.6, eye: "x" }),
  dizzy: (t) => P({ hip: 10, lean: -0.12, head: Math.sin(t * 5) * 0.16, hf: [12, -12], hb: [-18, -10], ff: [26, 0], fb: [18, -2], tf: -0.5, tb: -0.4, eye: "x" }),
  win: (t) => P({ hip: 25, lean: -0.06, head: -0.1, hf: [15, -30], hb: [-24, -88], ff: [11, 0], fb: [-11, 0], eye: "joy" })
};
const C = { white: "#f6f4ea", shade: "#cfd3dc", main: "#ff7a1a", deep: "#d9560a", glass: "#12304f", light: "#7df3ff", joint: "#5b6684" };
function foot(c, x, y, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(-9, 0);
  c.lineTo(-9, -9);
  c.quadraticCurveTo(-8, -14, -1, -14);
  c.quadraticCurveTo(5, -13, 8, -8);
  c.quadraticCurveTo(15, -8, 15, 0);
  c.closePath();
  shape(c, C.main);
  c.beginPath();
  c.moveTo(-7, -2);
  c.lineTo(13, -2);
  c.strokeStyle = C.deep;
  c.lineWidth = 3;
  c.stroke();
  c.restore();
}
function hand(c, x, y, big = 1) {
  oval(c, x, y, 8.5 * big, 8 * big);
  shape(c, C.main);
  oval(c, x - 2, y - 3, 3 * big, 2 * big);
  shape(c, "rgba(255,255,255,.5)", 0);
}
export function robot(c, x, y, p, o = {}) {
  const t = o.t || 0;
  c.save();
  c.translate(x, y);
  if (p.rot) {
    c.translate(0, -42);
    c.rotate(p.rot);
    c.translate(0, 42);
  }
  if (o.scale) c.scale(o.scale, o.scale);
  const hx = 0, hy = -p.hip, sx = Math.sin(p.lean) * 25, sy = hy - Math.cos(p.lean) * 23;
  if (o.power) glow(c, 4, -44, 66 + Math.sin(t * 16) * 5, "rgba(255,226,80,.75)");
  limb(c, sx - 3, sy + 7, p.hb[0], p.hb[1], 13, 1, 6, C.joint);
  hand(c, ...p.hb);
  limb(c, hx - 5, hy, p.fb[0], p.fb[1] - 11, 9, -0.7, 7, C.joint);
  foot(c, p.fb[0], p.fb[1], p.tb);
  const w = (i) => Math.sin(t * 11 - i * 1.1) * (2 + i * 2.1), bx = sx - 4, by = sy + 2, drag = o.drag ?? 1;
  c.beginPath();
  c.moveTo(bx, by - 5);
  for (let i = 1; i <= 4; i++) c.lineTo(bx - i * 11 * drag, by - 5 + w(i) + (1 - drag) * i * 8);
  c.lineTo(bx - 47 * drag, by + 8 + w(4.4) + (1 - drag) * 34);
  for (let i = 3; i >= 0; i--) c.lineTo(bx - i * 11 * drag, by + 6 + w(i) * 0.8 + (1 - drag) * i * 8);
  c.closePath();
  shape(c, "#e0243c");
  c.save();
  c.translate(hx, hy);
  c.rotate(p.lean);
  box(c, -15, -27, 30, 31, 10);
  shape(c, grad(c, -15, 0, 15, 0, C.shade, C.white));
  box(c, 1, -18, 12, 12, 4);
  shape(c, C.main, 2.2);
  oval(c, 7, -12, 3.2);
  shape(c, o.power ? "#fff" : "#ffd84a", 0);
  c.restore();
  limb(c, hx + 5, hy + 1, p.ff[0], p.ff[1] - 11, 9, -0.7, 7, C.joint);
  foot(c, p.ff[0], p.ff[1], p.tf);
  c.save();
  c.translate(sx + 2, sy + 1);
  c.rotate(p.lean * 0.35 + p.head);
  c.save();
  c.translate(-3, -41);
  c.rotate(-0.16);
  box(c, -4, -9, 8, 14, 2);
  shape(c, "#aeb6c8", 2.6);
  box(c, -12, -17, 24, 10, 4);
  shape(c, grad(c, 0, -17, 0, -7, "#f2f4fa", "#a3adc2"));
  c.beginPath();
  c.moveTo(-5, -12);
  c.lineTo(5, -12);
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
  box(c, -25, -39, 50, 40, 16);
  shape(c, grad(c, 0, -39, 0, 2, "#ffffff", C.white, C.shade));
  oval(c, -14, -18, 8.5, 9.5);
  shape(c, C.main);
  oval(c, -14, -18, 3.4, 4);
  shape(c, C.deep, 0);
  box(c, -4, -30, 31, 20, 9);
  shape(c, C.glass);
  c.save();
  box(c, -4, -30, 31, 20, 9);
  c.clip();
  poly(c, [0, -32], [9, -32], [1, -8], [-8, -8]);
  c.fillStyle = "rgba(255,255,255,.16)";
  c.fill();
  c.restore();
  c.fillStyle = c.strokeStyle = C.light;
  c.lineWidth = 3;
  c.lineCap = "round";
  const e = p.eye;
  if (e === "x") for (const q of [7, 19]) {
    c.beginPath();
    c.moveTo(q - 3, -23);
    c.lineTo(q + 3, -17);
    c.moveTo(q + 3, -23);
    c.lineTo(q - 3, -17);
    c.stroke();
  }
  else if (e === "joy") for (const q of [7, 19]) {
    c.beginPath();
    c.arc(q, -18, 4, 3.4, 6);
    c.stroke();
  }
  else {
    const blink = t % 3.1 < 0.1, h = blink ? 1.2 : e === "tight" ? 3 : 5.4;
    for (const q of [7, 19]) {
      oval(c, q, -20, 3.4, h);
      c.fill();
    }
  }
  c.beginPath();
  c.moveTo(-9, -34);
  c.quadraticCurveTo(0, -36, 11, -35);
  c.strokeStyle = "#fff";
  c.lineWidth = 2.6;
  c.stroke();
  c.restore();
  limb(c, sx + 5, sy + 8, p.hf[0], p.hf[1], 13, 1, 6, C.joint);
  hand(c, p.hf[0], p.hf[1], o.fist || 1);
  if (o.flash) {
    c.globalCompositeOperation = "source-atop";
  }
  c.restore();
}
export const EYE = 58;
