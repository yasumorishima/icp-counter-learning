/**
 * 敵の 絵
 */
import { INK, bolt, box, glow, grad, limb, oval, poly, shape } from "./robo-draw";

const eye = (c, x, y, r, o, col = "#ffe14a") => {
  oval(c, x, y, r, r);
  shape(c, "#1a1430", 2.4);
  if (o.hurt) {
    c.beginPath();
    c.moveTo(x - r * 0.5, y - r * 0.5);
    c.lineTo(x + r * 0.5, y + r * 0.5);
    c.moveTo(x + r * 0.5, y - r * 0.5);
    c.lineTo(x - r * 0.5, y + r * 0.5);
    c.strokeStyle = col;
    c.lineWidth = r * 0.3;
    c.stroke();
    return;
  }
  const dx = o.pose === "open" ? Math.sin(o.t * 5) * r * 0.42 : -r * 0.3;
  oval(c, x + dx, y, r * 0.5, r * 0.58);
  shape(c, col, 0);
  oval(c, x + dx - r * 0.12, y - r * 0.18, r * 0.16);
  shape(c, "#fff", 0);
};
const brow = (c, x, y, w, a, col = INK) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  box(c, -w / 2, -3, w, 6, 3);
  shape(c, col, 0);
  c.restore();
};
const rivets = (c, list) => {
  for (const [x, y] of list) {
    oval(c, x, y, 2.4);
    shape(c, "rgba(23,32,58,.55)", 0);
  }
};
const DRAW = {
  ball(c, o) {
    const R = 38;
    c.save();
    c.translate(0, -R);
    c.save();
    c.rotate(-o.roll);
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate(i * Math.PI / 4);
      poly(c, [-8, -R + 3], [0, -R - 11], [8, -R + 3]);
      shape(c, "#f3c531", 2.8);
      c.restore();
    }
    oval(c, 0, 0, R);
    shape(c, "#3f9a56", 3.4);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.rotate(i * Math.PI / 2);
      box(c, -6, -R + 4, 12, 13, 3);
      shape(c, "#2c7040", 0);
      c.restore();
    }
    c.restore();
    oval(c, 0, 0, 25);
    shape(c, grad(c, -18, -20, 14, 22, "#a4e8a0", "#57b86a"), 3);
    eye(c, -5, -2, 14, o);
    if (o.pose !== "open") brow(c, -8, -17, 26, 0.3);
    c.beginPath();
    c.arc(0, 0, R - 5, 3.7, 4.6);
    c.strokeStyle = "rgba(255,255,255,.6)";
    c.lineWidth = 4;
    c.stroke();
    c.restore();
  },
  turtle(c, o) {
    const b = Math.sin(o.t * 6) * 1.4;
    for (const x of [-26, 0, 26]) {
      oval(c, x, -11, 12, 11);
      shape(c, "#4a4f63");
      oval(c, x, -11, 4.5);
      shape(c, "#c9cfdd", 0);
    }
    c.save();
    c.translate(0, b);
    box(c, -46, -34, 92, 18, 9);
    shape(c, "#ffd08a");
    c.save();
    c.translate(-6, -72);
    c.rotate(o.pose === "shot" ? -0.05 : 0.12);
    box(c, -44, -11, 48, 22, 7);
    shape(c, grad(c, 0, -11, 0, 11, "#8c93a8", "#4a5168"));
    box(c, -52, -14, 13, 28, 5);
    shape(c, "#2d3348");
    c.restore();
    c.beginPath();
    c.moveTo(-44, -32);
    c.bezierCurveTo(-42, -92, 42, -92, 46, -32);
    c.closePath();
    shape(c, grad(c, -20, -80, 20, -30, "#ff9b3d", "#d85a1c"), 3.4);
    c.save();
    c.clip();
    for (const [x, y] of [[-2, -56], [-30, -42], [27, -44], [12, -78], [-18, -78]]) {
      c.beginPath();
      for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i * 1.047) * 13, y + Math.sin(i * 1.047) * 13);
      c.closePath();
      shape(c, "#ffc15e", 2.6, "#a33f10");
    }
    c.restore();
    c.beginPath();
    c.moveTo(-40, -34);
    c.quadraticCurveTo(-44, -58, -64, -56);
    c.quadraticCurveTo(-82, -52, -78, -36);
    c.quadraticCurveTo(-74, -26, -44, -24);
    c.closePath();
    shape(c, "#ffd08a");
    eye(c, -63, -44, 8.5, o, "#7df36a");
    brow(c, -64, -55, 21, -0.35);
    c.restore();
  },
  bat(c, o) {
    const f = Math.sin(o.t * 17), y = -42 + Math.sin(o.t * 4) * 4;
    c.save();
    c.translate(0, y);
    for (const s of [1, -1]) {
      c.save();
      c.translate(s * 16, -6);
      c.scale(s, 1);
      c.rotate(-0.18 - f * 0.42);
      c.beginPath();
      c.moveTo(0, -8);
      c.quadraticCurveTo(26, -42, 60, -28);
      c.quadraticCurveTo(50, -16, 54, 2);
      c.quadraticCurveTo(42, -6, 36, 8);
      c.quadraticCurveTo(26, -2, 18, 12);
      c.quadraticCurveTo(12, 4, 0, 8);
      c.closePath();
      shape(c, s > 0 ? "#5a3aa8" : "#7a55d6");
      c.beginPath();
      c.moveTo(4, -6);
      c.lineTo(54, -26);
      c.moveTo(6, -2);
      c.lineTo(36, 4);
      c.strokeStyle = "rgba(20,16,50,.45)";
      c.lineWidth = 2.4;
      c.stroke();
      c.restore();
    }
    for (const s of [1, -1]) {
      poly(c, [s * 6, -22], [s * 21, -46], [s * 24, -14]);
      shape(c, "#7a55d6");
      poly(c, [s * 12, -24], [s * 19, -36], [s * 21, -20]);
      shape(c, "#ff8ac4", 0);
    }
    box(c, -26, -28, 52, 50, 21);
    shape(c, grad(c, -20, -28, 16, 22, "#b397ff", "#6a45c4"), 3.4);
    eye(c, -13, -7, 9.5, o);
    eye(c, 10, -7, 9.5, o);
    brow(c, -14, -18, 18, 0.35);
    brow(c, 11, -18, 18, -0.35);
    c.beginPath();
    c.moveTo(-14, 9);
    c.quadraticCurveTo(-2, 15, 11, 9);
    c.closePath();
    shape(c, "#1a1430", 2);
    poly(c, [-10, 10], [-6, 17], [-3, 11]);
    shape(c, "#fff", 1.4);
    poly(c, [2, 11], [5, 17], [8, 10]);
    shape(c, "#fff", 1.4);
    c.restore();
  },
  coil(c, o) {
    const j = Math.sin(o.t * 5) * 2, ch = o.pose === "charge" || o.pose === "smash";
    box(c, -36, -18, 72, 18, 7);
    shape(c, "#3a4060");
    for (const x of [-22, 0, 22]) {
      oval(c, x, -8, 5);
      shape(c, "#8b95b8", 1.6);
    }
    c.save();
    c.translate(0, j * 0.5);
    for (const s of [1, -1]) {
      const hx = s * (ch ? 44 : 54), hy = ch ? -104 : -40 + j * 3 * s;
      limb(c, s * 26, -56, hx, hy, 24, -s * 0.8, 8, "#5b6684");
      c.save();
      c.translate(hx, hy);
      c.rotate(ch ? 0 : s * -0.6 + Math.PI);
      for (const q of [1, -1]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(q * 15, -5, q * 5, -19);
        c.quadraticCurveTo(q * 6, -8, 0, -4);
        c.closePath();
        shape(c, "#ffd84a", 2.4);
      }
      c.restore();
    }
    c.beginPath();
    c.moveTo(-34, -16);
    c.lineTo(-30, -62);
    c.quadraticCurveTo(0, -84, 30, -62);
    c.lineTo(34, -16);
    c.closePath();
    shape(c, grad(c, -30, 0, 30, 0, "#59c7e8", "#2277b8"), 3.4);
    eye(c, -15, -46, 10.5, o);
    eye(c, 9, -46, 10.5, o);
    brow(c, -16, -58, 20, 0.32);
    brow(c, 10, -58, 20, -0.32);
    box(c, -20, -32, 34, 10, 4);
    shape(c, "#1a1430", 2.2);
    for (let i = 0; i < 4; i++) {
      box(c, -17 + i * 8, -31, 5, 8, 1);
      shape(c, "#fff", 0);
    }
    for (let i = 0; i < 3; i++) {
      box(c, -17 + i * 3, -84 - i * 11, 34 - i * 6, 10, 5);
      shape(c, i % 2 ? "#ffb52e" : "#ffd84a", 2.8);
    }
    oval(c, 0, -122, 11);
    shape(c, ch ? "#fff" : "#ff5d5d", 3);
    if (ch) glow(c, 0, -122, 44, "rgba(255,240,130,.9)");
    if (!o.hurt) {
      bolt(c, -8, -120, -34, -98, o.t, 6, 2);
      bolt(c, 8, -120, 32, -96, o.t, 6, 2, "#fff7a8", 5);
    }
    c.restore();
  },
  king(c, o) {
    const b = Math.sin(o.t * 3.2) * 2.5, ch = o.pose === "charge" || o.pose === "smash", st = Math.sin(o.t * 6), up = (v) => Math.max(0, v) * 6;
    for (const s of [1, -1]) {
      c.save();
      c.translate(s * 30 + 6, -up(st * s));
      box(c, -20, -34, 36, 34, 8);
      shape(c, "#3a3348");
      box(c, -26, -14, 46, 14, 6);
      shape(c, "#8a2030");
      c.restore();
    }
    c.save();
    c.translate(0, b);
    for (const x of [30, 48]) {
      box(c, x - 7, -176, 15, 40, 4);
      shape(c, "#4b4560");
      box(c, x - 10, -180, 21, 9, 3);
      shape(c, "#2d2940");
    }
    const fy = ch ? -168 : -26;
    limb(c, 46, -112, 66, fy - 8, 36, ch ? -0.7 : -0.5, 20, "#6a6280");
    box(c, 46, fy - 22, 42, 36, 10);
    shape(c, "#8a2030", 3.4);
    c.beginPath();
    c.moveTo(-58, -128);
    c.quadraticCurveTo(0, -164, 62, -126);
    c.lineTo(48, -42);
    c.quadraticCurveTo(0, -22, -44, -42);
    c.closePath();
    shape(c, grad(c, -50, -140, 50, -30, "#e8485a", "#8f1730"), 4);
    oval(c, -4, -68, 23, 19);
    shape(c, "#2a1220", 3.4);
    glow(c, -4, -68, 21 + Math.sin(o.t * 9) * 2, ch ? "rgba(255,255,170,1)" : "rgba(255,150,40,.95)");
    c.strokeStyle = INK;
    c.lineWidth = 4;
    for (const x of [-15, -4, 7]) {
      c.beginPath();
      c.moveTo(x, -84);
      c.lineTo(x, -52);
      c.stroke();
    }
    for (const s of [1, -1]) {
      oval(c, s * 54 + 2, -122, 23, 21);
      shape(c, grad(c, 0, -142, 0, -100, "#ffd84a", "#d9951a"), 3.6);
      poly(c, [s * 54 - 6, -141], [s * 58 + 2, -160], [s * 54 + 12, -140]);
      shape(c, "#f4f1e4", 2.8);
    }
    c.save();
    c.translate(-20, -134);
    box(c, -34, -34, 62, 50, 14);
    shape(c, grad(c, 0, -34, 0, 16, "#ff6b74", "#b3263a"), 3.8);
    box(c, -38, -21, 56, 18, 8);
    shape(c, "#1a1430", 3);
    for (const x of [-24, 0]) {
      if (o.hurt) {
        c.beginPath();
        c.moveTo(x - 5, -17);
        c.lineTo(x + 5, -7);
        c.moveTo(x + 5, -17);
        c.lineTo(x - 5, -7);
        c.strokeStyle = "#ffe14a";
        c.lineWidth = 3.4;
        c.stroke();
      } else {
        poly(c, [x - 8, -16], [x + 7, x ? -16 : -13], [x + 5, -7], [x - 6, -7]);
        shape(c, "#ffe14a", 0);
      }
    }
    box(c, -36, 2, 54, 16, 5);
    shape(c, "#e9e4d2", 3);
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(-25 + i * 11, 2);
      c.lineTo(-25 + i * 11, 18);
      c.lineWidth = 2.6;
      c.strokeStyle = INK;
      c.stroke();
    }
    for (const [x, h] of [[-26, 14], [-5, 20], [16, 14]]) {
      poly(c, [x - 9, -33], [x, -33 - h], [x + 9, -33]);
      shape(c, "#ffd84a", 3);
    }
    c.restore();
    limb(c, -52, -112, ch ? -98 : -70, ch ? -160 : -34, 36, ch ? 0.4 : 0.5, 20, "#7a7292");
    const gx = ch ? -122 : -94, gy = ch ? -190 : -50;
    box(c, gx, gy, 46, 40, 11);
    shape(c, grad(c, 0, gy, 0, gy + 40, "#e8485a", "#8f1730"), 3.6);
    for (let i = 0; i < 3; i++) {
      box(c, gx - 4, gy + 4 + i * 11, 12, 9, 4);
      shape(c, "#ffd84a", 2.4);
    }
    rivets(c, [[-34, -48], [30, -48], [34, -108]]);
    c.restore();
  }
};
export const FOE = { ball: { h: 78, w: 40 }, turtle: { h: 88, w: 70 }, bat: { h: 86, w: 44 }, coil: { h: 134, w: 46 }, king: { h: 196, w: 84 } };
export function foe(c, id, x, y, o) {
  c.save();
  c.translate(x, y);
  if (o.rot) {
    c.translate(0, -FOE[id].h / 2);
    c.rotate(o.rot);
    c.translate(0, FOE[id].h / 2);
  }
  if (o.squash) c.scale(1 + o.squash, 1 - o.squash);
  DRAW[id](c, o);
  c.restore();
}
export function shield(c, x, y, h, t, k = 1, broke = 0) {
  c.save();
  c.translate(x, y - h / 2);
  c.scale(k, k);
  const parts = [[-1, -1], [1, -1], [-1, 1], [1, 1]], w = 17, q = h / 2;
  for (const [a, b] of parts) {
    c.save();
    c.translate(a * broke * 46, b * broke * 50 + broke * broke * 60);
    c.rotate(a * b * broke * 1.6);
    c.globalAlpha = 1 - broke;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, b * (q + 6));
    c.quadraticCurveTo(a * w, b * q, a * w, b * q * 0.55);
    c.lineTo(a * w, 0);
    c.closePath();
    shape(c, grad(c, -w, 0, w, 0, "#e9f0fa", "#8fa2c4"), 3.4);
    c.restore();
  }
  if (!broke) {
    oval(c, 0, 0, 8, 12);
    shape(c, "#ffd84a", 3);
    c.beginPath();
    c.moveTo(-10, -q * 0.7);
    c.lineTo(-10, q * 0.5);
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 3;
    c.stroke();
  }
  c.restore();
}
export function mob(c, x, y, t, fly, col = "#e0407a") {
  c.save();
  c.translate(x, y);
  const b = Math.sin(t * 9);
  if (fly) {
    c.translate(0, -86 + Math.sin(t * 5) * 3);
    c.save();
    c.translate(0, -25);
    box(c, -3, -4, 6, 12, 2);
    shape(c, "#5b6684", 2.4);
    c.scale(Math.cos(t * 26), 1);
    box(c, -27, -8, 54, 7, 3.5);
    shape(c, "#e9f0fa", 2.6);
    c.restore();
  } else {
    for (const s of [1, -1]) {
      c.save();
      c.translate(s * 10, -Math.max(0, b * s) * 6);
      box(c, -9, -9, 16, 9, 4);
      shape(c, "#4a4f63", 2.6);
      c.restore();
    }
    c.translate(0, -27 + Math.abs(b) * 2);
  }
  c.beginPath();
  c.arc(0, 0, 20, 0, 7);
  shape(c, col, 3.2);
  c.beginPath();
  c.arc(0, 0, 14, 3.6, 4.7);
  c.strokeStyle = "rgba(255,255,255,.65)";
  c.lineWidth = 3.4;
  c.stroke();
  for (const s of [1, -1]) {
    poly(c, [s * 9, -17], [s * 19, -29], [s * 18, -10]);
    shape(c, "#ffd84a", 2.6);
  }
  oval(c, -6, 0, 9.5, 9.5);
  shape(c, "#fff", 2.6);
  oval(c, -9, 1, 4.4, 5);
  shape(c, INK, 0);
  brow(c, -7, -10, 20, 0.35);
  if (fly) {
    poly(c, [-6, 19], [0, 30], [6, 19]);
    shape(c, "#ffd84a", 2.4);
  }
  c.restore();
}
