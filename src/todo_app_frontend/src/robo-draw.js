/**
 * 絵を 描く 小さな 道具（canvas）
 */
export const INK = "#17203a";
export const mix = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (k) => {
  k = clamp(k);
  return k * k * (3 - 2 * k);
};
export const out = (k) => 1 - (1 - clamp(k)) ** 3;
export const rnd = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export function shape(c, fill, line = 3, stroke = INK) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = stroke;
    c.lineWidth = line;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke();
  }
}
export function box(c, x, y, w, h, r = 6) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export const oval = (c, x, y, rx, ry = rx, a = 0) => {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), a, 0, 7);
};
export function poly(c, ...p) {
  c.beginPath();
  p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
}
export const grad = (c, x0, y0, x1, y1, ...cs) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  cs.forEach((v, i) => g.addColorStop(i / (cs.length - 1), v));
  return g;
};
export const glow = (c, x, y, r, color, a = 1) => {
  if (r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  c.save();
  c.globalAlpha *= a;
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.restore();
};
export function limb(c, x0, y0, x1, y1, len, bend, w, color, line = 3) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.min(Math.hypot(dx, dy) || 1, len * 1.98), h = Math.sqrt(Math.max(0, len * len - d * d / 4)), k = Math.hypot(dx, dy) || 1, mx = (x0 + x1) / 2 - dy / k * h * bend, my = (y0 + y1) / 2 + dx / k * h * bend;
  c.lineCap = c.lineJoin = "round";
  for (const [s, q] of [[INK, w + line * 2], [color, w]]) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(mx, my, x1, y1);
    c.strokeStyle = s;
    c.lineWidth = q;
    c.stroke();
  }
}
export function bolt(c, x0, y0, x1, y1, t, amp = 9, w = 3, color = "#fff7a8", seed = 1) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14)), f = Math.floor(t * 18), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const k = i / n, a = i % n ? (rnd(f * 7 + i * 3 + seed) - 0.5) * 2 * amp : 0;
    c.lineTo(mix(x0, x1, k) + nx / l * a, mix(y0, y1, k) + ny / l * a);
  }
  c.lineJoin = "round";
  c.lineCap = "round";
  c.strokeStyle = "rgba(90,200,255,.55)";
  c.lineWidth = w * 3;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
