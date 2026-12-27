/**
 * ブロック野球の 1 コマを 描く（球場・選手・球・得点・大きな 字）
 */
import { t, tm } from "./i18n";
import { FONT, plain, rubyText } from "./baseball-ruby.mjs";
import { drawFigure } from "./baseball-figure.js";
import { drawStadium } from "./baseball-stadium.js";

export const ZONE = { w: 0.5, c: 1.08, h: 0.52 };
export const TINT = { cond: "#ffb21a", bat: "#cf2c24", run: "#187a50", pitch: "#1f5cc0", field: "#6a3ac2" };
const back = (u) => {
  const c = 1.9;
  return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
};
export function render(ctx, cam, S, W, H, time) {
  const sh = S.calm ? 0 : S.shake || 0;
  cam.setup(W, H, Math.sin(time * 71) * sh * 7, Math.cos(time * 83) * sh * 6);
  drawStadium(ctx, cam, S, time);
  if (S.zone && !S.zone.front) zone(ctx, cam, S);
  const b = S.ball;
  if (b && b.p[2] > 0.15 && !b.pitch) {
    const g = cam.at([b.p[0], b.p[1], 0]);
    if (g) {
      const r = Math.max(2, g[2] * b.r);
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.beginPath();
      ctx.ellipse(g[0], g[1], r, r * 0.45, 0, 0, 7);
      ctx.fill();
    }
  }
  const list = S.actors.map((a) => [cam.cam([a.x, a.y, 0])[2], () => drawFigure(ctx, cam, a)]);
  if (b) list.push([cam.cam(b.p)[2] - (b.pitch ? 0.4 : 0), () => ball(ctx, cam, b)]);
  if (S.zone) list.push([cam.cam([0, 0.1, 0])[2] + 0.6, () => zone(ctx, cam, S)]);
  list.sort((p, q) => q[0] - p[0]);
  for (const [, f] of list) f();
  particles(ctx, cam, S);
  if (S.calm) S.flash = S.speedlines = 0;
  if (S.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, S.flash)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (S.speedlines > 0) lines(ctx, W, H, S.speedlines, time);
  if (S.dim) {
    ctx.fillStyle = `rgba(8,14,32,${S.dim})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (S.hud) hud(ctx, S, W, H);
  if (S.tag) tag(ctx, S.tag, W, H, time);
  if (S.msg && !S.paused) message(ctx, S.msg, W, H, time);
  if (S.paused) {
    ctx.fillStyle = "rgba(8,14,32,.45)";
    ctx.fillRect(0, 0, W, H);
    rubyText(ctx, tm("bb_time"), W / 2, H * 0.55, Math.min(46, W * 0.12), { align: "center", stroke: "#15233f", width: 9, fill: "#ffd84a", weight: 900 });
  }
}
function zone(ctx, cam, S) {
  const { w, c, h } = ZONE, a = cam.at([-w, 0, c + h]), b = cam.at([w, 0, c - h]);
  if (!a || !b) return;
  const x = a[0], y = a[1], ww = b[0] - x, hh = b[1] - y;
  ctx.fillStyle = "rgba(255,255,255,.13)";
  ctx.fillRect(x, y, ww, hh);
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const k of [0.27, 0.73]) {
    ctx.moveTo(x + ww * k, y);
    ctx.lineTo(x + ww * k, y + hh);
    ctx.moveTo(x, y + hh * k);
    ctx.lineTo(x + ww, y + hh * k);
  }
  ctx.stroke();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, y, ww, hh);
  const put = (m) => [x + ww * (0.5 + m.nx * 0.5), y + hh * (0.5 - m.nh * 0.5)];
  (S.zone.marks || []).forEach((m, i, all) => {
    const [mx, my] = put(m), now = i === all.length - 1;
    ctx.globalAlpha = now ? 1 : 0.35 + 0.1 * i;
    const R = ww * 0.075;
    ctx.fillStyle = m.type === "straight" ? "#ff5a4a" : m.type === "curve" ? "#4ab8ff" : "#b98bff";
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, 7);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  if (S.zone.lock) {
    const [mx, my] = put(S.zone.lock), r = ww * (0.16 + 0.1 * (1 - S.zone.lock.k));
    ctx.strokeStyle = "#ffd84a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, 7);
    ctx.moveTo(mx - r * 1.5, my);
    ctx.lineTo(mx - r * 0.6, my);
    ctx.moveTo(mx + r * 0.6, my);
    ctx.lineTo(mx + r * 1.5, my);
    ctx.moveTo(mx, my - r * 1.5);
    ctx.lineTo(mx, my - r * 0.6);
    ctx.moveTo(mx, my + r * 0.6);
    ctx.lineTo(mx, my + r * 1.5);
    ctx.stroke();
  }
}
function ball(ctx, cam, b) {
  const s = cam.at(b.p);
  if (!s) return;
  const r = Math.max(b.min || 2.6, s[2] * b.r), t = (b.trail || []).map((p) => cam.at(p)).filter(Boolean);
  for (let i = 1; i < t.length; i++) {
    const k = i / t.length;
    ctx.strokeStyle = b.fire ? `rgba(255,${120 + 90 * k},40,${0.75 * k})` : `rgba(255,255,255,${0.6 * k})`;
    ctx.lineWidth = r * 1.8 * k;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(t[i - 1][0], t[i - 1][1]);
    ctx.lineTo(t[i][0], t[i][1]);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#1b1f2e";
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.beginPath();
  ctx.arc(s[0], s[1], r, 0, 7);
  ctx.fill();
  ctx.stroke();
  if (r > 5) {
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(b.spin || 0);
    ctx.strokeStyle = "#e0402f";
    ctx.lineWidth = r * 0.15;
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(k * r * 1.05, 0, r * 0.8, k < 0 ? -0.85 : Math.PI - 0.85, k < 0 ? 0.85 : Math.PI + 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }
}
function particles(ctx, cam, S) {
  for (const p of S.parts || []) {
    const q = p.screen ? [p.x, p.y, 1] : cam.at([p.x, p.y, p.h]);
    if (!q) continue;
    const a = Math.max(0, Math.min(1, p.life * 2.2));
    ctx.globalAlpha = a;
    ctx.fillStyle = p.c;
    const s = p.screen ? p.s : Math.max(1.5, p.s * q[2]);
    if (p.flat) {
      ctx.save();
      ctx.translate(q[0], q[1]);
      ctx.rotate(p.life * 7 + p.x);
      ctx.fillRect(-s, -s * 0.5 * Math.abs(Math.sin(p.life * 9 + p.x)), s * 2, s);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(q[0], q[1], s, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
function lines(ctx, W, H, k, time) {
  ctx.strokeStyle = `rgba(255,255,255,${0.75 * k})`;
  for (let i = 0; i < 34; i++) {
    const a = i * 0.1848 + Math.floor(time * 24) * 0.7, r0 = W * (0.34 + 0.12 * Math.abs(Math.sin(i * 7.3 + time * 40)));
    ctx.lineWidth = 1 + 3 * Math.abs(Math.sin(i * 3.1));
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * 0.8);
    ctx.lineTo(W / 2 + Math.cos(a) * W, H / 2 + Math.sin(a) * W);
    ctx.stroke();
  }
}
const box = (ctx, x, y, w, h, r, c) => {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
};
function hud(ctx, S, W, H) {
  const u = S.hud, m = W < 350 ? 0.86 : W > 560 ? 1.25 : 1;
  ctx.save();
  ctx.scale(m, m);
  W /= m;
  H /= m;
  // 得点板は 打者と 反対の 側に 出す（バットに 重ならない）。左打者は u.flip
  ctx.save();
  ctx.translate(u.flip ? 0 : W - 174, 0);
  box(ctx, 8, 8, 158, 64, 9, "rgba(12,20,40,.9)");
  u.teams.forEach((q, i) => {
    const y = 13 + i * 19;
    box(ctx, 13, y, 5, 16, 2, q.color);
    if (u.half === i) {
      ctx.fillStyle = "#ffd84a";
      ctx.beginPath();
      ctx.moveTo(22, y + 3);
      ctx.lineTo(29, y + 8);
      ctx.lineTo(22, y + 13);
      ctx.fill();
    }
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = `800 12.5px ${FONT}`;
    ctx.fillText(t("bb_ts_" + q.id), 32, y + 8.5, 56);
    ctx.textAlign = "right";
    ctx.font = `900 17px ${FONT}`;
    ctx.fillText(u.score[i], 112, y + 9);
  });
  rubyText(ctx, tm("bb_inning", u.inning), 141, 31, 15, { align: "center", rt: 0.58 });
  rubyText(ctx, tm(u.half ? "bb_bottom" : "bb_top"), 141, 49.5, 12, { align: "center", rt: 0.66, fill: "#ffd84a" });
  const dot = (x, n, max, c, l) => {
    ctx.font = `800 10px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#c7d0e2";
    ctx.fillText(l, x, 62.5);
    for (let i = 0; i < max; i++) {
      ctx.beginPath();
      ctx.arc(x + 14 + i * 9.5, 62, 3.6, 0, 7);
      ctx.fillStyle = i < n ? c : "rgba(255,255,255,.2)";
      ctx.fill();
    }
  };
  dot(14, u.balls, 3, "#55d66b", "B");
  dot(63, u.strikes, 2, "#ffd84a", "S");
  dot(103, u.outs, 2, "#ff5a4a", "O");
  ctx.restore();
  const cx = u.flip ? W - 38 : 38, cy = 40;
  box(ctx, cx - 30, 8, 60, 56, 9, "rgba(12,20,40,.9)");
  ctx.strokeStyle = "rgba(255,255,255,.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 17);
  ctx.lineTo(cx + 18, cy - 1);
  ctx.lineTo(cx, cy - 19);
  ctx.lineTo(cx - 18, cy - 1);
  ctx.closePath();
  ctx.stroke();
  const spot = (b) => {
    const p = [[0, 17], [18, -1], [0, -19], [-18, -1], [0, 17]], i = Math.max(0, Math.min(3, Math.floor(b))), k = b - i;
    return [cx + p[i][0] + (p[i + 1][0] - p[i][0]) * k, cy + p[i][1] + (p[i + 1][1] - p[i][1]) * k];
  };
  for (const b of [1, 2, 3]) {
    const [x, y] = spot(b);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.785);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-4.4, -4.4, 8.8, 8.8);
    ctx.restore();
  }
  for (const b of u.dots) {
    const [x, y] = spot(b.at);
    ctx.beginPath();
    ctx.arc(x, y, 5.4, 0, 7);
    ctx.fillStyle = b.out ? "#8a93a5" : S.teamNow.color === "#1b1d26" ? "#ffcf3a" : S.teamNow.color;
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  // 左下は タイムと 速さの ボタン（block-screen の bb-ctl）なので、その 右に 出す
  const px = (w) => u.flip ? 124 / m : W - w - 8;
  // 「投げる」「次の球」が 出て いる 間は、その 上に 出す
  if (S.turn) ctx.translate(0, -70 / m);
  if (u.batter) {
    const p = u.batter, w = 134, x = px(w);
    box(ctx, x, H - 42, w, 34, 8, "rgba(12,20,40,.9)");
    box(ctx, x, H - 42, 5, 34, 2, S.teamNow.color);
    rubyText(ctx, tm("bb_order", p.no), x + 13, H - 14, 12, { rt: 0.7, fill: "#ffd84a" });
    rubyText(ctx, tm(...p.name), x + w - 8, H - 14.5, 15, { align: "right", rt: 0.58 });
  }
  if (u.pitch) {
    const t = `${u.pitch.name}  ${u.pitch.kmh}km/h`;
    ctx.font = `800 13px ${FONT}`;
    const w = ctx.measureText(t).width + 18, x = px(w);
    box(ctx, x, H - 70, w, 24, 7, "rgba(12,20,40,.9)");
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t, x + w / 2, H - 57.5);
  }
  ctx.restore();
}
function tag(ctx, T, W, H, time) {
  const k = back(Math.min(1, (time - T.t0) / 0.16)), s = Math.max(14, Math.min(21, Math.min(W, H * 1.3) * 0.043));
  const wide = (t) => {
    ctx.font = `800 ${s}px ${FONT}`;
    return [...t.matchAll(/([\u4e00-\u9fff々]+)《([^》]+)》/g)].reduce((a, m) => a + Math.max(0, m[2].length * s * 0.5 - m[1].length * s), 0) + ctx.measureText(plain(t)).width + s * 1.2;
  };
  const items = [...T.conds.map((c) => [c, TINT.cond, "#1d1300"]), ...T.acts.map((a) => [a, T.color, "#fff"])], h = s * 2.05, gap = s * (T.tall ? 0.5 : 0.85), ws = items.map((i) => wide(i[0]));
  const tall = T.tall, bw = tall ? Math.max(...ws) : ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1), bh = tall ? h * items.length + gap * (items.length - 1) : h;
  const fit = Math.min(1, W * (tall ? 0.36 : 0.94) / bw), cx = Math.max(bw * fit / 2 + 6, Math.min(W - bw * fit / 2 - 6, W * T.x));
  ctx.save();
  // 左下の タイムと 速さの ボタン（bb-ctl）に かかる ときは、その 上に 出す
  ctx.translate(cx, cx - bw * fit / 2 < 122 ? Math.min(H * T.y, H - 66 - bh * fit / 2) : H * T.y);
  ctx.scale(k * fit, k * fit);
  let x = -bw / 2, y = tall ? -bh / 2 : -h / 2;
  const n = T.conds.length;
  items.forEach(([t, c, f], i) => {
    const w = tall ? bw : ws[i];
    ctx.shadowColor = "rgba(0,0,0,.4)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    box(ctx, x, y, w, h, s * 0.45, c);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
    rubyText(ctx, t, x + w / 2, y + h * 0.77, s, { align: "center", fill: f, rt: 0.5 });
    if (i < items.length - 1) {
      const ax = tall ? 0 : x + w + gap / 2, ay = tall ? y + h + gap / 2 : 0;
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#1b1f2e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const q = s * 0.36;
      if (i !== n - 1) {
        ctx.lineWidth = 0;
      } else {
        if (tall) {
          ctx.moveTo(-q * 1.2, ay - q * 0.7);
          ctx.lineTo(q * 1.2, ay - q * 0.7);
          ctx.lineTo(0, ay + q * 0.9);
        } else {
          ctx.moveTo(ax - q * 0.7, -q * 1.2);
          ctx.lineTo(ax + q * 0.9, 0);
          ctx.lineTo(ax - q * 0.7, q * 1.2);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      }
    }
    if (tall) y += h + gap;
    else x += w + gap;
  });
  ctx.restore();
}
function message(ctx, M, W, H, time) {
  const a = time - M.t0, k = back(Math.min(1, a / 0.2)), out = Math.max(0, Math.min(1, (M.t0 + M.dur - time) / 0.18));
  if (out <= 0) return;
  const len = plain(M.text).length, s = Math.min(W * (M.big ? 0.17 : 0.125), W * 0.92 / len) * (M.big ? 1 : 1);
  ctx.save();
  ctx.globalAlpha = out;
  // 上の 得点板には かけない
  ctx.translate(W / 2, Math.max(H * (M.y ?? 0.5), (W < 350 ? 62 : W > 560 ? 90 : 72) + s * 0.75));
  ctx.scale(k, k);
  if (M.tilt) ctx.rotate(-0.06);
  rubyText(ctx, M.text, 0, s * 0.35, s, { align: "center", fill: "#fff", stroke: "#fff", width: s * 0.36, weight: 900, rt: 0.36 });
  rubyText(ctx, M.text, 0, s * 0.35, s, { align: "center", fill: M.color || "#e5342b", stroke: "#15233f", width: s * 0.2, weight: 900, rt: 0.36 });
  if (M.sub) rubyText(ctx, M.sub, 0, s * 0.35 + 34, 17, { align: "center", stroke: "#15233f", width: 6, rt: 0.55 });
  ctx.restore();
}
