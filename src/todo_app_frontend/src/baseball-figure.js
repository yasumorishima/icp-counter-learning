/**
 * ブロック野球の 選手を 描く（こども 1 種・ロボット 5 種）。絵は すべて ここで 描く 自前の もの
 */
import { FONT } from "./baseball-ruby.mjs";

const mix = (a, b, k) => a + (b - a) * k;
export function blend(A, B, k) {
  const out = {};
  for (const key in A) {
    const a = A[key], b = B[key] ?? a;
    out[key] = Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : mix(a, b, k);
  }
  return out;
}
const P = (o) => ({ hip: [0, 0, 0.78], lean: 0.06, twist: 0, head: 0, nod: 0, handL: [-0.3, 0.06, -0.5], handR: [0.3, 0.06, -0.5], footL: [-0.16, 0, 0], footR: [0.16, 0, 0], bat: [0, 0, 0], ...o });
export const POSES = {
  stand: P({}),
  field: P({ hip: [0, -0.1, 0.6], lean: 0.6, handL: [-0.22, 0.42, -0.28], handR: [0.22, 0.42, -0.28], footL: [-0.34, 0.05, 0], footR: [0.34, 0.05, 0], nod: -0.4 }),
  crouch: P({ hip: [0, -0.15, 0.34], lean: 0.25, handL: [0, 0.5, 0.02], handR: [0.3, 0.1, -0.35], footL: [-0.3, 0.12, 0], footR: [0.3, 0.12, 0] }),
  cheer: P({ hip: [0, 0, 0.8], lean: -0.05, handL: [-0.3, 0.12, 0.5], handR: [0.3, 0.12, 0.5], footL: [-0.24, 0, 0], footR: [0.24, 0, 0] }),
  sad: P({ hip: [0, 0, 0.76], lean: 0.35, nod: 0.6, handL: [-0.2, 0.2, -0.5], handR: [0.2, 0.2, -0.5] }),
  slide: P({ hip: [0, -0.5, 0.2], lean: -0.75, handL: [-0.45, -0.1, -0.1], handR: [0.4, -0.2, -0.2], footL: [-0.1, 0.55, 0.12], footR: [0.12, 0.3, 0.05] }),
  catchHigh: P({ hip: [0, 0, 0.76], lean: 0, handL: [-0.12, 0.25, 0.48], handR: [0.25, 0.2, 0.05], footL: [-0.22, 0.1, 0], footR: [0.22, -0.1, 0], nod: -0.5 }),
  scoop: P({ hip: [0, -0.15, 0.48], lean: 0.95, handL: [-0.05, 0.48, -0.3], handR: [0.15, 0.4, -0.25], footL: [-0.36, 0.1, 0], footR: [0.32, -0.15, 0] })
};
const keys = (list, u) => {
  if (u <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (u <= list[i][0]) {
    const k = (u - list[i - 1][0]) / (list[i][0] - list[i - 1][0]);
    return blend(list[i - 1][1], list[i][1], k * k * (3 - 2 * k));
  }
  return list.at(-1)[1];
};
const wind = [
  [0, P({ handL: [-0.04, 0.24, -0.1], handR: [0.04, 0.24, -0.1] })],
  [0.34, P({ hip: [0.02, -0.05, 0.82], lean: -0.08, twist: -0.75, handL: [-0.06, 0.26, 0.05], handR: [0.02, 0.26, 0.05], footL: [-0.02, 0.3, 0.72], footR: [0.12, -0.05, 0] })],
  [0.62, P({ hip: [0, 0.3, 0.66], lean: 0, twist: -0.95, handL: [-0.35, 0.42, 0.15], handR: [0.36, -0.36, 0.12], footL: [-0.1, 0.95, 0.06], footR: [0.12, -0.15, 0] })],
  [0.78, P({ hip: [0, 0.55, 0.6], lean: 0.3, twist: 0.3, handL: [-0.3, 0.05, -0.2], handR: [0.26, 0.34, 0.5], footL: [-0.14, 0.98, 0], footR: [0.14, -0.15, 0.04] })],
  [1, P({ hip: [0, 0.68, 0.62], lean: 0.85, twist: 0.65, handL: [-0.3, -0.1, -0.2], handR: [-0.18, 0.34, -0.42], footL: [-0.14, 0.95, 0], footR: [0.3, 0.1, 0.42] })]
];
export const RELEASE = 0.78;
export const pitching = (u) => keys(wind, u);
const toss = [
  [0, P({ hip: [0, 0, 0.7], lean: 0.2, handL: [-0.1, 0.32, -0.1], handR: [0.05, 0.3, -0.1] })],
  [0.45, P({ hip: [0, 0, 0.74], twist: -0.8, handL: [-0.32, 0.38, 0.1], handR: [0.36, -0.3, 0.2], footL: [-0.14, 0.42, 0.1] })],
  [0.7, P({ hip: [0, 0.2, 0.7], lean: 0.25, twist: 0.35, handR: [0.22, 0.42, 0.42], footL: [-0.16, 0.55, 0] })],
  [1, P({ hip: [0, 0.25, 0.7], lean: 0.6, twist: 0.6, handR: [-0.15, 0.38, -0.35], footL: [-0.16, 0.5, 0], footR: [0.2, -0.1, 0.15] })]
];
export const throwing = (u) => keys(toss, u);
const st = { hip: [0, -0.04, 0.72], lean: 0.18, head: -1.25, footL: [-0.34, 0.02, 0], footR: [0.34, 0, 0] };
const sw = [
  [0, P({ ...st, twist: 0.35, handL: [0.2, 0.22, 0.1], handR: [0.25, 0.2, 0.18], bat: [0.45, -0.32, 0.85] })],
  [0.28, P({ ...st, hip: [0.08, -0.04, 0.72], twist: 0.7, handL: [0.24, 0.2, 0.14], handR: [0.28, 0.16, 0.22], bat: [0.4, -0.55, 0.75], footL: [-0.3, 0.05, 0.2] })],
  [0.5, P({ ...st, hip: [-0.06, 0, 0.7], twist: 0.15, handL: [0.1, 0.36, -0.1], handR: [0.16, 0.34, -0.05], bat: [0.9, 0.2, 0.12], footL: [-0.5, 0.02, 0] })],
  [0.64, P({ ...st, hip: [-0.12, 0.02, 0.68], twist: -0.45, head: -0.9, handL: [-0.02, 0.5, -0.2], handR: [0.04, 0.48, -0.16], bat: [-0.05, 1, -0.05], footL: [-0.5, 0.02, 0] })],
  [0.8, P({ ...st, hip: [-0.14, 0.02, 0.7], twist: -1, head: -0.6, handL: [-0.28, 0.36, 0], handR: [-0.2, 0.38, 0.04], bat: [-1, 0.25, 0.25], footL: [-0.5, 0.02, 0], footR: [0.28, 0, 0.06] })],
  [1, P({ ...st, hip: [-0.12, 0.02, 0.72], twist: -1.3, head: -0.3, handL: [-0.3, 0.16, 0.24], handR: [-0.2, 0.24, 0.24], bat: [-0.35, -0.75, 0.55], footL: [-0.5, 0.02, 0], footR: [0.26, 0, 0.1] })]
];
export const CONTACT = 0.62;
export const swinging = (u) => keys(sw, u);
const bn = P({ ...st, hip: [-0.04, 0, 0.6], lean: 0.3, twist: -0.6, handL: [-0.12, 0.46, -0.02], handR: [0.24, 0.42, 0], bat: [-0.75, 0.75, 0.12] });
export const bunting = (u) => blend(sw[0][1], bn, Math.min(1, u * 2.2));
export function running(phase, fast = 1) {
  const s = Math.sin(phase), c = Math.cos(phase);
  return P({ hip: [0, 0, 0.74 + 0.05 * Math.abs(c)], lean: 0.28 * fast, twist: s * 0.35, footR: [0.1, 0.52 * s, Math.max(0, c) * 0.36], footL: [-0.1, -0.52 * s, Math.max(0, -c) * 0.36], handR: [0.24, -0.36 * s + 0.1, -0.2 + 0.1 * Math.abs(s)], handL: [-0.24, 0.36 * s + 0.1, -0.2 + 0.1 * Math.abs(s)] });
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
function joint(a, b, l, hint) {
  const d = sub(b, a), n = Math.min(len(d), 2 * l - 1e-3) || 1e-3, dir = d.map((v) => v / (len(d) || 1));
  const h = add(hint, dir, -dot(hint, dir)), m = len(h) || 1;
  return add(add(a, dir, n / 2), h, Math.sqrt(l * l - n * n / 4) / m);
}
const BODY = {
  kid: { w: 1, head: 0.33, limb: 0.15, leg: 0.17 },
  tin: { w: 1.1, head: 0.33, limb: 0.1, leg: 0.12 },
  heavy: { w: 1.55, head: 0.28, limb: 0.21, leg: 0.24 },
  quick: { w: 0.85, head: 0.29, limb: 0.1, leg: 0.12 },
  eye: { w: 0.95, head: 0.37, limb: 0.11, leg: 0.13 },
  king: { w: 1.35, head: 0.32, limb: 0.19, leg: 0.2 }
};
export function drawFigure(ctx, cam, q) {
  {
    const v = cam.cam([q.x, q.y, 1]);
    if (v[2] < 1.6 + q.scale) return;
  }
  const { pose: o, team: T } = q, k = q.scale, B = BODY[T.kind], kid = T.kind === "kid", mir = q.left ? -1 : 1;
  const sf = Math.sin(q.face), cf = Math.cos(q.face);
  const W2 = (v) => [q.x + k * (v[0] * mir * cf + v[1] * sf), q.y + k * (-v[0] * mir * sf + v[1] * cf), (q.h || 0) + k * v[2]];
  const cl = Math.cos(o.lean), sl = Math.sin(o.lean), ct = Math.cos(o.twist), sn = Math.sin(o.twist);
  const C = (v) => {
    const x = v[0] * ct + v[1] * sn, y = -v[0] * sn + v[1] * ct;
    return [o.hip[0] + x, o.hip[1] + y * cl + v[2] * sl, o.hip[2] - y * sl + v[2] * cl];
  };
  const up = 0.5, sw2 = 0.25 * B.w, S = (side) => C([side * sw2, 0, up]), hand = (h, side) => {
    const p = C([h[0], h[1], h[2] + up]);
    return p;
  };
  const hipJ = (side) => [o.hip[0] + side * 0.12 * B.w, o.hip[1], o.hip[2]];
  const fwd = [0, 1, 0];
  const L = { sL: S(-1), sR: S(1), hL: hand(o.handL, -1), hR: hand(o.handR, 1), kL: hipJ(-1), kR: hipJ(1), fL: o.footL, fR: o.footR };
  const eL = joint(L.sL, L.hL, 0.31, [-0.6, -0.5, -0.7]), eR = joint(L.sR, L.hR, 0.31, [0.6, -0.5, -0.7]);
  const nL = joint(L.kL, add(L.fL, [0, 0, 0.09]), 0.4, [-0.1, 1, 0]), nR = joint(L.kR, add(L.fR, [0, 0, 0.09]), 0.4, [0.1, 1, 0]);
  const neck = C([0, 0.02, up + 0.08]), yaw = o.twist * 0.25 + o.head, hf = [Math.sin(yaw), Math.cos(yaw), 0], hr = [Math.cos(yaw), -Math.sin(yaw), 0];
  const headC = add(add(neck, [0, sl * 0.12, B.head * 0.86]), [0, 0, 0]);
  const pr = (v) => cam.at(W2(v));
  const root = cam.at([q.x, q.y, 0]);
  if (!root) return;
  const px = root[2] * k;
  if (px < 2.2 || root[0] < -px * 2 || root[0] > cam.W + px * 2) return;
  const line2 = Math.max(1, px * 0.035), dark = "#1b1f2e";
  ctx.fillStyle = "rgba(10,20,20,.28)";
  ctx.beginPath();
  const g = cam.at([q.x, q.y + 0.4 * k, 0]);
  ctx.ellipse(root[0], root[1], px * 0.5, Math.max(px * 0.09, Math.abs(root[1] - (g?.[1] ?? root[1])) * 1.1), 0, 0, 7);
  ctx.fill();
  const items = [], z = (v) => cam.cam(W2(v))[2];
  const poly = (pts, w, c, order, cap = "round") => {
    const s = pts.map(pr);
    if (s.some((v) => !v)) return;
    items.push([order, () => {
      ctx.lineCap = cap;
      ctx.lineJoin = "round";
      ctx.beginPath();
      s.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]));
      ctx.strokeStyle = dark;
      ctx.lineWidth = w * px + line2 * 2;
      ctx.stroke();
      ctx.strokeStyle = c;
      ctx.lineWidth = w * px;
      ctx.stroke();
    }]);
  };
  const blob = (v, r, c, order) => {
    const s = pr(v);
    if (s) items.push([order, () => {
      ctx.beginPath();
      ctx.arc(s[0], s[1], r * px, 0, 7);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = line2;
      ctx.stroke();
    }]);
  };
  const mean = (...v) => v.reduce((a, b) => a + z(b), 0) / v.length;
  const pants = kid ? "#f4f4f1" : T.kind === "tin" ? "#c9ced6" : T.kind === "quick" ? "#2b3550" : T.kind === "heavy" ? "#8a9aa0" : T.kind === "eye" ? "#cfe9f7" : "#3a3d4a";
  const sock = kid ? T.color : T.dark, sleeve = T.color, skin = kid ? "#f7cfa8" : pants, shoe = kid ? "#20242f" : T.kind === "king" ? T.color2 : T.dark;
  for (const [hip, kn, ft, side] of [[L.kL, nL, L.fL, -1], [L.kR, nR, L.fR, 1]]) {
    const ank = add(ft, [0, 0, 0.09]), d = mean(hip, kn, ank);
    poly([hip, kn], B.leg, pants, d + 4e-3);
    poly([kn, ank], B.leg * 0.86, sock, d);
    poly([add(ft, [0, -0.04, 0.05]), add(ft, [0, 0.14, 0.05])], B.leg * 0.72, shoe, d - 2e-3);
    if (!kid && px > 26) blob(kn, B.leg * 0.62, T.color2, d - 3e-3);
  }
  const cA = C([-sw2 * 0.62, 0, up - 0.02]), cB = C([sw2 * 0.62, 0, up - 0.02]), hA = hipJ(-0.75), hB = hipJ(0.75), mid = C([0, 0, up * 0.5]);
  const sT = [cA, cB, hB, hA].map(pr), thick = (kid ? 0.25 : T.kind === "heavy" ? 0.42 : 0.28) * px;
  const cn = W2(C([0, 1, 0])), o0 = W2(C([0, 0, 0])), chestF = sub(cn, o0), toCam = sub(cam.p, W2(mid)), frontal = dot(chestF, toCam) / (len(chestF) * len(toCam));
  if (sT.every(Boolean)) items.push([mean(mid), () => {
    ctx.lineJoin = "round";
    const shape = () => {
      ctx.beginPath();
      sT.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]));
      ctx.closePath();
    };
    shape();
    ctx.strokeStyle = dark;
    ctx.lineWidth = thick + line2 * 2;
    ctx.stroke();
    shape();
    ctx.strokeStyle = T.color;
    ctx.lineWidth = thick;
    ctx.stroke();
    ctx.fillStyle = T.color;
    ctx.fill();
    const b0 = pr(add(hA, [0, 0, 0.07])), b1 = pr(add(hB, [0, 0, 0.07]));
    ctx.lineCap = "round";
    ctx.strokeStyle = kid ? "#20242f" : T.color2;
    ctx.lineWidth = px * 0.06;
    ctx.beginPath();
    ctx.moveTo(b0[0] - thick * 0.25, b0[1]);
    ctx.lineTo(b1[0] + thick * 0.25, b1[1]);
    ctx.stroke();
    if (px > 16) {
      const c = pr(C([0, 0, up * 0.62])), s0 = pr(C([-0.1, 0, up * 0.62])), s1 = pr(C([0.1, 0, up * 0.62])), sx = Math.min(1, Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) / (0.2 * px));
      ctx.save();
      ctx.translate(c[0], c[1]);
      ctx.scale(Math.max(0.25, sx), 1);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = T.color2;
      if (frontal < -0.12) {
        ctx.font = `900 ${px * 0.32}px ${FONT}`;
        ctx.fillText(q.player?.no ?? "", 0, px * 0.02);
      } else if (frontal > 0.12) {
        if (kid) {
          ctx.font = `900 ${px * 0.24}px ${FONT}`;
          ctx.fillText("P", -px * 0.08, 0);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, px * 0.09, 0, 7);
          ctx.fill();
          ctx.strokeStyle = dark;
          ctx.lineWidth = line2 * 0.8;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }]);
  for (const [s, e, h] of [[L.sL, eL, L.hL], [L.sR, eR, L.hR]]) {
    const d = mean(s, e, h) - 0.03;
    poly([e, h], B.limb * 0.86, skin, d);
    poly([s, e], B.limb * (kid ? 1.12 : 1), sleeve, d - 3e-3);
    if (!kid && px > 26) blob(s, B.limb * (T.kind === "king" ? 1 : 0.72), T.color2, d - 4e-3);
    blob(h, B.limb * 0.56, kid ? q.bat ? "#fff" : skin : T.color2, d - 5e-3);
  }
  if (q.glove) blob(add(L.hL, [0, 0.05, 0.02]), 0.17, "#8a4b22", z(L.hL) - 0.06);
  if (q.ball) blob(add(L.hR, [0, 0.05, 0.05]), 0.08, "#fff", z(L.hR) - 0.06);
  if (q.bat) {
    const m = [(L.hL[0] + L.hR[0]) / 2, (L.hL[1] + L.hR[1]) / 2, (L.hL[2] + L.hR[2]) / 2], v = C([o.bat[0], o.bat[1], o.bat[2]]), b0 = C([0, 0, 0]), dv = sub(v, b0), n = len(dv) || 1;
    const at2 = (t) => add(m, dv, t / n), a = pr(at2(-0.14)), b = pr(at2(0.28)), c = pr(at2(1));
    if (a && b && c) items.push([Math.min(z(m), z(at2(0.5))) - 0.05, () => {
      ctx.lineCap = "round";
      const seg = (p, q2, w, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q2[0], q2[1]);
        ctx.stroke();
      };
      const wood = kid ? "#e0a45a" : T.color2;
      seg(a, b, px * 0.07 + line2 * 2, dark);
      seg(b, c, px * 0.13 + line2 * 2, dark);
      seg(a, b, px * 0.07, "#2b2b33");
      seg(b, c, px * 0.13, wood);
      ctx.globalAlpha = 0.5;
      seg([b[0] - px * 0.02, b[1] - px * 0.02], [c[0] - px * 0.02, c[1] - px * 0.02], px * 0.03, "#fff");
      ctx.globalAlpha = 1;
    }]);
  }
  const H2 = pr(headC), R = B.head * px;
  if (H2) {
    const hw = (v) => sub(W2(add(headC, v)), W2(headC)), F = hw(hf), toC = sub(cam.p, W2(headC)), look = dot(F, toC) / (len(F) * len(toC));
    const on = (r, f, u) => pr(add(add(add(headC, hr, r), hf, f), [0, 0, 1], u));
    items.push([z(headC) - 0.12, () => (kid ? kidHead : robotHead)(ctx, { H: H2, R, on, look, T, q, line: line2, dark, b: B.head, px })]);
  }
  items.sort((a, b) => b[0] - a[0]);
  for (const [, f] of items) f();
}
function kidHead(ctx, { H: H2, R, on, look, T, q, line: line2, dark, b }) {
  const hair = ["#2a1c14", "#4a2d1a", "#1a1a22", "#6b4022"][(q.player?.no ?? 0) % 4];
  const disc = (x, y2, r, c, w = line2) => {
    ctx.beginPath();
    ctx.arc(x, y2, r, 0, 7);
    ctx.fillStyle = c;
    ctx.fill();
    if (w) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  };
  disc(H2[0], H2[1], R, look > -0.2 ? "#f7cfa8" : hair);
  if (look <= -0.2) {
    ctx.fillStyle = "#f7cfa8";
    ctx.beginPath();
    ctx.ellipse(H2[0], H2[1] + R * 0.86, R * 0.42, R * 0.2, 0, 0, 7);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    const e = on(s * b * 0.98, -0.02, -b * 0.12);
    if (e) disc(e[0], e[1], R * 0.17, "#f0bd92");
  }
  if (look > -0.2) {
    for (const s of [-1, 1]) {
      const e = on(s * b * 0.86, b * 0.32, b * 0.08);
      if (e) {
        ctx.fillStyle = hair;
        ctx.beginPath();
        ctx.ellipse(e[0], e[1], R * 0.14, R * 0.3, 0, 0, 7);
        ctx.fill();
      }
    }
    for (const s of [-1, 1]) {
      const e = on(s * b * 0.36, b * 0.88, -b * 0.12);
      if (!e || look < 0.02 && s * (on(b, 0, 0)[0] - H2[0]) < 0 === on(0, b, 0)[0] < H2[0]) {
      }
      const d = Math.hypot(e[0] - H2[0], e[1] - H2[1]);
      if (d > R * 0.97) continue;
      ctx.fillStyle = "#1b1b26";
      ctx.beginPath();
      ctx.ellipse(e[0], e[1], R * 0.115, q.blink ? R * 0.03 : R * 0.2, 0, 0, 7);
      ctx.fill();
      if (R > 9 && !q.blink) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(e[0] + R * 0.035, e[1] - R * 0.08, R * 0.05, 0, 7);
        ctx.fill();
      }
      if (R > 12) {
        ctx.strokeStyle = hair;
        ctx.lineWidth = R * 0.08;
        ctx.lineCap = "round";
        const w0 = on(s * b * 0.2, b * 0.93, b * 0.16), w1 = on(s * b * 0.52, b * 0.82, b * 0.22);
        ctx.beginPath();
        ctx.moveTo(w0[0], w0[1]);
        ctx.lineTo(w1[0], w1[1]);
        ctx.stroke();
      }
    }
    const m = on(0, b * 0.92, -b * 0.5);
    if (m && look > 0.1) {
      ctx.strokeStyle = "#a3432f";
      ctx.lineWidth = Math.max(1, R * 0.08);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(m[0], m[1] - R * 0.08, R * 0.16, 0.35, 2.8);
      ctx.stroke();
    }
    if (R > 12 && look > 0.1) for (const s of [-1, 1]) {
      const c = on(s * b * 0.6, b * 0.72, -b * 0.36);
      ctx.fillStyle = "rgba(240,110,90,.3)";
      ctx.beginPath();
      ctx.arc(c[0], c[1], R * 0.14, 0, 7);
      ctx.fill();
    }
  }
  const brim = on(0, b * 1.32, b * 0.2), rim = on(0, 0, b * 0.24), col = q.helmet ? T.dark : T.color;
  const visor = () => {
    ctx.fillStyle = q.helmet ? T.color : T.dark;
    ctx.beginPath();
    const l = on(-b * 0.7, b * 0.62, b * 0.24), r = on(b * 0.7, b * 0.62, b * 0.24);
    ctx.moveTo(l[0], l[1]);
    ctx.quadraticCurveTo(brim[0] + (l[0] - H2[0]) * 0.75, brim[1], brim[0], brim[1] + R * 0.05);
    ctx.quadraticCurveTo(brim[0] + (r[0] - H2[0]) * 0.75, brim[1], r[0], r[1]);
    ctx.quadraticCurveTo(H2[0], rim[1] - R * 0.2, l[0], l[1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = line2;
    ctx.stroke();
  };
  if (look <= 0) visor();
  const y = rim[1];
  ctx.beginPath();
  const a = Math.asin(Math.max(-0.9, Math.min(0.9, (y - H2[1]) / (R * 1.06))));
  ctx.arc(H2[0], H2[1], R * 1.06, Math.PI - a, 2 * Math.PI + a);
  ctx.quadraticCurveTo(H2[0], y + (look > 0 ? R * 0.12 : R * 0.2), H2[0] - Math.cos(a) * R * 1.06, y);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = line2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(H2[0] - R * 0.35, H2[1] - R * 0.72, R * 0.4, R * 0.22, -0.4, 0, 7);
  ctx.fill();
  ctx.restore();
  if (q.helmet) for (const s of [-1, 1]) {
    const e = on(s * b * 1, 0, -b * 0.08);
    if ((e[0] - H2[0]) * (e[0] - H2[0]) > 0.2 * R * R || look < 0) {
      ctx.beginPath();
      ctx.ellipse(e[0], e[1], R * 0.26, R * 0.36, 0, 0, 7);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
    }
  }
  if (look > 0.1 && R > 7) {
    const f = on(0, b * 0.98, b * 0.62);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(f[0], f[1], R * 0.2, 0, 7);
    ctx.fill();
  }
  if (look > 0) visor();
}
function robotHead(ctx, { H: H2, R, on, look, T, line: line2, dark, b }) {
  const K = T.kind, st2 = () => {
    ctx.strokeStyle = dark;
    ctx.lineWidth = line2;
    ctx.stroke();
  };
  const [x, y] = H2, eye = (r, u, w, h, c, glow) => {
    const e = on(r * b, b * 0.9, u * b);
    if (!e || look < 0.02 || Math.abs(e[0] - x) > R * 1.02) return;
    if (glow) {
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(e[0], e[1], R * w * 2, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(e[0], e[1], R * w * Math.max(0.45, look), R * h, 0, 0, 7);
    ctx.fill();
  };
  if (K === "tin") {
    ctx.strokeStyle = dark;
    ctx.lineWidth = line2 * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - R);
    ctx.lineTo(x, y - R * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - R * 1.7, R * 0.2, 0, 7);
    ctx.fillStyle = "#ff5a4a";
    ctx.fill();
    st2();
    ctx.beginPath();
    ctx.roundRect(x - R * 0.95, y - R * 0.95, R * 1.9, R * 1.85, R * 0.28);
    ctx.fillStyle = "#d3d8df";
    ctx.fill();
    st2();
    ctx.fillStyle = T.color;
    ctx.beginPath();
    ctx.roundRect(x - R * 0.95, y - R * 0.95, R * 1.9, R * 0.55, [R * 0.28, R * 0.28, 0, 0]);
    ctx.fill();
    st2();
    eye(-0.42, -0.08, 0.26, 0.26, "#fff");
    eye(0.42, -0.08, 0.26, 0.26, "#fff");
    eye(-0.38, -0.08, 0.12, 0.14, "#222");
    eye(0.46, -0.08, 0.12, 0.14, "#222");
    if (look > 0.15) {
      const m = on(0, b, -b * 0.6);
      ctx.fillStyle = "#59616d";
      ctx.fillRect(m[0] - R * 0.4, m[1] - R * 0.08, R * 0.8, R * 0.18);
      ctx.strokeStyle = "#d3d8df";
      ctx.lineWidth = line2 * 0.7;
      for (let i = -1; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(m[0] + i * R * 0.2, m[1] - R * 0.08);
        ctx.lineTo(m[0] + i * R * 0.2, m[1] + R * 0.1);
        ctx.stroke();
      }
    }
  } else if (K === "heavy") {
    ctx.beginPath();
    ctx.moveTo(x - R * 1.15, y + R * 0.85);
    ctx.lineTo(x - R * 1.15, y);
    ctx.arc(x, y, R * 1.15, Math.PI, 0);
    ctx.lineTo(x + R * 1.15, y + R * 0.85);
    ctx.closePath();
    ctx.fillStyle = T.color;
    ctx.fill();
    st2();
    ctx.fillStyle = T.dark;
    ctx.fillRect(x - R * 1.15, y + R * 0.55, R * 2.3, R * 0.3);
    if (look > 0) {
      const e = on(0, b, b * 0.05);
      ctx.fillStyle = "#10201a";
      ctx.beginPath();
      ctx.roundRect(e[0] - R * 0.75, e[1] - R * 0.2, R * 1.5, R * 0.42, R * 0.2);
      ctx.fill();
      eye(-0.35, 0.05, 0.15, 0.13, "#b6ff5c", "rgba(182,255,92,.25)");
      eye(0.35, 0.05, 0.15, 0.13, "#b6ff5c", "rgba(182,255,92,.25)");
    }
  } else if (K === "quick") {
    const f = on(0, b * 1.1, 0), bk = on(0, -b * 1.9, b * 0.7), s = Math.sign(f[0] - x) || 1;
    ctx.beginPath();
    ctx.moveTo(bk[0], bk[1] - R * 0.2);
    ctx.quadraticCurveTo(x, y - R * 1.5, x + s * R * 0.9, y - R * 0.25);
    ctx.quadraticCurveTo(x + s * R * 1.05, y + R * 0.75, x, y + R * 0.9);
    ctx.quadraticCurveTo(x - s * R * 0.95, y + R * 0.6, x - s * R * 0.9, y - R * 0.1);
    ctx.closePath();
    ctx.fillStyle = T.color;
    ctx.fill();
    st2();
    if (look > 0) {
      const e = on(0, b, 0);
      ctx.fillStyle = "#18233d";
      ctx.beginPath();
      ctx.ellipse(e[0], e[1], R * 0.72 * Math.max(0.5, look), R * 0.34, 0, 0, 7);
      ctx.fill();
      st2();
      eye(-0.3, 0, 0.1, 0.18, "#5ff0ff", "rgba(95,240,255,.3)");
      eye(0.3, 0, 0.1, 0.18, "#5ff0ff", "rgba(95,240,255,.3)");
    }
  } else if (K === "eye") {
    ctx.beginPath();
    ctx.arc(x, y, R, 0, 7);
    ctx.fillStyle = T.color;
    ctx.fill();
    st2();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.beginPath();
    ctx.ellipse(x - R * 0.3, y - R * 0.6, R * 0.5, R * 0.25, -0.5, 0, 7);
    ctx.fill();
    ctx.restore();
    for (const s of [-1, 1]) {
      const e = on(s * b * 1.05, 0, 0);
      ctx.beginPath();
      ctx.arc(e[0], e[1], R * 0.26, 0, 7);
      ctx.fillStyle = T.color2;
      ctx.fill();
      st2();
    }
    if (look > 0) {
      const e = on(0, b * 0.95, 0), w = Math.max(0.5, look);
      for (const [r, c] of [[0.62, "#e9fbff"], [0.44, "#2c1b63"], [0.26, "#48e0ff"], [0.1, "#fff"]]) {
        ctx.beginPath();
        ctx.ellipse(e[0], e[1], R * r * w, R * r, 0, 0, 7);
        ctx.fillStyle = c;
        ctx.fill();
        if (r > 0.6) st2();
      }
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(x - R * 0.95, y - R * 0.6);
    for (const [dx, dy] of [[-1.1, -1.55], [-0.5, -1], [0, -1.8], [0.5, -1], [1.1, -1.55], [0.95, -0.6]]) ctx.lineTo(x + dx * R, y + dy * R);
    ctx.closePath();
    ctx.fillStyle = T.color2;
    ctx.fill();
    st2();
    ctx.beginPath();
    ctx.moveTo(x - R, y - R * 0.75);
    ctx.lineTo(x + R, y - R * 0.75);
    ctx.lineTo(x + R * 0.95, y + R * 0.45);
    ctx.lineTo(x + R * 0.4, y + R);
    ctx.lineTo(x - R * 0.4, y + R);
    ctx.lineTo(x - R * 0.95, y + R * 0.45);
    ctx.closePath();
    ctx.fillStyle = "#2a2d3a";
    ctx.fill();
    st2();
    if (look > 0) {
      for (const s of [-1, 1]) {
        const e0 = on(s * b * 0.15, b, -b * 0.12), e1 = on(s * b * 0.72, b * 0.8, b * 0.18);
        ctx.strokeStyle = "rgba(255,60,50,.35)";
        ctx.lineWidth = R * 0.42;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(...e0.slice(0, 2));
        ctx.lineTo(...e1.slice(0, 2));
        ctx.stroke();
        ctx.strokeStyle = "#ff4a3d";
        ctx.lineWidth = R * 0.18;
        ctx.stroke();
      }
      const m = on(0, b, -b * 0.6);
      ctx.fillStyle = T.color2;
      ctx.fillRect(m[0] - R * 0.3, m[1] - R * 0.06, R * 0.6, R * 0.14);
    }
  }
}
