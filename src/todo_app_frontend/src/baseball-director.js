/**
 * ブロック野球の 進行。計算の 結果（baseball-engine）を、時間を かけて 見せる
 */
import { t, tm } from "./i18n";
import { wordKey } from "./baseball-blocks.mjs";
import { BASES, SPOTS, ballPath, clamp, createGame, fence } from "./baseball-engine.mjs";
import { CONTACT, POSES, RELEASE, blend, bunting, pitching, running, swinging, throwing } from "./baseball-figure.js";
import { ZONE, TINT } from "./baseball-view.js";

const BATCAM = { p: [0, -9.5, 2.35], t: [0, 100, 2.35], f: 2.36, cy: 0.215 };
const lerp = (a, b, k) => a + (b - a) * k;
const at = (keys2, t) => {
  if (t <= keys2[0][0]) return keys2[0].slice(1);
  for (let i = 1; i < keys2.length; i++) if (t <= keys2[i][0]) {
    const k = (t - keys2[i - 1][0]) / (keys2[i][0] - keys2[i - 1][0] || 1);
    return keys2[i].slice(1).map((v, j) => lerp(keys2[i - 1][j + 1], v, k));
  }
  return keys2.at(-1).slice(1);
};
const along = (b) => {
  const i = clamp(Math.floor(b), 0, 3), k = b - i, a = BASES[i], c = BASES[i + 1], bow = Math.sin(k * Math.PI) * 1.1, dx = c[0] - a[0], dy = c[1] - a[1], n = Math.hypot(dx, dy);
  return [a[0] + dx * k + dy / n * bow, a[1] + dy * k - dx / n * bow, Math.atan2(dx, dy)];
};
export function createDirector({ sound: sound2 = {}, onTrace: onTrace2 = () => {}, onTurn: onTurn2 = () => {}, onOver: onOver2 = () => {}, onSay = () => {}, onAsk = () => {} }) {
  const snd = (n, ...a) => sound2[n]?.(...a);
  const S = { sky: "day", accent: "#e5342b", actors: [], cheer: 0, parts: [], teamNow: {}, flash: 0, shake: 0, speedlines: 0, dim: 0 };
  const D = { S, cam: null, speed: 1, slow: 1, paused: false, time: 0, clock: 0, game: null, live: 0, update, start, intro: intro2, stop };
  let waits = [], camTo = { ...BATCAM }, camRate = 0, mode = "idle", cur = null, tp = 0, homeTeam, awayTeam, run = 0, half = -1;
  const wait = (sec) => new Promise((ok) => waits.push([D.clock + sec, ok, run]));
  const until = (test) => new Promise((ok) => waits.push([test, ok, run]));
  const setCam = (c, rate) => {
    camTo = { ...c };
    camRate = rate;
  };
  const cut = (c) => {
    camTo = { ...c };
    if (D.cam) Object.assign(D.cam, { p: c.p.slice(), t: c.t.slice(), f: c.f, cy: c.cy });
  };
  /** まんなかに 出す 大きな 字。key は 辞書の キー（数を 入れる ときは [キー, 数]） */
  const say = (key, o = {}) => {
    const [k, ...args] = [].concat(key);
    // 1 球の 結果は、はじめに 出る ことば（あとの 点や 回の 知らせでは ない）
    if (D.note && !D.note.text && k !== "bb_slip") D.note.text = tm(k, ...args);
    S.msg = { t0: D.time, dur: 0.8, ...o, text: tm(k, ...args), sub: o.sub && tm(o.sub) };
    onSay(k, args);
  };
  const burst = (p, n, colors, v, o = {}) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, e = Math.random() * 1.9 - 0.5, s = v * (0.4 + Math.random() * 0.8);
      S.parts.push({ x: p[0], y: p[1], h: p[2], vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(a) * Math.cos(e) * s * 0.6, vh: Math.sin(e) * s + (o.up || 0), g: o.g ?? 9, life: (o.life || 0.8) * (0.6 + Math.random() * 0.6), s: o.s || 0.1, c: colors[i % colors.length], flat: o.flat });
    }
  };
  const cheerUp = (v) => {
    S.cheerTo = v;
    snd("crowd", v);
  };
  function update(real) {
    // タイムの 間は、まばたきや 文字の 消えかたも ふくめて 全部 止める
    S.paused = D.paused && mode !== "intro" && !!D.game && !D.game.over;
    const dt = S.paused ? 0 : Math.min(0.05, real);
    D.time += dt;
    const g = D.paused ? 0 : dt * D.speed * D.slow;
    D.clock += g;
    S.cheer += ((S.cheerTo || 0) - S.cheer) * Math.min(1, dt * 5);
    if (S.cheer < 0.02) S.cheer = 0;
    for (const k of ["flash", "shake", "speedlines"]) S[k] = Math.max(0, S[k] - dt * (k === "flash" ? 4.5 : k === "shake" ? 3 : 1.7));
    S.parts = S.parts.filter((p) => (p.life -= g || dt * 0.2) > 0);
    for (const p of S.parts) {
      p.x += p.vx * g;
      p.y += p.vy * g;
      if (!p.screen) {
        p.h += p.vh * g;
        p.vh -= p.g * g;
        if (p.h < 0) {
          p.h = 0;
          p.vh *= -0.3;
        }
      }
    }
    tp += g;
    build(g);
    if (D.cam) {
      const k = camRate ? 1 - Math.exp(-camRate * dt * Math.max(1, D.speed * 0.8)) : 1;
      for (let i = 0; i < 3; i++) {
        D.cam.p[i] = lerp(D.cam.p[i], camTo.p[i], k);
        D.cam.t[i] = lerp(D.cam.t[i], camTo.t[i], k);
      }
      D.cam.f = lerp(D.cam.f, camTo.f, k);
      D.cam.cy = lerp(D.cam.cy, camTo.cy, k);
    }
    const due = waits.filter((w) => w[2] !== run || (typeof w[0] === "function" ? w[0]() : D.clock >= w[0]));
    if (due.length) {
      waits = waits.filter((w) => !due.includes(w));
      for (const w of due) if (w[2] === run) w[1]();
    }
  }
  const isKid = (t) => t === awayTeam;
  function fielders(shift = "normal") {
    const g = D.game, team2 = g ? g.fielding : homeTeam;
    return Object.entries(SPOTS).map(([k, [x, y]], i) => {
      const of = k.endsWith("F"), inf = !of && k !== "P" && k !== "C", m = of ? shift === "fback" ? 1.13 : shift === "fin" ? 0.93 : 1 : inf ? shift === "fback" ? 1.05 : shift === "fin" ? 0.76 : 1 : 1;
      return { k, x: x * m, y: y * m, team: team2, player: { no: { P: 1, C: 2, B1: 3, B2: 4, B3: 5, SS: 6, LF: 7, CF: 8, RF: 9 }[k] }, glove: true };
    });
  }
  function build() {
    const g = D.game, acts = [], blink = D.time % 3.1 < 0.12;
    S.actors = acts;
    S.ball = null;
    if (mode === "intro") {
      // 始める 前は 立って 待つ。跳ねたり 振ったり すると、もう 始まって いる ように 見える（持ち主の 指摘。2026-12-27）
      acts.push({ x: 1.05, y: 2.4, face: Math.PI + 0.12, pose: POSES.stand, team: homeTeam, player: { no: 1 }, scale: 1.5 });
      acts.push({ x: -1.5, y: 1.6, face: Math.PI - 0.25, pose: { ...swinging(0.1), head: 0, twist: 0.1 }, team: awayTeam, player: awayTeam.players[3], scale: 1.32, bat: true, helmet: true, blink });
      return;
    }
    if (!g || !cur) return;
    const r = cur.res, bt = g.teams[r.half], ft = g.teams[1 - r.half], close = mode !== "play", fs = close ? 1.6 : 2;
    S.teamNow = bt;
    const p = r.batter, side = p.left ? 1 : -1;
    if (close) {
      for (const f of fielders(r.shift)) {
        if (f.k === "C") continue;
        const a = { ...f, team: ft, face: Math.atan2(-f.x, -f.y), scale: fs, pose: POSES.field, blink };
        if (f.k === "P") {
          a.pose = pitching(cur.wind);
          a.ball = cur.wind < RELEASE && cur.wind > 0.4;
          a.y = 17.4;
          a.face = Math.PI;
        }
        acts.push(a);
      }
      r.bases.forEach((q, i) => {
        if (!q) return;
        const st = r.steals.find((s) => s.from === i), k = st && cur.steal ? clamp(cur.steal / 3.2, 0, 1) : 0, b = along(i + 1 + 0.1 + k * 0.88);
        acts.push({ x: b[0], y: b[1], face: k ? b[2] : 0, pose: k > 0.93 ? POSES.slide : k ? running(cur.steal * 13) : POSES.field, team: bt, player: q, scale: 1.6, helmet: true });
      });
      const pose = cur.out === "sad" ? POSES.sad : cur.bunt ? bunting(cur.swing) : swinging(cur.swing);
      if (cur.hero) acts.push({ x: -0.2, y: 2, h: Math.abs(Math.sin(D.time * 6)) * 0.35, face: Math.PI + 0.1, pose: POSES.cheer, team: bt, player: p, scale: 1.05, helmet: true, blink });
      else acts.push({ x: side * 1.32, y: 0, face: -side * Math.PI / 2, left: p.left, pose, team: bt, player: p, scale: 1.18, bat: true, helmet: true, blink });
      if (cur.ball) S.ball = cur.ball;
      return;
    }
    const y = r.play, t = tp, bp = ballAt(y, t);
    S.ball = { p: bp, r: y.hr ? 0.75 : 0.42, min: y.hr ? 5 : 3.2, trail: cur.trail, fire: y.hr, spin: D.time * 12 };
    cur.trail.push(bp);
    if (cur.trail.length > (y.hr ? 26 : 14)) cur.trail.shift();
    for (const f of fielders(r.shift)) {
      const mv = y.moves[f.k];
      let [x, yy] = [f.x, f.y], pose = POSES.field, h = 0, face = Math.atan2(bp[0] - x, bp[1] - yy);
      if (mv) {
        [x, yy] = at(mv, t);
        const [x2, y2] = at(mv, t + 0.05), going = Math.hypot(x2 - x, y2 - yy) > 0.02;
        face = Math.atan2(bp[0] - x, bp[1] - yy);
        if (going) {
          pose = running(t * 13 + f.x);
          face = Math.atan2(x2 - x, y2 - yy);
        }
        if (f.k === y.by) {
          const th = y.throws[0];
          if (t > y.t - 0.28 && t < y.t + 0.3) {
            pose = y.air ? POSES.catchHigh : POSES.scoop;
            if (y.air && y.outfield) h = Math.max(0, 0.6 - Math.abs(t - y.t) * 2);
          }
          if (th && t >= th.t0 - 0.42 && t < th.t0 + 0.5) {
            pose = throwing(clamp((t - th.t0 + 0.42) / 0.62, 0, 1));
            face = Math.atan2(th.to[0] - x, th.to[1] - yy);
          } else if (y.air && t > y.t + 0.3) {
            pose = POSES.cheer;
          }
        } else for (const th of y.throws) {
          const e = mv.at(-1);
          if (Math.hypot(e[1] - th.to[0], e[2] - th.to[1]) > 1.6) continue;
          if (t > th.t1 - 0.45 && t < th.t1 + 0.35) {
            pose = POSES.catchHigh;
            face = Math.atan2(th.from[0] - x, th.from[1] - yy);
          }
          const nx = y.throws[y.throws.indexOf(th) + 1];
          if (nx && t >= nx.t0 - 0.4 && t < nx.t0 + 0.4) {
            pose = throwing(clamp((t - nx.t0 + 0.4) / 0.6, 0, 1));
            face = Math.atan2(nx.to[0] - x, nx.to[1] - yy);
          }
        }
      }
      if (y.hr && f.k.endsWith("F")) {
        const e = y.path.at(-1), a = Math.atan2(e[1], e[2]), R = fence(a) - 3;
        if (f.k === cur.chase) {
          const k = clamp(t / 3, 0, 1);
          x = lerp(f.x, R * Math.sin(a), k);
          yy = lerp(f.y, R * Math.cos(a), k);
          pose = k < 1 ? running(t * 13) : POSES.sad;
        }
      }
      acts.push({ ...f, team: ft, x, y: yy, h, face, pose, scale: fs, blink });
    }
    S.hud.dots = [];
    for (const q of y.runners) {
      let b = at(q.keys, t)[0];
      const next = at(q.keys, t + 0.05)[0], going = Math.abs(next - b) > 2e-3;
      if (y.hr) b = at(q.keys, t * 1.5)[0];
      if (q.out && t > q.outAt + 0.5) continue;
      if (b >= 4 && t > q.keys.at(-1)[0] + 0.25) continue;
      const [x, yy, dir] = along(Math.min(b, 4));
      const near = q.to - b, tight = q.keys.at(-1)[0] - t;
      const pose = q.out && t > q.outAt ? POSES.sad : going || y.hr ? tight < 0.28 && near < 0.16 && q.to > 1 && !y.hr ? POSES.slide : running(t * 14 + q.from) : POSES.field;
      acts.push({ x, y: yy, face: going || y.hr ? next < b ? dir + Math.PI : dir : 0, pose, team: bt, player: q.player, scale: fs, helmet: true });
      S.hud.dots.push({ at: Math.min(4, b), out: q.out && t > q.outAt });
    }
    follow(y, t, bp);
  }
  function ballAt(y, t) {
    if (y.hr || t <= y.t) {
      const p = at(y.path, t);
      if (!y.hr && t > y.t - 0.12 && y.at) return [lerp(p[0], y.at[0], 0.5), lerp(p[1], y.at[1], 0.5), p[2]];
      return p;
    }
    let hold = [y.at[0], y.at[1], 1.5];
    for (const th of y.throws) {
      if (t < th.t0) return hold;
      if (t < th.t1) {
        const k = (t - th.t0) / (th.t1 - th.t0), d = Math.hypot(th.to[0] - th.from[0], th.to[1] - th.from[1]);
        return [lerp(th.from[0], th.to[0], k), lerp(th.from[1], th.to[1], k), 2.2 + Math.sin(k * Math.PI) * d * 0.05];
      }
      hold = [th.to[0], th.to[1], 1.8];
    }
    return hold;
  }
  function follow(y, t, bp) {
    if (y.hr) {
      const e = Math.hypot(bp[0], bp[1]);
      setCam({ p: [bp[0] * 0.42, bp[1] * 0.5 - 26, 9 + e * 0.05], t: [bp[0], bp[1] + 6, Math.max(3, bp[2] * 0.8)], f: 1.5, cy: 0.52 }, 5);
      return;
    }
    let gx = bp[0], gy = bp[1], f = y.outfield ? 1.75 : 1.72;
    const th = y.throws.find((q) => t >= q.t0 - 0.25 && t < q.t1 + 1.2) || (y.throws.length && t > y.throws[0].t0 ? y.throws.at(-1) : null);
    if (th) {
      const k = clamp((t - th.t0 + 0.25) / 0.6, 0, 1);
      gx = lerp(gx, th.to[0] * 0.85, k);
      gy = lerp(gy, th.to[1] * 0.9 + 2, k);
    }
    if (!y.outfield) {
      gx *= 0.55;
      gy = lerp(gy, 21, 0.62);
      f = 1.42;
    }
    setCam({ p: [gx * 0.55, gy * 0.42 - 34, 27], t: [gx, gy, Math.min(12, bp[2] * 0.45)], f, cy: 0.54 }, 6);
  }
  function hud2() {
    const g = D.game;
    S.hud = { teams: g.teams, score: g.score.slice(), inning: g.inning, half: g.half, balls: g.balls, strikes: g.strikes, outs: g.outs, dots: g.bases.map((b, i) => b && { at: i + 1 }).filter(Boolean), batter: g.batter, flip: g.batter.left };
    const n = Math.max(3, g.inning);
    S.board = g.teams.map((q, i) => ({ name: t("bb_ts_" + q.id), color: "#fff", cells: [...Array.from({ length: n }, (_, j) => (g.line[i][j] ?? "") + ""), g.score[i] + ""] }));
  }
  const trace = (prog, d, half, o = {}) => {
    if (d && d.row >= 0) onTrace2({ prog, half, mine: half === 0, row: d.row, trace: d.trace, ...o });
  };
  const showTag = (prog, d, x, y, tall = true) => {
    const a = d.act;
    if (tall && cur.res.batter.left) x = 1 - x;
    S.tag = { tall, conds: (a.if || []).map((c) => tm(wordKey(prog, "conds", c))), acts: [tm(wordKey(prog, "acts", a.do)), ...a.to ? [tm(wordKey(prog, "places", a.to))] : []], color: TINT[prog], x, y, t0: D.time };
  };
  function intro2(team2, me) {
    run++;
    waits = [];
    D.turn = S.turn = false;
    homeTeam = team2;
    awayTeam = me;
    mode = "intro";
    D.game = null;
    cur = null;
    S.sky = team2.sky;
    S.accent = team2.color;
    S.hud = null;
    S.tag = S.msg = null;
    S.zone = null;
    S.board = null;
    S.dim = 0;
    S.cheerTo = 0;
    D.slow = 1;
    cut({ p: [0, -9.5, 2], t: [0, 100, 2], f: 2.2, cy: 0.3 });
  }
  function stop() {
    run++;
    waits = [];
  }
  async function start(team2, me, seed) {
    run++;
    waits = [];
    const my = run;
    D.turn = S.turn = false;
    homeTeam = team2;
    awayTeam = me;
    D.note = null;
    D.poor = 0;
    const g = D.game = createGame({ away: me, home: team2, seed });
    S.sky = team2.sky;
    S.accent = team2.color;
    S.marks = [];
    half = -1;
    S.cheerTo = 0.5;
    S.dim = 0;
    S.tag = null;
    cur = { res: { half: 0, batter: g.batter, bases: [null, null, null], steals: [], shift: "normal" }, wind: 0, swing: 0, trail: [] };
    mode = "bat";
    cut(BATCAM);
    hud2();
    onTurn2(0, g);
    snd("start");
    say("bb_play", { dur: 1.1, color: "#ffd84a", big: true, y: 0.52 });
    await wait(1.25);
    S.cheerTo = 0.12;
    while (my === run && !g.over) await onePitch(g);
    if (my !== run) return;
    mode = "ready";
    const win = g.winner === 0;
    S.cheerTo = win ? 1 : 0.2;
    S.zone = null;
    S.tag = null;
    onOver2(g);
  }
  async function onePitch(g) {
    hud2();
    S.zone = { marks: S.marks.slice(-4) };
    S.tag = null;
    D.slow = 1;
    mode = "ready";
    const keep = cur.res;
    cur = { res: { ...keep, half: g.half, batter: g.batter, bases: g.bases.slice(), steals: [], shift: "normal" }, wind: 0, swing: 0, trail: [] };
    setCam(BATCAM, 0);
    await until(() => !D.paused);
    // 1 球ごとに 止まって、押されるのを 待つ。勝手に 投げたり 打ったり しない（持ち主の 指摘。2026-12-28）
    D.turn = S.turn = true;
    D.fresh = half !== g.half;
    D.swap = D.fresh && half >= 0;
    half = g.half;
    onAsk(g.half);
    await until(() => !D.turn && !D.paused);
    S.turn = false;
    // さっきの 球の 丸を 残すと、つぎに 来る 所に 見える
    S.zone.marks = [];
    await wait(0.28);
    if (D.paused) await until(() => !D.paused);
    const r = g.pitch();
    cur.res = r;
    // 「ちがうなら」で うまく いかない 球が 2 回 続いたら、案内が 1 つ すすめる（D.poor）
    if (r.half === 0) D.poor = r.bat.decision.act.if || (r.kind === "play" ? !r.outs : r.kind === "take") ? 0 : (D.poor || 0) + 1;
    D.note = r.half === 0 ? { prog: "bat", act: r.bat.decision.act, came: [r.pitch.region, r.pitch.type] } : { prog: "pitch", act: r.pitch.decision.act };
    D.fresh = false;
    mode = "bat";
    D.live++;
    S.hud.pitch = null;
    hud0(r);
    const type = r.pitch.type, me = r.half === 0;
    if (r.shift !== "normal") trace("field", r.shiftDecision, 1 - r.half, { who: r.half });
    traceP(r);
    if (!me) showTag("pitch", r.pitch.decision, 0.84, 0.5);
    for (const s of r.steals) {
      traceR(r, s.decision);
    }
    const windT = 0.85;
    await tween(windT * RELEASE, (k) => {
      cur.wind = k * RELEASE;
    });
    snd("throw");
    if (r.steals.length) {
      cur.steal = 0.01;
      if (me) showTag("run", r.steals[0].decision, 0.84, 0.5);
      snd("dash");
    }
    const T = type === "straight" ? 0.98 - 0.22 * ((r.pitch.kmh - 112) / 42) : type === "curve" ? 1.3 : 1.02, A = r.bat.act, swings = A !== "take";
    const from = [-0.45, 16.2, 2.55], to = [r.pitch.nx * ZONE.w, 0, ZONE.c + r.pitch.nh * ZONE.h], side = r.batter.left ? 1 : -1;
    const pos = (u) => {
      let x = lerp(from[0], to[0], u), h = lerp(from[2], to[2], u) + 0.5 * u * (1 - u);
      if (type === "curve") {
        x -= 1.5 * u * (1 - u);
        h += 1.9 * u * (1 - u);
      }
      if (type === "fork") h += 0.75 * u * (1 - u ** 6);
      return [x, lerp(from[1], to[1], u), h];
    };
    const swingT = 0.4, stop2 = 0.4;
    let decided = false, tag0 = false;
    cur.ball = { p: from, r: 0.095, min: 3, trail: [], pitch: true };
    await tween(T, (u) => {
      cur.wind = Math.min(1, RELEASE + u * 0.6);
      if (cur.steal) cur.steal += 0;
      cur.ball.p = pos(u);
      cur.ball.spin = u * 25;
      cur.ball.trail.push(cur.ball.p);
      if (cur.ball.trail.length > 9) cur.ball.trail.shift();
      if (u >= stop2 && !decided) {
        decided = true;
        D.slow = 0.16;
        snd("think");
        traceB(r);
        if (me) showTag("bat", r.bat.decision, 0.84, 0.5);
        if (r.bat.slip) say("bb_slip", { color: "#ffd84a", dur: 0.7, y: 0.62 });
        S.zone.lock = { nx: r.pitch.nx, nh: r.pitch.nh, k: 0 };
        const run0 = run;
        let left = 0.42 / Math.max(1, D.speed * 0.7);
        const tick = D.time;
        waits.push([() => D.time - tick > left, () => {
          if (run0 === run) {
            D.slow = 1;
            if (!me) S.tag = null;
          }
        }, run]);
      }
      if (S.zone?.lock) S.zone.lock.k = Math.min(1, S.zone.lock.k + 0.06);
      if (swings && A !== "bunt") cur.swing = Math.max(0, (u - 1) * T / swingT * CONTACT + CONTACT);
      if (A === "bunt") {
        cur.bunt = true;
        cur.swing = clamp((u - 0.35) * 2, 0, 1);
      }
    }, true);
    D.slow = 1;
    if (S.zone) S.zone.lock = null;
    S.marks.push({ nx: r.pitch.nx, nh: r.pitch.nh, type });
    if (S.zone) S.zone.marks = S.marks.slice(-5);
    S.hud.pitch = { name: t(wordKey("pitch", "acts", type)), kmh: r.pitch.kmh };
    if (r.kind === "play") await play2(g, r);
    else {
      if (r.kind === "foul") {
        snd("tip");
        burst(cur.ball.p, 8, ["#fff", "#ffe08a"], 3, { life: 0.3, s: 0.05 });
        const fp = ballPath(r.hit.ev, r.hit.la, r.hit.angle).path;
        tail();
        cur.ball = { p: fp[0].slice(1), r: 0.11, min: 3, trail: [] };
        say(r.end === "K" ? "bb_buntOut" : "bb_foul", { color: "#ffd84a", dur: 0.75, y: 0.62 });
        await tween(0.75, (k) => {
          const p = at(fp, k * 1.3);
          cur.ball.p = [p[0], p[1], p[2] + 0.3];
          cur.ball.trail.push(cur.ball.p);
          if (cur.ball.trail.length > 8) cur.ball.trail.shift();
        }, true);
        cur.ball = null;
      } else {
        const c = cur.ball.p.slice();
        cur.ball = null;
        burst([c[0], -0.6, c[2]], 6, ["#fff"], 1.6, { life: 0.25, s: 0.05 });
        snd("mitt");
        if (r.kind === "miss") {
          snd("whiff");
          tail();
        }
        const three = r.end === "K";
        if (three) {
          cheerUp(me ? 0.25 : 0.8);
          snd(me ? "sad" : "good");
        }
        if (r.call === "strike") {
          S.shake = 0.35;
          snd("strike");
          say(three ? "bb_so" : r.kind === "miss" ? "bb_miss" : "bb_strike", { color: three ? "#e5342b" : "#ffd84a", dur: three ? 1.1 : 0.72, big: three, y: 0.62 });
        } else say(r.end === "BB" ? "bb_walk" : "bb_ball", { color: "#55d66b", dur: r.end ? 1 : 0.62, y: 0.62 });
        if (r.stealDone || r.end === "BB" && r.steals.length) await stealShow(r);
        else await wait(three ? 1.05 : 0.68);
      }
    }
    S.tag = null;
    hud2();
    if (S.zone) S.zone.lock = null;
    cur.steal = 0;
    cur.bunt = false;
    if (r.outs && r.kind !== "play" && !r.stealOut && r.end === "K") cheerUp(0.1);
    if (r.kind !== "play" && r.end) S.marks = [];
    if (r.kind === "play") S.marks = [];
    if (r.runs && r.end === "BB") {
      say(["bb_runs", 1], { color: "#ffd84a", big: true, dur: 0.9 });
      await wait(0.9);
    }
    if (r.change && !g.over) {
      S.marks = [];
      S.zone = null;
      cur.res = { ...cur.res, bases: [null, null, null], steals: [] };
      onTurn2(g.half, g);
      snd("change");
      say([g.half ? "bb_innBottom" : "bb_innTop", g.inning], { big: true, dur: 1.25, color: "#ffd84a", y: 0.5, sub: g.half ? "bb_def" : g.inning === 4 ? "bb_extra" : "bb_atk" });
      S.dim = 0.35;
      await wait(1.3);
      S.dim = 0;
    }
  }
  const tail = () => {
    const s0 = cur.swing, t0 = D.clock, c = cur, bunt = cur.bunt;
    if (bunt) return;
    const step = () => {
      if (cur !== c) return true;
      c.swing = Math.min(1, s0 + (D.clock - t0) / 0.5);
      return c.swing >= 1;
    };
    waits.push([step, () => {}, run]);
  };
  const hud0 = (r) => {
    S.hud.batter = r.batter;
    S.hud.flip = r.batter.left;
  };
  const traceP = (r) => trace("pitch", r.pitch.decision, 1 - r.half, { who: r.half });
  const traceB = (r) => trace("bat", r.bat.decision, r.half, { who: r.half });
  const traceR = (r, d) => trace("run", d, r.half, { who: r.half });
  function tween(sec, f, slowed) {
    const t0 = D.clock;
    return until(() => {
      const k = Math.min(1, (D.clock - t0) / sec);
      f(k);
      return k >= 1;
    });
  }
  async function stealShow(r) {
    const s = r.stealShown ?? r.steals[0], b = BASES[s.from + 2] ?? BASES[3];
    mode = "bat";
    setCam({ p: [b[0] * 0.5, -22, 17], t: [b[0], b[1] - 4, 0.5], f: 1.9, cy: 0.5 }, 7);
    const c = cur, t0 = 0.6;
    const from = [0, -1, 1.6], arr = s.safe ? 1.02 : 0.86;
    S.zone = null;
    await tween(1.35, (k) => {
      c.steal = 0.9 + k * 2.6;
      const u = clamp((k * 1.35 - 0.1) / (1.1 * arr), 0, 1);
      c.ball = { p: [lerp(from[0], b[0], u), lerp(from[1], b[1], u), 1.6 + Math.sin(u * 3.14) * 1.6], r: 0.3, min: 3, trail: [] };
    });
    snd("mitt");
    burst([b[0], b[1], 0.3], 14, ["#d9b07c", "#e9cfa6"], 3, { life: 0.5, s: 0.35 });
    snd("slide");
    if (r.end !== "BB" || r.stealDone) {
      say(s.safe ? "bb_stole" : "bb_out", { color: s.safe ? "#55d66b" : "#e5342b", dur: 0.9, big: !s.safe });
      snd(s.safe === (r.half === 0) ? "good" : "sad");
    }
    await wait(0.95);
    c.ball = null;
    setCam(BATCAM, 0);
  }
  async function play2(g, r) {
    const y = r.play, me = r.half === 0, big = y.hr || y.label !== "FO" && r.hit.ev > 38, sweet = r.hit.ev > 35;
    snd("crack", sweet ? 1 : 0.55, r.hit.bunt);
    burst(cur.ball.p, sweet ? 26 : 10, ["#fff", "#ffe08a", "#ffb21a"], sweet ? 7 : 3.5, { life: 0.4, s: 0.06, g: 3 });
    S.flash = sweet ? 0.6 : 0.2;
    S.shake = big ? 1 : sweet ? 0.6 : 0.2;
    if (big) S.speedlines = 1;
    if (!r.hit.bunt) {
      const s0 = cur.swing;
      D.slow = 1;
      await tween(sweet ? 0.14 : 0.07, () => {});
      await tween(0.1, (k) => {
        cur.swing = s0 + k * 0.2;
        const p = cur.ball.p;
        cur.ball.p = [p[0] + Math.sin(r.hit.angle) * 0.7, p[1] + 1.6, p[2] + Math.sin(r.hit.la) * 1.2];
      });
    }
    S.zone = null;
    S.tag = null;
    S.hud.batter = S.hud.pitch = null;
    cur.trail = [];
    tp = 0;
    mode = "play";
    cur.chase = y.hr ? y.path.at(-1)[1] < -18 ? "LF" : y.path.at(-1)[1] > 18 ? "RF" : "CF" : null;
    cheerUp(sweet ? 0.7 : 0.3);
    if (me && y.runDecision) traceR(r, y.runDecision);
    else if (!me && y.runDecision) traceR(r, y.runDecision);
    const jobs = [], cue = (t, f) => jobs.push([t, f]);
    if (y.hr) {
      const over = y.path.find((p) => Math.hypot(p[1], p[2]) > fence(Math.atan2(p[1], p[2])) - 14)?.[0] ?? 2.5, end2 = y.path.at(-1)[0];
      cue(over, () => {
        D.slow = 0.35;
        cheerUp(1);
      });
      cue(over + 0.35, () => {
        D.slow = 1;
        say("bb_homer", { big: true, dur: 2.2, color: "#ffd84a", tilt: true, y: 0.44 });
        snd("homer", me);
      });
      cue(end2, () => {
        const p = y.path.at(-1);
        for (let i = 0; i < 5; i++) burst([p[1] + (i - 2) * 12, p[2] - 8, 20 + i % 2 * 7], 26, [["#ff5a4a", "#ffd84a"], ["#4ab8ff", "#fff"], ["#55d66b", "#ffd84a"]][i % 3], 13, { life: 1.2, s: 0.5, g: 5 });
        snd("boom");
      });
      y.tEnd = end2 + 0.8;
    } else {
      if (!me && y.fieldDecision) cue(Math.max(0.1, y.t - 0.5), () => {
        trace("field", y.fieldDecision, 1 - r.half, { who: r.half });
        showTag("field", y.fieldDecision, 0.5, 0.86, false);
      });
      if (me && y.runDecision && y.outfield && !y.air) cue(Math.max(0.2, y.t - 0.3), () => showTag("run", y.runDecision, 0.5, 0.86, false));
      cue(y.t, () => {
        snd(y.air ? "catch" : "mitt");
        if (y.error) say("bb_error", { color: "#ffd84a", dur: 0.7, y: 0.3 });
      });
      for (const th of y.throws) {
        cue(th.t0, () => snd("throw"));
        cue(th.t1, () => snd("mitt"));
      }
      const outs = y.outsAt.slice().sort((a, b) => a[0] - b[0]);
      let n = 0;
      outs.forEach(([t], i) => cue(t + 0.04, () => {
        n++;
        const dp = outs.length > 1 && i === outs.length - 1;
        S.shake = 0.35;
        say(dp ? "bb_dp" : "bb_out", { color: "#e5342b", big: dp || y.throws.length > 0 && y.outfield, dur: dp ? 1.3 : 0.75, y: 0.3 });
        snd(me ? "sad" : "good");
        S.hud.outs = Math.min(3, r.outsBefore + n);
        cheerUp(me ? 0.2 : 0.8);
      }));
      if (!outs.length) {
        const name = { "1B": "bb_hit", "2B": "bb_hit2", "3B": "bb_hit3", E: "", SH: "" }[y.label];
        if (name) cue(Math.max(0.5, y.outfield ? y.t - 0.2 : (y.throws[0]?.t1 ?? 1) + 0.05), () => {
          say(y.outfield ? name : "bb_safe", { color: "#55d66b", dur: 1, big: y.label !== "1B", y: 0.3 });
          snd(me ? "good" : "sad");
          cheerUp(me ? 0.8 : 0.4);
        });
      }
      for (const q of y.runners) if (q.to === 4 && !q.out && r.runs) cue(q.keys.at(-1)[0], () => {
        snd("run");
        burst([0, 0.5, 1], 16, ["#ffd84a", "#fff"], 5, { life: 0.6, s: 0.16 });
      });
      for (const q of y.runners) {
        const e = q.keys.at(-1)[0];
        if (q.to > 1 && !y.hr && e < y.tEnd + 0.2) cue(e, () => {
          snd("slide");
          const b = BASES[q.to];
          burst([b[0], b[1], 0.2], 10, ["#d9b07c", "#e9cfa6"], 3, { life: 0.5, s: 0.35 });
        });
      }
    }
    jobs.sort((a, b) => a[0] - b[0]);
    const end = y.tEnd + 0.55;
    await until(() => {
      while (jobs.length && jobs[0][0] <= tp) jobs.shift()[1]();
      return tp >= end;
    });
    D.slow = 1;
    S.tag = null;
    hud2();
    if (y.hr) {
      mode = "bat";
      cur.hero = true;
      cur.ball = null;
      cur.res = { ...r, bases: [null, null, null], steals: [] };
      cut({ p: [0, -7.5, 1.9], t: [0, 100, 1.9], f: 2, cy: 0.42 });
      for (let i = 0; i < 46; i++) S.parts.push({ x: (Math.random() - 0.5) * 6, y: Math.random() * 4, h: 3 + Math.random() * 3, vx: Math.random() - 0.5, vy: 0, vh: -0.6, g: 0.6, life: 1.6 + Math.random(), s: 0.07, c: ["#ff5a4a", "#ffd84a", "#4ab8ff", "#55d66b"][i % 4], flat: true });
      say(["bb_runs", r.runs], { big: true, color: me ? "#ffd84a" : "#8fd0fb", dur: 1.4, y: 0.82 });
      await wait(1.5);
      cur.hero = false;
    } else if (r.runs) {
      say(["bb_runs", r.runs], { big: true, color: me ? "#ffd84a" : "#8fd0fb", dur: 0.95, y: 0.4 });
      snd("score", me);
      cheerUp(me ? 1 : 0.4);
      await wait(0.95);
    }
    mode = "bat";
    cur.res = { ...r, bases: g.bases.slice(), steals: [], batter: g.batter, half: g.half };
    cur.swing = 0;
    cur.wind = 0;
    cur.ball = null;
    cur.trail = [];
    cut(BATCAM);
    cheerUp(0.12);
  }
  return D;
}
