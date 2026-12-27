/**
 * ブロック野球の カメラ。3 次元の 場所を 画面の 場所に 直す
 */

export function makeCamera() {
  const c = { p: [0, -9.5, 2.35], t: [0, 100, 2.35], f: 2.4, cy: 0.21, W: 390, H: 300, shake: 0 };
  let r, u, f, F, cx, cy;
  c.setup = (W2, H2, sx = 0, sy = 0) => {
    c.W = W2;
    c.H = H2;
    const d = [c.t[0] - c.p[0], c.t[1] - c.p[1], c.t[2] - c.p[2]], n = Math.hypot(...d);
    f = d.map((v) => v / n);
    const m = Math.hypot(f[0], f[1]);
    r = [f[1] / m, -f[0] / m, 0];
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    F = c.f * Math.min(W2, H2 * 1.3);
    cx = W2 / 2 + sx;
    cy = H2 * c.cy + sy;
    c.F = F;
  };
  c.cam = (q) => {
    const a = q[0] - c.p[0], b = q[1] - c.p[1], e = q[2] - c.p[2];
    return [a * r[0] + b * r[1], a * u[0] + b * u[1] + e * u[2], a * f[0] + b * f[1] + e * f[2]];
  };
  c.flat = (v) => [cx + v[0] * F / v[2], cy - v[1] * F / v[2], F / v[2]];
  c.at = (q) => {
    const v = c.cam(q);
    return v[2] > 0.3 ? c.flat(v) : null;
  };
  c.path = (ctx, pts) => {
    const vs = pts.map(c.cam), out = [], near = 0.6;
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i], b = vs[(i + 1) % vs.length];
      if (a[2] >= near) out.push(a);
      if (a[2] >= near !== b[2] >= near) {
        const k = (near - a[2]) / (b[2] - a[2]);
        out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, near]);
      }
    }
    ctx.beginPath();
    if (out.length < 3) return false;
    out.forEach((v, i) => {
      const s = c.flat(v);
      i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]);
    });
    ctx.closePath();
    return true;
  };
  c.setup(390, 300);
  return c;
}
