/**
 * ロボの 冒険の 画面を 1 コマ 描く
 */
import { tm } from "./i18n";
import { FONT, parts, plain, rubyText } from "./baseball-ruby.mjs";
import { PROGRAMS, wordKey } from "./robo-blocks.mjs";
import { INK, bolt, box, clamp, ease, glow, mix, out, oval, poly, shape } from "./robo-draw";
import { FOE, foe, mob, shield } from "./robo-foes";
import { EYE, POSE, robot } from "./robo-robot";
import { GY, SKY, VH, backdrop, ground, screw, thing, zap } from "./robo-world";

const MOB = { field: "#e0407a", canyon: "#4a68d8", sky: "#f2653a", plant: "#e84a5e", castle: "#7a55d6" };
const COL = { run: "#187a50", fight: "#cf2c24", foe: "#6a3ac2" };
const width = (c, t, size) => {
  let w = 0;
  for (const p of parts(document.documentElement.dataset.ruby === "off" ? plain(t) : t)) {
    c.font = `800 ${size}px ${FONT}`;
    let a = c.measureText(p.t).width;
    if (p.r) {
      c.font = `800 ${Math.max(8, size * 0.46)}px ${FONT}`;
      a = Math.max(a, c.measureText(p.r).width * 0.98);
    }
    w += a;
  }
  return w;
};
function chip(c, text, x, y, kind, size = 14.5, align = "center") {
  const w = width(c, text, size) + 20, h = size * 2.05, l = align === "center" ? x - w / 2 : x;
  box(c, l, y, w, h, kind === "cond" ? h / 2 : 8);
  shape(c, kind === "cond" ? "#ffcf5a" : COL[kind], 3);
  rubyText(c, text, l + w / 2, y + h - size * 0.42, size, { align: "center", fill: kind === "cond" ? INK : "#fff" });
  return w;
}
const heart = (c, x, y, s, on) => {
  c.beginPath();
  c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.75, y - s * 1.05, x, y - s * 0.32);
  c.bezierCurveTo(x + s * 0.75, y - s * 1.05, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  c.closePath();
  shape(c, on ? "#ff4b62" : "#39456b", 2.4, "#0c1430");
  if (on) {
    oval(c, x - s * 0.42, y - s * 0.3, s * 0.2);
    shape(c, "rgba(255,255,255,.8)", 0);
  }
};
const TOP = { pit: 52, wide: 60, mob: 62, fly: 134, box: 56, tall: 122, low: 138, zap: 130 };
export function render(c, S, W, H) {
  const k = Math.min(H / VH, W / 372), sky = H / k - VH, vw = W / k, rx = clamp(vw * 0.235, 78, 190), t = S.t;
  c.save();
  c.scale(k, k);
  c.fillStyle = SKY[S.theme];
  c.fillRect(0, 0, vw, sky + 1);
  c.translate(0, sky);
  if (S.shake) c.translate(Math.sin(t * 91) * S.shake * 0.6, Math.cos(t * 83) * S.shake * 0.5);
  const cam = S.wx - rx;
  S.home2 = S.home ? S.home + Math.min(120, (vw - 400) * 0.35) * (vw > 400) : 0;
  const push = S.home ? S.home2 - S.home : 0;
  c.save();
  c.translate(0, -S.lift);
  backdrop(c, S.theme, cam, vw, t);
  // 高く とんだ ときと、大きな 敵が 空に いる ときは、体力の 枠に かくれない ように 少し 下げる
  const tall = S.foe && !S.foe.dead ? S.foe.y + FOE[S.foe.id].h * S.foe.scale - (GY + sky - 60) : 0;
  const down = S.mode === "fight" ? clamp(tall, 0, 40) : 0;
  c.translate(0, Math.max(clamp((S.y - 60) * 0.5, 0, 34), down));
  const pits = S.obs.flatMap((o) => o.items.filter((q) => q.k === "pit" || q.k === "wide").map((q) => [q.x - q.half, q.x + q.half]));
  ground(c, S.theme, cam, vw, pits, t);
  c.translate(-cam, 0);
  const near = (x) => x > cam - 160 && x < cam + vw + 160, Y = (y) => GY - y;
  for (const o of S.obs) for (const q of o.items) {
    if (!near(q.x)) continue;
    if (q.k === "zap") zap(c, q.x, q.half - 10, q.on, t);
    else if (q.gone) continue;
    else if (q.k === "mob" || q.k === "fly") mob(c, q.x, GY - (q.up || 0), t + q.x, q.k === "fly", MOB[S.theme]);
    else if (q.k === "low") thing(c, "low", q.x, t, { up: q.lift });
    else if (q.k !== "pit" && q.k !== "wide") thing(c, q.k, q.x, t);
  }
  for (const s of S.coins) if (near(s.x)) {
    if (!s.got) screw(c, s.x, Y(s.y), t);
    else {
      const u = (t - s.got) / 0.35;
      if (u < 1) {
        c.globalAlpha = 1 - u;
        screw(c, s.x, Y(s.y + 40 * u), t * 4);
        c.globalAlpha = 1;
      }
    }
  }
  const L = S.look, px = S.wx + S.dx;
  if (L && !L.foe && L.age < 0.55) {
    const q = L.it, tx = q.x - q.half * 0.4, ty = q.k === "fly" ? 86 : q.k === "pit" || q.k === "wide" ? 0 : 26;
    c.globalAlpha = 0.42 * (1 - L.age / 0.55);
    poly(c, [px + 22, Y(S.y + EYE)], [tx, Y(ty + 26)], [tx, Y(Math.max(0, ty - 24))]);
    shape(c, "#aef8ff", 0);
    c.globalAlpha = 1;
  }
  const f = S.foe, fx = f ? S.wx + f.x + f.dx + push * clamp((f.x - 44) / 150) : 0;
  if (f && !f.dead) {
    const y = Y(f.y);
    c.fillStyle = "rgba(20,20,50,.25)";
    oval(c, fx, GY + 3, FOE[f.id].w * 0.8 * (1 - f.y / 260), 5);
    c.fill();
    if (f.pose === "charge" || f.pose === "smash") glow(c, fx, y - FOE[f.id].h * 0.55, 92 + Math.sin(t * 20) * 8, "rgba(255,240,120,.8)");
    if (f.pose === "air" || f.pose === "gair") {
      if (f.id !== "bat") for (const s of [-1, 1]) {
        poly(c, [fx + s * 20 - 9, y - 2], [fx + s * 20 + 9, y - 2], [fx + s * 20, y + 24 + Math.sin(t * 50) * 7]);
        shape(c, "#ffb52e", 0);
      }
    }
    c.save();
    c.translate(fx, y);
    c.scale(f.scale, f.scale);
    foe(c, f.id, 0, 0, { t, pose: f.pose, hurt: f.hurt > 0, roll: -f.roll, squash: f.squash });
    if (f.hurt > 0.36 && f.hurt < 90) glow(c, -6, -FOE[f.id].h / 2, 70, "rgba(255,255,255,.95)");
    c.restore();
    if (f.shield > 0) shield(c, fx - FOE[f.id].w * f.scale - 12, y + 2, Math.min(112, FOE[f.id].h * f.scale + 16), t, f.shield, f.broke);
    if (f.pose === "shot") glow(c, fx - 44, Y(46), 16 + Math.sin(t * 40) * 5, "rgba(255,120,80,.95)");
    if (f.pose === "open") {
      c.font = `900 26px ${FONT}`;
      c.textAlign = "center";
      c.strokeStyle = INK;
      c.lineWidth = 6;
      const by = y - FOE[f.id].h - 6 + Math.sin(t * 6) * 3;
      c.strokeText("？", fx + 26, by);
      c.fillStyle = "#fff";
      c.fillText("？", fx + 26, by);
    }
  }
  if (!S.hide && !(S.blink && Math.floor(t * 16) % 2)) {
    c.fillStyle = "rgba(20,20,50,.25)";
    if (S.y >= 0 && !pits.some(([a, b]) => px > a && px < b)) {
      oval(c, px, GY + 3, 25 * (1 - S.y / 260), 4.5);
      c.fill();
    }
    const [n, u] = S.pose, p = n === "run" ? POSE.run(S.ph) : n === "jump" || n === "beam" || n === "punch" ? POSE[n](u) : POSE[n](t);
    if (n === "beam" && S.v) {
      const q = POSE.run(S.ph);
      Object.assign(p, { ff: q.ff, fb: q.fb, tf: q.tf, tb: q.tb, hip: q.hip });
    }
    p.rot = S.rot;
    if (S.chute) {
      c.strokeStyle = INK;
      c.lineWidth = 2;
      for (const s of [-44, -15, 15, 44]) {
        c.beginPath();
        c.moveTo(px, Y(S.y + 60));
        c.lineTo(px + s, Y(S.y + 128));
        c.stroke();
      }
      c.beginPath();
      c.arc(px, Y(S.y + 126), 47, Math.PI, 0);
      c.closePath();
      shape(c, "#fff", 3.4);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(px + s * 15, Y(S.y + 126));
        c.quadraticCurveTo(px + s * 14, Y(S.y + 160), px, Y(S.y + 173));
        c.quadraticCurveTo(px + s * 34, Y(S.y + 168), px + s * 47, Y(S.y + 126));
        c.closePath();
        shape(c, "#ff7a1a", 2.6);
      }
    }
    const vx = S.v > 40;
    if (vx && S.mode !== "intro") {
      c.strokeStyle = "rgba(255,255,255,.5)";
      c.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        const q = (t * 3 + i * 0.37) % 1, yy = Y(S.y + 18 + i * 25);
        c.globalAlpha = 1 - q;
        c.beginPath();
        c.moveTo(px - 46 - q * 46, yy);
        c.lineTo(px - 68 - q * 46, yy);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    robot(c, px, Y(S.y), p, { t, power: S.power, drag: S.v > 40 || S.y > 6 ? 1 : 0.35, fist: n === "punch" && u > 0.3 ? 1.6 : 1 });
    if (S.shock) for (let i = 0; i < 4; i++) bolt(c, px - 24 + i * 14, Y(S.y + 92), px - 30 + i * 18, Y(S.y + 4), t, 9, 2.6, "#fffbd0", i * 5);
    if (S.guard) {
      c.save();
      c.translate(px + 4, Y(S.y + 46));
      c.scale(S.guard, S.guard);
      c.beginPath();
      for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 62, Math.sin(i * 1.047) * 62);
      c.closePath();
      c.fillStyle = "rgba(110,235,255,.32)";
      c.fill();
      c.strokeStyle = "#d6fbff";
      c.lineWidth = 5;
      c.lineJoin = "round";
      c.stroke();
      c.strokeStyle = "rgba(60,180,230,.9)";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }
  }
  const B = S.beam;
  if (B) {
    const a = px + B.x0, x1 = Math.max(a + 10, B.x1 + (f && B.x1 < S.wx + 420 ? push : 0)), y = Y(S.y + EYE), w = (S.power ? 26 : 12) * Math.sin(Math.min(1, B.age * 1.25 + 0.15) * Math.PI) + 2, e = mix(a, x1, out(B.age * 2.4));
    c.lineCap = "round";
    for (const [q, col] of [[w * 2.3, "rgba(90,235,255,.4)"], [w * 1.3, "#54e2ff"], [w * 0.6, "#fff"]]) {
      c.strokeStyle = col;
      c.lineWidth = q;
      c.beginPath();
      c.moveTo(a, y);
      c.lineTo(e, y);
      if (B.back && B.age > 0.3) c.lineTo(e - 70, y - 90);
      c.stroke();
    }
    glow(c, a, y, 24, "rgba(200,255,255,.95)");
  }
  if (S.shot) {
    const x = S.wx + S.shot.x + push * clamp((S.shot.x - 26) / 150), y = Y(S.shot.y);
    glow(c, x, y, 34, S.shot.back ? "rgba(120,235,255,.9)" : "rgba(255,140,60,.9)");
    oval(c, x, y, 13);
    shape(c, S.shot.back ? "#54e2ff" : "#ff5d3a", 3);
    oval(c, x - 3, y - 4, 5);
    shape(c, "#fff3c4", 0);
  }
  if (S.wave) {
    const x = S.wx + S.wave.x + push * clamp((S.wave.x - 10) / 150);
    for (let i = 0; i < 4; i++) {
      const h = 58 - i * 11, q = x + i * 24;
      poly(c, [q - 16, GY], [q - 8 + Math.sin(t * 40 + i) * 4, GY - h], [q + 16, GY]);
      shape(c, i % 2 ? "#ffb52e" : "#ffe14a", 3);
    }
    glow(c, x + 20, GY - 20, 70, "rgba(255,230,120,.7)");
  }
  for (const p of S.parts) {
    if (p.age < 0) continue;
    const u = p.age / p.life, x = p.x, y = Y(p.y);
    if (p.ring) {
      c.globalAlpha = 1 - u;
      oval(c, x, y, p.r * out(u) + 6);
      c.strokeStyle = p.c;
      c.lineWidth = 8 * (1 - u) + 1;
      c.stroke();
    } else if (p.puff) {
      c.globalAlpha = 1 - u * u;
      oval(c, x, y, p.r * (0.6 + u * 0.7));
      c.fillStyle = p.c;
      c.fill();
    } else if (p.suck) {
      c.globalAlpha = 1 - u;
      oval(c, mix(x, px, u), Y(mix(p.y, 44, u)), p.r);
      c.fillStyle = p.c;
      c.fill();
    } else {
      c.globalAlpha = Math.min(1, (1 - u) * 2.5);
      c.fillStyle = p.c;
      if (p.sq) {
        c.save();
        c.translate(x, y);
        c.rotate(p.age * 9 + p.r);
        c.fillRect(-p.r * 0.8, -p.r * 0.5, p.r * 1.6, p.r);
        c.restore();
      } else {
        oval(c, x, y, p.r * (1 - u * 0.6));
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }
  let seen = null;
  if (L && S.mode !== "over") {
    const ids = L.facts.filter((id) => id !== "full"), prog = L.foe ? "fight" : "run", list = ids.filter((id) => PROGRAMS[prog].conds.some((b) => b.id === id)).map((id) => tm(wordKey(prog, "conds", id))), e = out(L.age * 6), size = 14.5, ws = list.map((q2) => width(c, q2, size) + 20), all = ws.reduce((a, b) => a + b + 5, -5);
    let x = L.foe ? fx : L.it.x, y = L.foe ? Y(f.y) - Math.min(170, FOE[f.id].h * f.scale) - 36 : GY - TOP[L.it.k] - 20;
    if (L.foe && (f.pose === "air" || f.pose === "gair")) {
      x -= FOE[f.id].w * f.scale + all / 2 + (f.shield > 0 ? 34 : 14);
      y = Y(f.y) - FOE[f.id].h * f.scale * 0.5 - 14;
    } else if (L.foe && f.id === "king") {
      x -= 62;
      y = 66;
    }
    x = clamp(x, cam + all / 2 + 8, cam + vw - all / 2 - 8);
    y = Math.max(L.foe ? 62 : 48, y);
    seen = { l: x - all / 2, r: x + all / 2, y };
    c.globalAlpha = clamp((1.5 - L.age) * 5) * (L.foe ? clamp(1 - (Math.max(S.y, S.dx) - 12) / 30) : 1);
    let q = x - all / 2;
    list.forEach((s, i) => {
      chip(c, s, q + ws[i] / 2, y + (1 - e) * 12, "cond", size);
      q += ws[i] + 5;
    });
    c.globalAlpha = 1;
  }
  if (S.act && S.mode !== "over" && !S.hide) {
    const a = S.act, e = out(a.age * 7), s = tm(wordKey(a.prog, "acts", a.id)), w = width(c, s, 14.5) + 20;
    c.globalAlpha = clamp((1.2 - a.age) * 5) * clamp(1 - (S.y - 34) / 40);
    const x = clamp(S.wx + 2, cam + w / 2 + 6, 1e9);
    let y = Math.max(70, Y(clamp(S.y, 0, 60)) - 140);
    // 見えた ものの 札に 重なる ときは、その 上（入らなければ 下）へ よける
    if (seen && x + w / 2 > seen.l - 4 && x - w / 2 < seen.r + 4 && Math.abs(y - seen.y) < 35) y = seen.y - 35 > 44 - sky ? seen.y - 35 : seen.y + 35;
    chip(c, s, x, y + (1 - e) * 12, a.prog);
    c.globalAlpha = 1;
  }
  c.restore();
  for (const p of S.pops) {
    const e = out(p.age * 7), x = p.x === "foe" ? clamp(fx - cam, 40, vw - 34) : p.x === "mid" ? vw * 0.5 : p.x, y = (p.x === "foe" ? Math.max(112, Y(p.y)) : p.y) - p.age * 10;
    c.globalAlpha = clamp((p.life - p.age) * 4);
    rubyText(c, p.text, x, y, p.size * mix(1.5, 1, e), { align: "center", fill: p.color, stroke: INK, width: 6, weight: 900 });
    c.globalAlpha = 1;
  }
  if (S.mode === "run" || S.mode === "fight") {
    // 縦に 長い 舞台でも、体力などは いつも いちばん 上に 出す
    c.save();
    c.translate(0, -sky);
    hud(c, S, vw, t);
    c.restore();
  }
  if (S.banner) {
    const b = S.banner, a = clamp(Math.min(b.age * 6, (b.life - b.age) * 5)), y = 50;
    c.globalAlpha = a;
    c.fillStyle = "rgba(12,20,48,.82)";
    poly(c, [0, y], [vw, y - 10], [vw, y + 62], [0, y + 72]);
    c.fill();
    if (b.sub) rubyText(c, b.sub, vw / 2, y + 24, 14, { align: "center", fill: "#ffd84a" });
    rubyText(c, b.text, vw / 2 + (1 - ease(b.age * 4)) * 90, y + (b.sub ? 55 : 50), b.sub ? 27 : 28, { align: "center", fill: "#fff", stroke: INK, width: 5, weight: 900 });
    c.globalAlpha = 1;
  }
  if (S.cap && S.mode !== "over") {
    const q = S.cap, a = clamp(Math.min(q.age * 7, (q.life - q.age) * 5));
    // 左下は タイムと 速さの ボタン（block-screen の bb-ctl）なので、体力の すぐ 下に 出す
    c.save();
    c.translate(0, -182);
    c.globalAlpha = a;
    box(c, 6, 240, vw - 12, 56, 11);
    c.fillStyle = "rgba(12,20,48,.93)";
    c.fill();
    c.strokeStyle = "#ff5d5d";
    c.lineWidth = 2.5;
    c.stroke();
    if (q.only) rubyText(c, q.text, vw / 2, 275, 14, { align: "center" });
    else {
      const ts = q.cond.map((id) => tm(wordKey(q.prog, "conds", id))), as = tm(wordKey(q.prog, "acts", q.act)), z = 12, w1 = ts.map((s) => width(c, s, z) + 20), w2 = width(c, as, z) + 20, none = ts.length ? 0 : width(c, tm("bb_else"), z), all = w1.reduce((x2, y) => x2 + y + 4, 0) + none + 18 + w2;
      let x = vw / 2 - all / 2;
      ts.forEach((s, i) => {
        chip(c, s, x, 243, "cond", z, "left");
        x += w1[i] + 4;
      });
      if (none) {
        rubyText(c, tm("bb_else"), x, 260, z);
        x += none;
      }
      poly(c, [x + 5, 249], [x + 13, 255], [x + 5, 261]);
      c.fillStyle = "#fff";
      c.fill();
      chip(c, as, x + 18, 243, q.prog, z, "left");
      let size = 13;
      while (size > 10 && width(c, q.text, size) > vw - 26) size -= 0.5;
      rubyText(c, q.text, vw / 2, 290, size, { align: "center" });
    }
    c.restore();
  }
  if (S.white) {
    c.fillStyle = `rgba(255,255,255,${S.calm ? S.white * 0.3 : S.white * 0.85})`;
    c.fillRect(0, 0, vw, VH);
  }
  if (S.paused) {
    c.fillStyle = "rgba(12,20,48,.4)";
    c.fillRect(0, 0, vw, VH);
    for (const s of [-1, 1]) {
      box(c, vw / 2 + s * 15 - 8, 118, 16, 52, 5);
      shape(c, "#fff", 4);
    }
  }
  c.restore();
}
function hud(c, S, vw, t) {
  const panel = (x, y, w, h) => {
    box(c, x, y, w, h, 9);
    c.fillStyle = "rgba(12,20,48,.86)";
    c.fill();
  };
  panel(6, 6, 116, S.mode === "fight" ? 50 : 30);
  for (let i = 0; i < 5; i++) {
    const lost = i >= S.hearts, s = 8.6 * (S.beat > 0.6 && i === S.hearts ? 1.5 : 1);
    heart(c, 21 + i * 21.5, 21, s, !lost);
  }
  if (S.mode === "run") {
    const w = Math.min(230, vw - 214), x = 130;
    panel(x - 2, 6, w + 12, 30);
    c.fillStyle = "#39456b";
    box(c, x + 6, 18, w - 4, 6, 3);
    c.fill();
    const u = clamp(S.wx / S.end);
    c.fillStyle = "#ffd84a";
    box(c, x + 6, 18, Math.max(6, (w - 4) * u), 6, 3);
    c.fill();
    oval(c, x + 6 + (w - 4) * u, 21, 7);
    shape(c, "#ff7a1a", 2.4, "#fff");
    const q = x + w;
    poly(c, [q, 11], [q + 7, 21], [q, 31], [q - 7, 21]);
    shape(c, "#ff4b4b", 2);
    const cx = vw - 66;
    panel(cx - 4, 6, 64, 30);
    c.save();
    c.translate(cx + 10, 21);
    c.scale(0.85, 0.85);
    screw(c, 0, 0, 0);
    c.restore();
    c.font = `800 16px ${FONT}`;
    c.textAlign = "left";
    c.fillStyle = "#fff";
    c.fillText(String(S.got), cx + 24, 27);
  } else {
    const n = S.turns, w = 92 / n;
    box(c, 13, 37, 98, 13, 3);
    c.strokeStyle = "#c3cfe6";
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = "#c3cfe6";
    c.fillRect(112, 41, 3, 5);
    const low = S.left <= 4;
    for (let i = 0; i < S.left; i++) {
      c.fillStyle = low ? Math.floor(t * 5) % 2 ? "#ff5d5d" : "#ffb0b0" : "#6fe08a";
      c.fillRect(16 + i * w, 40, w - 1.4, 7);
    }
    const f = S.foe, x = 130, q = vw - x - 6;
    panel(x, 6, q, 50);
    rubyText(c, tm("rb_f_" + f.id), x + 10, 27, 16, { weight: 900 });
    box(c, x + 9, 35, q - 18, 13, 5);
    c.fillStyle = "#39456b";
    c.fill();
    const u = clamp(f.show / f.max), r = clamp(f.hp / f.max);
    if (u > 0.01) {
      box(c, x + 9, 35, (q - 18) * u, 13, 5);
      c.fillStyle = "#fff";
      c.fill();
    }
    if (r > 0) {
      box(c, x + 9, 35, (q - 18) * r, 13, 5);
      c.fillStyle = r > 0.5 ? "#ff7a4a" : "#ff4b62";
      c.fill();
    }
    c.strokeStyle = "rgba(12,20,48,.7)";
    c.lineWidth = 1.4;
    if (f.max < 16) for (let i = 1; i < f.max; i++) {
      const a = x + 9 + (q - 18) * i / f.max;
      c.beginPath();
      c.moveTo(a, 36);
      c.lineTo(a, 47);
      c.stroke();
    }
  }
}
