/**
 * 面の 背景・地面・置いて ある もの
 */
import { INK, bolt, box, glow, grad, oval, poly, rnd, shape } from "./robo-draw";

export const VH = 300;
export const GY = 238;
export const SKY = { field: "#3aa9ee", canyon: "#f2803a", sky: "#2b2f86", plant: "#1d1440", castle: "#1c0f24" };
const tiles = (cam, f, step, vw, draw, pad = 1) => {
  const o = cam * f;
  for (let i = Math.floor(o / step) - pad; i <= Math.ceil((o + vw) / step) + pad; i++) draw(i * step - o, i);
};
const cloud = (c, x, y, s, col, low) => {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.beginPath();
  c.arc(0, 0, 18, 0, 7);
  c.arc(22, -9, 24, 0, 7);
  c.arc(50, -2, 20, 0, 7);
  c.arc(70, 5, 12, 0, 7);
  c.rect(-2, 2, 74, 15);
  c.fillStyle = low;
  c.fill();
  c.beginPath();
  c.arc(0, -3, 16, 0, 7);
  c.arc(22, -12, 22, 0, 7);
  c.arc(50, -5, 18, 0, 7);
  c.fillStyle = col;
  c.fill();
  c.restore();
};
const hills = (c, cam, f, vw, base, amp, len, top, low) => {
  const o = cam * f;
  c.beginPath();
  c.moveTo(0, VH);
  for (let x = 0; x <= vw + 8; x += 8) {
    const u = (x + o) / len;
    c.lineTo(x, base - amp * (Math.sin(u) * 0.6 + Math.sin(u * 2.3 + 1.4) * 0.4));
  }
  c.lineTo(vw + 8, VH);
  c.closePath();
  c.fillStyle = grad(c, 0, base - amp, 0, base + 60, top, low);
  c.fill();
};
const flat = (c, col) => {
  c.fillStyle = col;
  c.fill();
};
const SCENE = {
  field(c, cam, vw, t) {
    c.fillStyle = grad(c, 0, 0, 0, 230, "#3aa9ee", "#8ed8fb", "#e4f8ff");
    c.fillRect(0, 0, vw, VH);
    glow(c, vw * 0.8, 52, 90, "rgba(255,250,200,.9)");
    oval(c, vw * 0.8, 52, 22);
    flat(c, "#fffbe0");
    tiles(cam + t * 40, 0.08, 190, vw, (x, i) => cloud(c, x + rnd(i) * 70, 44 + rnd(i + 9) * 62, 0.7 + rnd(i + 4) * 0.6, "#fff", "#d4ecfa"));
    hills(c, cam, 0.14, vw, 178, 26, 120, "#8fd6c4", "#6fc2ae");
    hills(c, cam, 0.26, vw, 204, 24, 84, "#6fca78", "#4fae62");
    tiles(cam, 0.26, 260, vw, (x, i) => {
      const bx = x + rnd(i) * 90, by = 184 + rnd(i + 3) * 8;
      poly(c, [bx - 9, by + 30], [bx - 5, by - 28], [bx + 5, by - 28], [bx + 9, by + 30]);
      flat(c, "#fdf7ea");
      poly(c, [bx + 1, by + 30], [bx + 1, by - 28], [bx + 5, by - 28], [bx + 9, by + 30]);
      flat(c, "#dccfb6");
      poly(c, [bx - 8, by - 27], [bx, by - 39], [bx + 8, by - 27]);
      flat(c, "#e8604c");
      c.save();
      c.translate(bx, by - 28);
      c.rotate(t * 0.9 + i);
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI / 2);
        poly(c, [1, -2], [30, -7], [30, 3], [1, 2]);
        flat(c, "#fff");
      }
      c.restore();
    });
    tiles(cam, 0.5, 74, vw, (x, i) => {
      const h = 34 + rnd(i) * 26, bx = x + rnd(i + 5) * 30;
      box(c, bx - 4, GY - h * 0.5, 8, h * 0.5, 2);
      flat(c, "#7a5236");
      oval(c, bx, GY - h * 0.75, h * 0.42, h * 0.46);
      flat(c, "#2f9455");
      oval(c, bx - h * 0.1, GY - h * 0.86, h * 0.26, h * 0.26);
      flat(c, "#4bb86b");
    });
  },
  canyon(c, cam, vw, t) {
    c.fillStyle = grad(c, 0, 0, 0, 230, "#f2803a", "#ffb660", "#ffe6a8");
    c.fillRect(0, 0, vw, VH);
    glow(c, vw * 0.72, 96, 120, "rgba(255,246,190,.95)");
    oval(c, vw * 0.72, 96, 34);
    flat(c, "#fff6cf");
    tiles(cam + t * 24, 0.06, 230, vw, (x, i) => {
      box(c, x + rnd(i) * 60, 40 + rnd(i + 2) * 60, 110, 9, 5);
      flat(c, "rgba(255,240,205,.7)");
      box(c, x + 24 + rnd(i) * 60, 52 + rnd(i + 2) * 60, 74, 7, 4);
      flat(c, "rgba(255,240,205,.5)");
    });
    const mesa = (f, step, base, hh, a, b, top) => tiles(cam, f, step, vw, (x, i) => {
      const w = step * (0.5 + rnd(i) * 0.4), h = hh * (0.55 + rnd(i + 7) * 0.6), bx = x + rnd(i + 3) * step * 0.3;
      poly(c, [bx - 14, base + 40], [bx + 6, base - h + 9], [bx + 12, base - h], [bx + w - 12, base - h], [bx + w - 4, base - h + 11], [bx + w + 16, base + 40]);
      flat(c, a);
      poly(c, [bx + w * 0.62, base + 40], [bx + w * 0.66, base - h], [bx + w - 12, base - h], [bx + w - 4, base - h + 11], [bx + w + 16, base + 40]);
      flat(c, b);
      for (let k = 1; k < 4; k++) {
        c.fillStyle = top;
        c.fillRect(bx + 8 - k * 3, base - h + k * h * 0.24, w * 0.52, 4);
      }
    });
    mesa(0.12, 170, 196, 90, "#e8955a", "#d27c48", "rgba(255,214,150,.45)");
    c.fillStyle = "#dd8a4e";
    c.fillRect(0, 196, vw, 60);
    mesa(0.3, 230, 226, 118, "#c9622f", "#a84a22", "rgba(255,190,120,.4)");
    c.fillStyle = "#b5562a";
    c.fillRect(0, 222, vw, 40);
    tiles(cam, 0.55, 150, vw, (x, i) => {
      const h = 40 + rnd(i) * 26, bx = x + rnd(i + 2) * 60;
      c.lineCap = "round";
      c.strokeStyle = "#2f7d55";
      c.lineWidth = 13;
      c.beginPath();
      c.moveTo(bx, GY);
      c.lineTo(bx, GY - h);
      c.moveTo(bx, GY - h * 0.4);
      c.quadraticCurveTo(bx + 19, GY - h * 0.4, bx + 19, GY - h * 0.72);
      c.moveTo(bx, GY - h * 0.28);
      c.quadraticCurveTo(bx - 17, GY - h * 0.28, bx - 17, GY - h * 0.55);
      c.stroke();
      c.strokeStyle = "#4fa873";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(bx - 3, GY - 4);
      c.lineTo(bx - 3, GY - h);
      c.stroke();
    });
  },
  sky(c, cam, vw, t) {
    c.fillStyle = grad(c, 0, 0, 0, 240, "#2b2f86", "#6b56c4", "#f08fb8", "#ffd2a8");
    c.fillRect(0, 0, vw, VH);
    for (let i = 0; i < 46; i++) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i));
      c.fillStyle = `rgba(255,255,255,${a * 0.9})`;
      const r = 0.7 + rnd(i) * 1.3;
      c.fillRect((rnd(i + 20) * 900 - cam * 0.02 % 900 + 900) % 900, rnd(i + 60) * 110, r * 1.5, r * 1.5);
    }
    glow(c, vw * 0.7, 64, 90, "rgba(255,250,220,.6)");
    oval(c, vw * 0.7, 64, 30);
    flat(c, "#fff4d0");
    for (const [x, y, r] of [[-9, -6, 7], [9, 6, 5], [4, -13, 3.5]]) {
      oval(c, vw * 0.7 + x, 64 + y, r);
      flat(c, "#eddcae");
    }
    tiles(cam, 0.12, 300, vw, (x, i) => {
      const y = 120 + rnd(i) * 40, bx = x + rnd(i + 3) * 120;
      c.beginPath();
      c.moveTo(bx - 52, y);
      c.quadraticCurveTo(bx, y + 62, bx + 52, y);
      c.closePath();
      flat(c, "#7a4f9e");
      box(c, bx - 56, y - 7, 112, 12, 6);
      flat(c, "#8fd6b0");
      for (const [q, h] of [[-22, 26], [2, 40], [24, 20]]) {
        box(c, bx + q - 8, y - 6 - h, 16, h, 3);
        flat(c, "#c7a8e8");
        poly(c, [bx + q - 11, y - 5 - h], [bx + q, y - 20 - h], [bx + q + 11, y - 5 - h]);
        flat(c, "#ff7fa0");
      }
    });
    tiles(cam + t * 30, 0.2, 170, vw, (x, i) => cloud(c, x + rnd(i) * 50, 168 + rnd(i + 5) * 34, 1.25, "#ffd9e6", "#e39ccb"));
    tiles(cam + t * 40, 0.45, 130, vw, (x, i) => cloud(c, x + rnd(i) * 40, 214 + rnd(i + 5) * 20, 1.5, "#fff2f4", "#f2b6d4"));
  },
  plant(c, cam, vw, t) {
    c.fillStyle = grad(c, 0, 0, 0, 240, "#1d1440", "#3b2370", "#6b36a0");
    c.fillRect(0, 0, vw, VH);
    tiles(cam, 0.1, 120, vw, (x, i) => {
      const h = 90 + rnd(i) * 80;
      box(c, x, 232 - h, 84, h + 20, 4);
      flat(c, "#2f1f60");
      for (let k = 0; k < 12; k++) if (rnd(i * 13 + k) > 0.45) {
        c.fillStyle = "#ffcf5a";
        c.globalAlpha = 0.55;
        c.fillRect(x + 10 + k % 4 * 18, 246 - h + Math.floor(k / 4) * 22, 9, 11);
        c.globalAlpha = 1;
      }
      if (rnd(i + 2) > 0.4) {
        box(c, x + 54, 232 - h - 44, 17, 50, 3);
        flat(c, "#2f1f60");
        for (let q = 0; q < 3; q++) {
          const u = (t * 0.25 + q / 3 + rnd(i)) % 1;
          oval(c, x + 62 + u * 40, 186 - h - u * 52, 8 + u * 16);
          flat(c, `rgba(190,160,230,${0.3 * (1 - u)})`);
        }
      }
    });
    tiles(cam, 0.3, 210, vw, (x, i) => {
      c.strokeStyle = "#4c2f8c";
      c.lineWidth = 15;
      c.lineCap = "butt";
      c.lineJoin = "round";
      const y = 128 + rnd(i) * 50;
      c.beginPath();
      c.moveTo(x - 6, y);
      c.lineTo(x + 90, y);
      c.lineTo(x + 90, y + 46);
      c.lineTo(x + 212, y + 46);
      c.lineTo(x + 212, 128 + rnd(i + 1) * 50);
      c.stroke();
      c.strokeStyle = "rgba(255,255,255,.14)";
      c.lineWidth = 3;
      c.stroke();
      box(c, x + 78, y - 12, 24, 24, 5);
      flat(c, "#6a45b8");
      oval(c, x + 90, y, 7);
      flat(c, "#ffb52e");
    });
    tiles(cam, 0.55, 260, vw, (x, i) => {
      box(c, x + 30, 168, 74, 80, 10);
      flat(c, "#35d0c8");
      c.globalAlpha = 0.75;
      box(c, x + 36, 176 + Math.sin(t * 2 + i) * 4, 62, 70, 6);
      flat(c, "#9ff7e6");
      c.globalAlpha = 1;
      for (let k = 0; k < 4; k++) {
        const u = (t * 0.5 + k * 0.27 + rnd(i)) % 1;
        oval(c, x + 46 + k * 13, 238 - u * 56, 3 + k % 2 * 2);
        flat(c, "rgba(255,255,255,.7)");
      }
      box(c, x + 24, 160, 86, 13, 5);
      flat(c, "#5f47a8");
      const by = 100 + rnd(i) * 20, a = x + 160;
      c.strokeStyle = "#241a4c";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(a, 0);
      c.lineTo(a, by);
      c.stroke();
      glow(c, a, by + 12, 60, "rgba(255,214,110,.42)");
      poly(c, [a - 18, by + 10], [a - 7, by - 4], [a + 7, by - 4], [a + 18, by + 10]);
      flat(c, "#ffb52e");
    });
  },
  castle(c, cam, vw, t) {
    c.fillStyle = grad(c, 0, 0, 0, 240, "#1c0f24", "#5c1730", "#c8402c", "#ffa545");
    c.fillRect(0, 0, vw, VH);
    const fl = Math.sin(t * 0.8) > 0.985;
    if (fl) {
      c.fillStyle = "rgba(255,230,200,.3)";
      c.fillRect(0, 0, vw, VH);
    }
    tiles(cam + t * 26, 0.08, 150, vw, (x, i) => cloud(c, x + rnd(i) * 50, 26 + rnd(i + 5) * 40, 1.5, "#4a1c34", "#33122a"));
    tiles(cam, 0.12, 200, vw, (x, i) => {
      const h = 100 + rnd(i) * 50, w = 60;
      const y = 226;
      for (const [q, hh, ww] of [[0, h, 34], [w - 8, h * 0.74, 28], [-26, h * 0.6, 24]]) {
        box(c, x + q, y - hh, ww, hh + 20, 1);
        flat(c, "#3a1230");
        poly(c, [x + q - 5, y - hh], [x + q + ww / 2, y - hh - 34], [x + q + ww + 5, y - hh]);
        flat(c, "#2a0c24");
        box(c, x + q + ww / 2 - 4, y - hh + 14, 8, 14, 4);
        flat(c, "#ffb54a");
      }
    });
    hills(c, cam, 0.2, vw, 226, 14, 60, "#5a1a2c", "#3a1020");
    tiles(cam, 0.5, 190, vw, (x, i) => {
      const a = x + 40;
      box(c, a, 96, 30, 150, 2);
      c.fillStyle = grad(c, a, 0, a + 30, 0, "#6a3a4c", "#3d1c30");
      c.fill();
      box(c, a - 7, 86, 44, 13, 3);
      flat(c, "#7d4a58");
      box(c, a - 7, 226, 44, 14, 3);
      flat(c, "#7d4a58");
      const s = Math.sin(t * 2.4 + i) * 4;
      poly(c, [a + 62, 70], [a + 104, 70], [a + 104 + s, 142], [a + 83 + s, 158], [a + 62 + s, 142]);
      flat(c, "#b3263a");
      oval(c, a + 83 + s * 0.6, 108, 11);
      flat(c, "#ffd84a");
      c.fillStyle = "#3d1c30";
      c.fillRect(a + 56, 64, 54, 7);
    });
    for (let i = 0; i < 22; i++) {
      const u = (t * (0.12 + rnd(i) * 0.14) + rnd(i + 8)) % 1;
      c.globalAlpha = 1 - u;
      c.fillStyle = "#ffc45a";
      c.fillRect(((rnd(i + 30) * 700 - cam * 0.4) % 700 + 700) % 700, 240 - u * 220, 2.6, 2.6);
      c.globalAlpha = 1;
    }
  }
};
const G = {
  // 地面: 上、上の かげ、土、土の もよう、穴の 底
  field: ["#7fd654", "#4aa83a", "#b9773f", "#9a5d2e", "#5fc0ee", "#dff4ff"],
  canyon: ["#ffcf7d", "#e39a45", "#c4632f", "#a34a22", "#7a2f1a", "#ff9a3a"],
  sky: ["#fff4fb", "#f2b8dc", "#b98ae0", "#9a68cc", "#7a5ad0", "#ffc9dc"],
  plant: ["#aab4d8", "#6a74a4", "#434a78", "#333963", "#160e30", "#53f0c0"],
  castle: ["#c9b4a8", "#8f6f6c", "#5a3440", "#432430", "#4a0c10", "#ff7a1a"]
};
export function backdrop(c, id, cam, vw, t) {
  SCENE[id](c, cam, vw, t);
}
export function ground(c, id, cam, vw, pits, t) {
  const [top, edge, soil, dark, b0, b1] = G[id];
  c.save();
  c.translate(-cam, 0);
  const L = cam - 20, R = cam + vw + 20;
  let x = L;
  for (const [a, b] of pits) if (b > L && a < R) {
    c.save();
    c.beginPath();
    c.rect(a, GY - 1, b - a, VH - GY + 92);
    c.clip();
    c.fillStyle = grad(c, 0, GY, 0, VH, b0, b1);
    c.fillRect(a, GY - 2, b - a, 160);
    if (id === "castle" || id === "canyon" || id === "plant") {
      c.beginPath();
      c.moveTo(a, VH + 4);
      for (let q = a; q <= b + 6; q += 6) c.lineTo(q, 278 + Math.sin(q * 0.09 + t * 3) * 3.4);
      c.lineTo(b + 6, VH + 4);
      c.closePath();
      flat(c, b1);
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.7 + i * 0.29) % 1;
        oval(c, a + (b - a) * rnd(i + a), 282 - u * 18, 3 * (1 - u) + 1);
        flat(c, "rgba(255,255,255,.55)");
      }
    } else {
      cloud(c, a + 14 + Math.sin(t) * 5, 290, 0.8, "#fff", "#e3ecfa");
      cloud(c, a + (b - a) * 0.6, 296, 0.9, "#fff", "#e3ecfa");
    }
    c.fillStyle = "rgba(20,20,50,.28)";
    c.fillRect(a, GY, 9, 70);
    c.restore();
  }
  const seg = (a, b) => {
    if (b <= a) return;
    c.save();
    c.beginPath();
    c.rect(a, GY, b - a, VH - GY + 94);
    c.clip();
    c.fillStyle = soil;
    c.fillRect(a, GY, b - a, VH - GY + 94);
    for (let i = Math.floor(a / 46); i <= b / 46; i++) {
      const q = i * 46;
      if (id === "plant") {
        c.fillStyle = dark;
        c.fillRect(q, GY + 26, 42, 40);
        c.fillStyle = "#ffcf3a";
        poly(c, [q, GY + 14], [q + 12, GY + 14], [q + 4, GY + 24], [q - 8, GY + 24]);
        c.fill();
        oval(c, q + 8, GY + 33, 2.4);
        flat(c, "#8b95c4");
      } else if (id === "castle") {
        c.fillStyle = dark;
        c.fillRect(q + 2, GY + 18, 42, 17);
        c.fillRect(q - 21, GY + 38, 42, 17);
      } else {
        oval(c, q + rnd(i) * 30, GY + 27 + rnd(i + 3) * 26, 5 + rnd(i + 5) * 7, 4 + rnd(i + 6) * 3);
        flat(c, dark);
      }
    }
    c.fillStyle = edge;
    c.fillRect(a, GY, b - a, 15);
    c.fillStyle = top;
    c.fillRect(a, GY, b - a, 9);
    if (id === "field" || id === "canyon" || id === "sky") {
      c.beginPath();
      for (let i = Math.floor(a / 15) - 1; i <= b / 15 + 1; i++) c.arc(i * 15 + 7, GY + 8, 7.6, 0, Math.PI);
      c.fillStyle = top;
      c.fill();
    }
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(a, VH + 96);
    c.lineTo(a, GY);
    c.lineTo(b, GY);
    c.lineTo(b, VH + 96);
    c.stroke();
  };
  for (const [a, b] of pits) {
    if (b < L || a > R) continue;
    seg(x, a);
    x = b;
  }
  seg(x, R);
  if (id === "field") for (let i = Math.floor(L / 58); i <= R / 58; i++) {
    const q = i * 58 + rnd(i) * 34;
    if (pits.some(([a, b]) => q > a - 9 && q < b + 9)) continue;
    if (rnd(i + 2) > 0.45) {
      const s = Math.sin(t * 2.4 + i) * 1.6;
      c.strokeStyle = "#3f9a36";
      c.lineWidth = 2.6;
      c.beginPath();
      for (const k of [-4, 0, 4]) {
        c.moveTo(q + k, GY - 1);
        c.lineTo(q + k * 1.7 + s, GY - 9 + Math.abs(k) * 0.5);
      }
      c.stroke();
    } else {
      oval(c, q, GY - 9, 3.8);
      flat(c, i % 2 ? "#ff7aa2" : "#fff");
      oval(c, q, GY - 9, 1.6);
      flat(c, "#ffd84a");
      c.fillStyle = "#3f9a36";
      c.fillRect(q - 1, GY - 6, 2, 5);
    }
  }
  c.restore();
}
export function thing(c, kind, x, t, o = {}) {
  c.save();
  c.translate(x, GY);
  if (kind === "box" || kind === "tall") {
    const n = kind === "tall" ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const m = kind === "tall", s = m ? 36 : 44, y = -s * (i + 1);
      box(c, -s / 2, y, s, s, 5);
      shape(c, m ? grad(c, 0, y, s / 2, y + s, "#b9c4de", "#7484ab") : grad(c, 0, y, s / 2, y + s, "#f0b368", "#c57f38"), 3.4);
      box(c, -s / 2 + 6, y + 6, s - 12, s - 12, 3);
      shape(c, m ? "#93a2c6" : "#d9944a", 2.4, m ? "#55648c" : "#8a5220");
      if (m) {
        oval(c, 0, y + 18, 6);
        shape(c, "#5b6a94", 0);
        for (const [a, b] of [[-13, 5], [13, 5], [-13, 31], [13, 31]]) {
          oval(c, a, y + b, 1.9);
          flat(c, "#e9f0fa");
        }
      } else {
        c.beginPath();
        c.moveTo(-14, y + 36);
        c.lineTo(14, y + 8);
        c.strokeStyle = "#8a5220";
        c.lineWidth = 5;
        c.stroke();
      }
    }
  }
  if (kind === "low") {
    const w = 66, b = -52, up = o.up || 0;
    c.translate(0, -up * 60);
    for (const s of [-1, 1]) {
      box(c, s * w - 6, -1120, 12, 1000, 2);
      shape(c, "#5b6684", 3);
    }
    for (let i = 0; i < 7; i++) {
      const q = -w + 9 + i * (w * 2 - 18) / 6;
      poly(c, [q - 9, b - 6], [q, b + 8], [q + 9, b - 6]);
      shape(c, "#e9f0fa", 2.8);
    }
    box(c, -w - 8, b - 74, w * 2 + 16, 70, 7);
    shape(c, grad(c, 0, b - 74, 0, b, "#8290b8", "#4c587f"), 3.6);
    c.save();
    box(c, -w - 4, b - 24, w * 2 + 8, 16, 3);
    c.clip();
    c.fillStyle = "#ffcf3a";
    c.fillRect(-w - 8, b - 26, w * 2 + 20, 20);
    for (let i = -1; i < 9; i++) {
      poly(c, [-w + i * 22, b - 6], [-w + i * 22 + 11, b - 6], [-w + i * 22 + 23, b - 26], [-w + i * 22 + 12, b - 26]);
      flat(c, INK);
    }
    c.restore();
    for (const q of [-w + 8, 0, w - 8]) {
      oval(c, q, b - 50, 5);
      shape(c, "#c4cfe8", 2.4);
    }
  }
  c.restore();
}
export function zap(c, x, half, on, t) {
  for (const s of [-1, 1]) {
    const q = x + s * half;
    box(c, q - 9, GY - 12, 18, 12, 3);
    shape(c, "#3a4060");
    box(c, q - 5, GY - 104, 10, 94, 3);
    shape(c, "#8b95b8");
    for (let i = 0; i < 4; i++) {
      box(c, q - 9, GY - 94 + i * 21, 18, 8, 3);
      shape(c, "#ffb52e", 2.4);
    }
    oval(c, q, GY - 110, 9);
    shape(c, on ? "#ff4b4b" : "#4fe08a", 3);
    if (on) glow(c, q, GY - 110, 26, "rgba(255,120,120,.8)");
  }
  if (on) {
    glow(c, x, GY - 52, half * 1.3, "rgba(150,230,255,.55)");
    for (let i = 0; i < 4; i++) bolt(c, x - half + 8, GY - 90 + i * 21, x + half - 8, GY - 90 + i * 21, t, 10, 3.4, "#fffbd0", i * 11);
  }
}
export function screw(c, x, y, t) {
  c.save();
  c.translate(x, y);
  c.scale(Math.cos(t * 4 + x * 0.02) * 0.75 + 0.25 * Math.sign(Math.cos(t * 4 + x * 0.02) || 1), 1);
  c.beginPath();
  for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047 + 0.52) * 9, Math.sin(i * 1.047 + 0.52) * 9);
  c.closePath();
  shape(c, "#ffd84a", 2.8);
  oval(c, 0, 0, 3.6);
  shape(c, "#b87a00", 1.6);
  c.restore();
}
