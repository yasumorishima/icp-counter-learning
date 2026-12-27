/**
 * ブロック野球の 球場を 描く（空・客席・町・グラウンド・得点板）
 */
import { BASES, FENCE_H, fence, makeRng } from "./baseball-engine.mjs";
import { FONT } from "./baseball-ruby.mjs";

const SKIES = {
  day: { sky: ["#2f8fe8", "#8fd0fb", "#e2f5ff"], grass: ["#4fb04a", "#5cbd52"], dirt: "#d49a5f", town: "#8fb6d6", seat: ["#2c62b8", "#3872c9"], glow: 0, light: 1, sun: [-60, "#fff7cf"], cloud: "#ffffff" },
  noon: { sky: ["#1673d1", "#59b4f2", "#c9ecff"], grass: ["#3fa04a", "#4cae54"], dirt: "#cf9256", town: "#7ba7c9", seat: ["#1f7a57", "#2a8f68"], glow: 0, light: 1, sun: [70, "#ffffff"], cloud: "#ffffff" },
  sunset: { sky: ["#3b3f8f", "#e0637a", "#ffc46b"], grass: ["#5a9c43", "#68a94b"], dirt: "#d08a4e", town: "#7a4d74", seat: ["#a8433f", "#bd5348"], glow: 0.25, light: 0.94, sun: [-45, "#ffe9a8"], cloud: "#ffb79a" },
  dusk: { sky: ["#15173f", "#4a3a86", "#c0669a"], grass: ["#3b8a4a", "#459653"], dirt: "#b97b4c", town: "#2b2550", seat: ["#4a3b94", "#5847a8"], glow: 0.7, light: 0.9, sun: null, cloud: "#7d5a9c" },
  night: { sky: ["#05081c", "#0d1a45", "#23407c"], grass: ["#2f8547", "#38924f"], dirt: "#b0744a", town: "#0b1230", seat: ["#5b1f2c", "#6e2735"], glow: 1, light: 0.9, sun: null, cloud: "#1b2a5c" }
};
const { rnd } = makeRng(77);
const wallR = (a) => {
  const m = Math.abs(a);
  if (m <= 0.785) return fence(a);
  const t = Math.min(1, (m - 0.785) / 1.5), e = t * t * (3 - 2 * t);
  return 86 * (1 - e) + 17 * e;
};
const polar = (r, a, h = 0) => [r * Math.sin(a), r * Math.cos(a), h];
const SEG = 44;
const SPAN = 1.75;
const ring = Array.from({ length: SEG + 1 }, (_, i) => -SPAN + 2 * SPAN * i / SEG);
const STEP = [[0, FENCE_H + 0.4], [9, 7.5], [10.5, 10], [20, 14.5], [22, 18.5], [34, 25]];
const shirts = ["#ffffff", "#f6d34d", "#e85d4c", "#4aa3e8", "#f3f0e6", "#6bc47d", "#f29bb4", "#33405e"];
const skins = ["#f6cda6", "#e9b98c", "#c98f62", "#8a5a3b"];
const crowd = Array.from({ length: 1500 }, () => {
  const a = (rnd() * 2 - 1) * 1.45, band = Math.floor(rnd() * 3), k = Math.round(rnd() * 5) / 5;
  const [d0, h0] = STEP[band * 2], [d1, h1] = STEP[band * 2 + 1];
  return { a, d: d0 + (d1 - d0) * k, h: h0 + (h1 - h0) * k, c: shirts[Math.floor(rnd() * shirts.length)], s: skins[Math.floor(rnd() * 4)], ph: rnd() * 6.3, k: band };
}).sort((p, q) => q.d - p.d);
const town = Array.from({ length: 46 }, (_, i) => ({ x: -330 + i * 15 + rnd() * 6, w: 9 + rnd() * 12, h: 22 + rnd() * rnd() * 46, win: rnd() }));
const clouds = Array.from({ length: 7 }, (_, i) => ({ x: -260 + i * 88 + rnd() * 30, h: 70 + rnd() * 70, s: 14 + rnd() * 16 }));
const stars = Array.from({ length: 60 }, () => [(rnd() - 0.5) * 700, 60 + rnd() * 260, rnd()]);
const ads = ["#e5342b", "#1f5fc4", "#f4c20d", "#2f7d4f", "#6b3fd4", "#f08c1e"];
export function drawStadium(ctx, cam, S, time) {
  const k = SKIES[S.sky], { W: W2, H: H2 } = cam;
  const hz = cam.at([0, 5e3, 0])?.[1] ?? H2 * 0.2;
  const g = ctx.createLinearGradient(0, hz - H2 * 0.9, 0, hz);
  k.sky.forEach((c, i) => g.addColorStop(i / 2, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W2, H2);
  if (k.glow > 0.6) for (const [x, h, b] of stars) {
    const q = cam.at([x, 420, h]);
    if (q) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * b})`;
      ctx.fillRect(q[0], q[1], 1.6, 1.6);
    }
  }
  if (k.sun) {
    const q = cam.at([k.sun[0], 400, 92]);
    if (q) {
      const R = q[2] * 13, s = ctx.createRadialGradient(q[0], q[1], R * 0.4, q[0], q[1], R * 4);
      s.addColorStop(0, k.sun[1]);
      s.addColorStop(0.2, k.sun[1] + "88");
      s.addColorStop(1, k.sun[1] + "00");
      ctx.fillStyle = s;
      ctx.fillRect(q[0] - R * 4, q[1] - R * 4, R * 8, R * 8);
    }
  }
  ctx.fillStyle = k.cloud;
  ctx.globalAlpha = k.glow > 0.6 ? 0.5 : 0.85;
  for (const c of clouds) {
    const q = cam.at([(c.x + time * 1.2 + 330) % 660 - 330, 380, c.h]);
    if (!q) continue;
    const s = c.s * q[2];
    ctx.beginPath();
    for (const [dx, dy, r] of [[-1, 0, 0.5], [-0.35, -0.32, 0.62], [0.4, -0.18, 0.56], [1, 0.04, 0.42]]) {
      ctx.moveTo(q[0] + dx * s + r * s, q[1] + dy * s);
      ctx.arc(q[0] + dx * s, q[1] + dy * s, r * s, 0, 7);
    }
    ctx.rect(q[0] - s, q[1], 2 * s, 0.42 * s);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const b of town) {
    const a = cam.at([b.x, 330, 0]), t = cam.at([b.x, 330, b.h]);
    if (!a || !t) continue;
    const w = b.w * a[2];
    if (t[0] < -w || t[0] > W2 + w) continue;
    ctx.fillStyle = k.town;
    ctx.fillRect(t[0], t[1], w, a[1] - t[1] + 2);
    if (k.glow > 0.2) {
      ctx.fillStyle = `rgba(255,226,140,${k.glow * 0.8})`;
      for (let i = 0; i < 9; i++) if ((i * 7 + b.win * 40) % 3 < 1.4) ctx.fillRect(t[0] + w * (0.15 + 0.3 * (i % 3)), t[1] + a[2] * (3 + 6 * Math.floor(i / 3)), w * 0.14, a[2] * 2.4);
    }
  }
  for (const [x, y] of [[-92, 92], [-34, 142], [34, 142], [92, 92]]) {
    const a = cam.at([x, y, 0]), b = cam.at([x, y, 44]);
    if (!a || !b) continue;
    const m = b[2];
    ctx.strokeStyle = "#5c6b82";
    ctx.lineWidth = Math.max(1.5, m * 1.1);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    if (k.glow > 0.1) {
      const s = ctx.createRadialGradient(b[0], b[1], 0, b[0], b[1], m * 26);
      s.addColorStop(0, `rgba(255,252,225,${0.75 * k.glow})`);
      s.addColorStop(1, "rgba(255,252,225,0)");
      ctx.fillStyle = s;
      ctx.fillRect(b[0] - m * 26, b[1] - m * 26, m * 52, m * 52);
    }
    ctx.fillStyle = "#42506a";
    ctx.fillRect(b[0] - m * 7, b[1] - m * 4, m * 14, m * 8);
    ctx.fillStyle = k.glow > 0.1 ? "#fffbe0" : "#dfe8f2";
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc(b[0] + m * (-5.2 + 2.6 * (i % 5)), b[1] + m * (i < 5 ? -1.8 : 1.8), m * 1.05, 0, 7);
      ctx.fill();
    }
  }
  const quad = (a0, a1, d0, h0, d1, h1, c) => {
    if (cam.path(ctx, [polar(wallR(a0) + d0, a0, h0), polar(wallR(a1) + d0, a1, h0), polar(wallR(a1) + d1, a1, h1), polar(wallR(a0) + d1, a0, h1)])) {
      ctx.fillStyle = c;
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  };
  const seen = (i) => {
    const m = (ring[i] + ring[i + 1]) / 2, v = cam.cam(polar(wallR(m), m, 6));
    return v[2] > 4 && Math.abs(v[0]) < v[2] * (W2 / cam.F) * 0.5 + 26;
  };
  const vis = [];
  for (let i = 0; i < SEG; i++) if (seen(i)) vis.push(i);
  for (let s = 4; s >= 0; s--) for (const i of vis) {
    const [d0, h0] = STEP[s], [d1, h1] = STEP[s + 1];
    quad(ring[i], ring[i + 1], d0, h0, d1, h1, s % 2 ? "#dfe5ee" : k.seat[(i >> 1) % 2]);
  }
  for (const i of vis) quad(ring[i], ring[i + 1], 34, 25, 34, 27.5, i % 2 ? "#f4f6fa" : S.accent);
  const jump = S.cheer || 0;
  for (const c of crowd) {
    const R = wallR(c.a) + c.d, b = cam.at([R * Math.sin(c.a), R * Math.cos(c.a), c.h + (jump ? Math.abs(Math.sin(time * 9 + c.ph)) * jump * 1.1 : Math.sin(time * 1.5 + c.ph) * 0.06)]);
    if (!b || b[0] < -9 || b[0] > W2 + 9 || b[1] < -9 || b[1] > H2) continue;
    const m = b[2];
    ctx.fillStyle = c.c;
    ctx.fillRect(b[0] - m * 0.5, b[1] - m * 1.1, m, m * 1.1);
    if (jump > 0.45) {
      ctx.fillRect(b[0] - m * 0.72, b[1] - m * 2, m * 0.26, m * 1.1);
      ctx.fillRect(b[0] + m * 0.46, b[1] - m * 2, m * 0.26, m * 1.1);
    }
    ctx.fillStyle = c.s;
    ctx.beginPath();
    ctx.arc(b[0], b[1] - m * 1.5, m * 0.42, 0, 7);
    ctx.fill();
  }
  if (k.light < 1) {
    ctx.fillStyle = `rgba(20,18,60,${(1 - k.light) * 2.2})`;
    ctx.fillRect(0, 0, W2, Math.max(0, hz + 2));
  }
  board(ctx, cam, S);
  for (const i of vis) {
    const a0 = ring[i], a1 = ring[i + 1], c = Math.abs(a0) < 0.8 ? ads[i * 5 % 6] : "#1d3b66";
    quad(a0, a1, 0, 0, 0, FENCE_H, i % 3 === 1 && Math.abs(a0) < 0.75 ? c : "#1a4a7d");
    quad(a0, a1, 0, FENCE_H, 0, FENCE_H + 0.45, "#ffd84a");
    if (i % 3 === 1 && Math.abs(a0) < 0.75) {
      const q = cam.at(polar(wallR((a0 + a1) / 2), (a0 + a1) / 2, FENCE_H / 2));
      if (q) {
        const m = q[2];
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath();
        ctx.roundRect(q[0] - m * 2, q[1] - m * 0.8, m * 4, m * 1.7, m * 0.35);
        ctx.fill();
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(q[0], q[1] - m * 0.8, m * 0.55, 0, Math.PI);
        ctx.fill();
      }
    }
  }
  ground(ctx, cam, k);
}
function ground(ctx, cam, k) {
  const all = ring.map((a) => polar(wallR(a), a));
  all.push([40, -70, 0], [-40, -70, 0]);
  if (!cam.path(ctx, all)) return;
  ctx.save();
  ctx.fillStyle = k.grass[0];
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = k.grass[1];
  for (let y = -72; y < 110; y += 14) if (cam.path(ctx, [[-110, y, 0], [110, y, 0], [110, y + 7, 0], [-110, y + 7, 0]])) ctx.fill();
  ctx.fillStyle = k.dirt;
  if (cam.path(ctx, [...ring.map((a) => polar(wallR(a) + 0.5, a)), ...ring.slice().reverse().map((a) => polar(wallR(a) - (Math.abs(a) < 0.8 ? 5 : 4), a))])) ctx.fill();
  const arc = (x, y, r, a0, a1, n = 26) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (a1 - a0) * i / n;
    return [x + r * Math.sin(a), y + r * Math.cos(a), 0];
  });
  if (cam.path(ctx, [[0, -3, 0], [-22.5, 20.5, 0], ...arc(0, 18.4, 29.5, -1.12, 1.12), [22.5, 20.5, 0]])) ctx.fill();
  ctx.fillStyle = k.grass[1];
  const q = 19.4, c = 3.4, corner = (x, y, a) => arc(x, y, c, a, a - 1.57, 6);
  if (cam.path(ctx, [...corner(0, 1.4, 0.785).map((p) => p), ...corner(-q + 1.2, q, 2.355), ...corner(0, 2 * q - 1.2, 3.925), ...corner(q - 1.2, q, 5.5)])) ctx.fill();
  ctx.fillStyle = k.dirt;
  if (cam.path(ctx, arc(0, 0.2, 4.6, 0, 6.283))) ctx.fill();
  if (cam.path(ctx, arc(0, 18.2, 2.9, 0, 6.283, 20))) ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.18)";
  if (cam.path(ctx, arc(0, 18.6, 1.7, 0, 6.283, 18))) ctx.fill();
  ctx.fillStyle = "#fff";
  for (const s of [-1, 1]) {
    const e = 86 * Math.SQRT1_2;
    if (cam.path(ctx, [[s * 0.9, 0.9, 0], [s * 1.2, 0.9, 0], [s * (e + 0.15), e, 0], [s * (e - 0.15), e, 0]])) ctx.fill();
    for (const [x0, x1, y0, y1] of [[0.72, 0.78, -1.1, 1.1], [1.9, 1.96, -1.1, 1.1], [0.72, 1.96, 1.05, 1.12], [0.72, 1.96, -1.12, -1.05]]) if (cam.path(ctx, [[s * x0, y0, 0], [s * x1, y0, 0], [s * x1, y1, 0], [s * x0, y1, 0]])) ctx.fill();
  }
  for (const [x, y] of BASES.slice(1, 4)) {
    const m = 0.72;
    ctx.fillStyle = "#fff";
    if (cam.path(ctx, [[x, y - m, 0], [x + m, y, 0], [x, y + m, 0], [x - m, y, 0]])) ctx.fill();
  }
  ctx.fillStyle = "#fff";
  if (cam.path(ctx, [[-0.4, 0.4, 0], [0.4, 0.4, 0], [0.4, 0, 0], [0, -0.4, 0], [-0.4, 0, 0]])) ctx.fill();
  if (cam.path(ctx, [[-0.4, 18.1, 0.02], [0.4, 18.1, 0.02], [0.4, 18.3, 0.02], [-0.4, 18.3, 0.02]])) ctx.fill();
  ctx.restore();
}
/** 球場の 大きい 得点板。左上・右上の 小さい 得点板が 出て いる 間は、同じ ことを 二重に 出さない */
function board(ctx, cam, S) {
  if (!S.board || S.hud) return;
  const a = cam.at([-15, 128, 32]), b = cam.at([15, 128, 17.5]);
  if (!a || !b) return;
  const x = a[0], y = a[1], w = b[0] - a[0], h = b[1] - a[1];
  if (x > cam.W || x + w < 0 || y > cam.H || y + h < 0) return;
  ctx.fillStyle = "#0c1626";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w * 0.02);
  ctx.fill();
  ctx.strokeStyle = "#cfd8e6";
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  const fs = h * 0.2;
  ctx.textBaseline = "middle";
  ctx.font = `800 ${fs}px ${FONT}`;
  S.board.forEach((row, i) => {
    const ty = y + h * (i ? 0.74 : 0.42);
    ctx.textAlign = "left";
    ctx.fillStyle = row.color;
    ctx.fillText(row.name, x + w * 0.04, ty, w * 0.38);
    ctx.textAlign = "center";
    row.cells.forEach((c, j) => {
      ctx.fillStyle = j === row.cells.length - 1 ? "#ffd84a" : "#fff";
      ctx.fillText(c, x + w * (0.5 + 0.44 * (j / (row.cells.length - 1))), ty);
    });
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#8fa3c0";
  ctx.font = `700 ${fs * 0.7}px ${FONT}`;
  const n = S.board[0].cells.length;
  for (let j = 0; j < n; j++) ctx.fillText(j === n - 1 ? "R" : j + 1, x + w * (0.5 + 0.44 * (j / (n - 1))), y + h * 0.14);
}
