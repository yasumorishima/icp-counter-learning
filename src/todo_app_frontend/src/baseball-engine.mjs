/**
 * ブロック野球の 試合の 計算（画面なしで 動く）。ブロックが 決めるのは「何を ねらうか」まで。
 * うまく いくかは 力と 運で 決まり、**どの 作戦も 必ず 成功は しない**（持ち主の 方針。2026-12-27。`tests/baseball.test.mjs` が 数えて 確かめる）。
 * 
 * 長さは m、時間は 秒。同じ seed なら 同じ 試合に なる
 */
import { decide } from "./baseball-blocks.mjs";

const BASE = 27.4;
const D = BASE * Math.SQRT1_2;
export const BASES = [[0, 0], [D, D], [0, 2 * D], [-D, D], [0, 0]];
export const FENCE_H = 3.4;
export const fence = (angle) => 86 + 16 * Math.max(0, Math.cos(2 * angle));
export const SPOTS = {
  P: [0, 17],
  C: [0, -1.6],
  B1: [18, 27],
  B2: [10, 38.5],
  SS: [-10, 38.5],
  B3: [-18, 27],
  LF: [-35, 63],
  CF: [0, 75],
  RF: [35, 63]
};
export function makeRng(seed) {
  let a = seed >>> 0;
  const rnd2 = () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd2())) * Math.cos(2 * Math.PI * rnd2());
  return { rnd: rnd2, gauss };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const FIT = {
  power: { mid: 1.08, high: 0.58, low: 0.42, in: 0.5, out: 0.36, ball: 0.12 },
  meet: { mid: 0.86, high: 0.7, low: 0.68, in: 0.68, out: 0.66, ball: 0.36 },
  pull: { mid: 0.76, high: 0.6, low: 0.5, in: 1.12, out: 0.2, ball: 0.12 },
  push: { mid: 0.66, high: 0.4, low: 0.58, in: 0.2, out: 1.12, ball: 0.22 },
  wait: { mid: 1, high: 0.8, low: 0.76, in: 0.8, out: 0.82, ball: 0.2 }
};
const KIND = {
  power: { straight: 1, curve: 0.5, fork: 0.42 },
  meet: { straight: 1, curve: 0.8, fork: 0.7 },
  pull: { straight: 1, curve: 0.68, fork: 0.5 },
  push: { straight: 1, curve: 0.78, fork: 0.6 },
  wait: { straight: 0.34, curve: 1.08, fork: 0.92 }
};
const HIT = {
  power: { ev: 23, la: 17, sd: 13, dir: 10, dsd: 18 },
  meet: { ev: 19, la: 8.5, sd: 10, dir: 0, dsd: 23 },
  pull: { ev: 22.5, la: 12, sd: 11, dir: 25, dsd: 12 },
  push: { ev: 22, la: 12, sd: 11, dir: -24, dsd: 12 },
  wait: { ev: 21.5, la: 12, sd: 11, dir: 5, dsd: 19 }
};
const runSpeed = (p) => 6.2 + 2.4 * p.spd;
const legTime = (p) => BASE / runSpeed(p);
export function ballPath(ev, la, angle, bunt) {
  const dt = 0.02, out = [];
  let x = 0, y = 0.4, h = 0.9, t = 0, hr = false, land = null, wall = false;
  let vx = ev * Math.cos(la) * Math.sin(angle), vy = ev * Math.cos(la) * Math.cos(angle), vh = ev * Math.sin(la);
  for (let i = 0; t < 9; i++, t = i * dt) {
    if (i % 3 === 0) out.push([t, x, y, h]);
    const v = Math.hypot(vx, vy, vh), k = 52e-4 * v;
    if (h > 0.05 || vh > 0) {
      vx -= k * vx * dt;
      vy -= k * vy * dt;
      vh -= (9.8 + k * vh) * dt;
    } else {
      const g = Math.hypot(vx, vy), slow = Math.max(0, g - (bunt ? 3.2 : 3.6) * dt) / (g || 1);
      vx *= slow;
      vy *= slow;
    }
    x += vx * dt;
    y += vy * dt;
    h += vh * dt;
    if (h <= 0) {
      h = 0;
      if (land === null) land = t;
      if (vh < -1.2) {
        vh = -vh * 0.42;
        vx *= 0.78;
        vy *= 0.78;
      } else vh = 0;
    }
    const r = Math.sqrt(x * x + y * y);
    if (r > 85 && !hr && !wall && Math.abs(x) < y * 1.03 && r >= fence(Math.atan2(x, y))) {
      if (h > FENCE_H) hr = land === null;
      if (!hr) {
        wall = true;
        vx *= -0.28;
        vy *= -0.28;
        x *= 0.995;
        y *= 0.995;
      }
    }
    if (hr && h <= 0) {
      out.push([t, x, y, 0]);
      break;
    }
    if (land !== null && Math.hypot(vx, vy) < 0.25 && vh === 0) {
      out.push([t, x, y, h]);
      break;
    }
  }
  return { path: out, hr, land: land ?? t };
}
export function createGame({ away, home, seed = 1, innings = 3, last: last2 = 5 }) {
  const { rnd: rnd2, gauss } = makeRng(seed);
  const teams = [away, home];
  const g = {
    teams,
    inning: 1,
    half: 0,
    outs: 0,
    balls: 0,
    strikes: 0,
    bases: [null, null, null],
    score: [0, 0],
    line: [[], []],
    order: [0, 0],
    over: false,
    winner: null,
    before: null,
    hits: [0, 0],
    log: [[], []],
    get batting() {
      return teams[g.half];
    },
    get fielding() {
      return teams[1 - g.half];
    },
    get batter() {
      return teams[g.half].players[g.order[g.half] % 9];
    },
    pitch
  };
  g.line[0][0] = 0;
  const slug = (p) => p.no >= 3 && p.no <= 5;
  function baseFacts(set, p) {
    if (g.bases.some(Boolean)) set.add("runner");
    if (g.bases[0]) set.add("on1");
    if (g.bases[1]) set.add("on2");
    if (g.bases[2]) set.add("on3");
    if (g.outs === 2) set.add("out2");
    if (g.strikes === 2) set.add("s2");
    if (g.balls === 3) set.add("b3");
    if (g.balls + g.strikes === 0 && !g.fouls) set.add("first");
    if (slug(p)) set.add("slug");
    if (p.spd >= 0.6) set.add("fastb");
    return set;
  }
  function pitch() {
    const bt = g.batting, ft = g.fielding, p = g.batter;
    const res = { half: g.half, inning: g.inning, batter: p, bases: g.bases.slice(), outsBefore: g.outs, count: [g.balls, g.strikes], runs: 0, outs: 0 };
    const facts = baseFacts(new Set(), p);
    const shift = decide(ft.field, facts, (r) => r.do === "fin" || r.do === "fback");
    res.shift = shift.act?.do ?? "normal";
    res.shiftDecision = shift;
    const pf = new Set(facts);
    if (g.before && g.before.half === g.half) pf.add(g.before.type === "straight" ? "aS" : g.before.type === "curve" ? "aC" : "aF");
    const pd = decide(ft.pitch, pf);
    const { do: type, to } = pd.act;
    const sd = 0.1 + 0.5 * (1 - ft.control);
    const aim = { mid: [0, 0], out: [-0.64, (rnd2() - 0.5) * 0.6], in: [0.64, (rnd2() - 0.5) * 0.6], low: [(rnd2() - 0.5) * 0.6, -0.64], high: [(rnd2() - 0.5) * 0.6, 0.64], ball: [-1.3, -0.5 - rnd2() * 0.8] }[to];
    let ix = aim[0] + gauss() * sd, nh = aim[1] + gauss() * sd;
    if (type === "fork") nh -= 0.24;
    ix = clamp(ix, -1.9, 1.75);
    nh = clamp(nh, -1.9, 1.8);
    const inside = Math.abs(ix) <= 1.06 && Math.abs(nh) <= 1.06;
    const region = !inside ? "ball" : Math.max(Math.abs(ix), Math.abs(nh)) < 0.46 ? "mid" : Math.abs(ix) >= Math.abs(nh) ? ix > 0 ? "in" : "out" : nh > 0 ? "high" : "low";
    const same = !!(g.before && g.before.half === g.half && g.before.type === type && g.before.to === to);
    const again = !!(g.before && g.before.half === g.half && g.before.type === type);
    const kmh = Math.round((type === "straight" ? 112 + 42 * ft.speed : type === "curve" ? 88 + 20 * ft.speed : 104 + 34 * ft.speed) + gauss() * 1.6);
    res.pitch = { type, to, nx: p.left ? ix : -ix, nh, region, same, kmh, decision: pd };
    g.before = { half: g.half, type, to };
    const steals = [];
    for (let b = 1; b >= 0; b--) {
      const r = g.bases[b];
      if (!r) continue;
      const rf = new Set(facts);
      rf.delete("on1");
      rf.delete("on2");
      rf.add(b ? "on2" : "on1");
      if (r.spd >= 0.6) rf.add("fast");
      const d = decide(bt.run, rf, (row) => row.do === "steal");
      const free = !g.bases[b + 1] || steals.some((s) => s.from === b + 1);
      if (d.act && free) steals.push({ from: b, player: r, decision: d });
    }
    res.steals = steals;
    const bf = new Set(facts);
    bf.add(region);
    bf.add(type);
    const bd = decide(bt.bat, bf);
    // 見送る つもりでも、つい 手が 出る ことが ある
    const slip = bd.act.do === "take" && rnd2() < 0.03 + 0.08 * (1 - p.con);
    const act = slip ? "meet" : bd.act.do;
    res.bat = { act, slip, decision: bd };
    let kind, hit = null;
    if (act === "take") kind = "take";
    else if (act === "bunt") {
      const u = rnd2() + (region === "ball" ? -0.25 : 0);
      kind = u < 0.1 ? "miss" : u < 0.24 ? "foul" : "play";
      hit = { ev: 9.6 + gauss() * 1.4, la: -0.35, angle: gauss() * 0.42, bunt: true };
      if (Math.abs(hit.angle) > 0.76) hit.angle = Math.sign(hit.angle) * 0.7;
      res.bat.q = 0.7;
    } else {
      const fast = type === "straight" ? 1.05 - 0.34 * (ft.speed - 0.1) : type === "fork" ? 1.02 - 0.2 * ft.speed : 1;
      const read = 1 + (bt.reads ?? 0.12) * (same ? 1 : again ? 0.45 : 0);
      const kindOf = KIND[act][type], hang = type === "straight" || act === "wait" ? 1 : region === "high" ? type === "fork" ? 2.1 : 1.5 : region === "mid" ? type === "fork" ? 1.7 : 1.15 : 1;
      const q = FIT[act][region] * Math.min(1, kindOf * hang) * (act === "wait" && type !== "straight" ? kindOf : 1) * fast * read * (0.74 + 0.52 * p.con) + gauss() * 0.09;
      res.bat.q = q;
      const swing = HIT[act];
      const missP = clamp((act === "meet" ? 0.9 : 1.04) - 1.12 * q, 0.02, 0.96);
      if (rnd2() < missP) kind = "miss";
      else {
        const qq = clamp(q, 0.15, 1.25);
        const ev = 19.5 + swing.ev * qq * (0.76 + 0.48 * p.pow) + gauss() * 1.8;
        const la = (swing.la + gauss() * swing.sd * (1.65 - 0.65 * qq)) * Math.PI / 180;
        const pullSide = p.left ? 1 : -1;
        const deg = swing.dir * pullSide + gauss() * swing.dsd * (1.35 - 0.35 * qq);
        const foulP = clamp(0.46 - 0.4 * q, 0.05, 0.42);
        kind = Math.abs(deg) > 44 || la > 1.25 || rnd2() < foulP ? "foul" : "play";
        const angle = (kind === "foul" ? Math.sign(deg || 1) * (50 + rnd2() * 30) : deg) * Math.PI / 180;
        hit = { ev, la: clamp(la, -0.5, 1.2), angle };
      }
    }
    res.kind = kind;
    res.hit = hit;
    if (kind === "play") {
      playBall(res, hit);
      nextBatter();
    } else {
      if (kind === "foul") {
        res.fouled = true;
        g.fouls = true;
      }
      const strike = kind === "miss" || kind === "foul" || kind === "take" && region !== "ball";
      if (strike) {
        if (kind !== "foul" || g.strikes < 2 || act === "bunt") g.strikes++;
      } else g.balls++;
      res.call = kind === "foul" ? "foul" : strike ? "strike" : "ball";
      if (g.strikes >= 3) {
        res.end = "K";
        addOut(res);
      } else if (g.balls >= 4) res.end = "BB";
      if (steals.length && kind !== "foul" && res.end !== "BB" && g.outs < 3) resolveSteals(res, steals, ft, type);
      if (res.end === "BB") walk(res);
      if (res.end) nextBatter();
    }
    tally(res);
    if (g.outs >= 3) {
      res.change = true;
      changeSides();
    } else if (g.half === 1 && g.inning >= innings && g.score[1] > g.score[0]) finish(res);
    if (g.over) res.over = true;
    return res;
  }
  function tally(res) {
    const hit = res.play && ["1B", "2B", "3B", "HR"].includes(res.play.label);
    if (hit) g.hits[res.half]++;
    g.log[res.half].push({ region: res.pitch.region, type: res.pitch.type, to: res.pitch.to, act: res.bat.decision.act.do, kind: res.kind, hit, label: res.play?.label ?? res.end ?? null, steals: res.steals.length, caught: res.stealOut ? 1 : 0, same: res.pitch.same });
  }
  function addOut(res) {
    g.outs++;
    res.outs++;
  }
  function addRun(res) {
    g.score[res.half]++;
    g.line[res.half][res.inning - 1] = (g.line[res.half][res.inning - 1] || 0) + 1;
    res.runs++;
  }
  function nextBatter() {
    g.order[g.half]++;
    g.balls = g.strikes = 0;
    g.fouls = false;
  }
  function finish(res) {
    g.over = true;
    g.winner = g.score[0] === g.score[1] ? -1 : g.score[0] > g.score[1] ? 0 : 1;
    res.over = true;
  }
  function changeSides() {
    var _a, _b;
    g.outs = g.balls = g.strikes = 0;
    g.fouls = false;
    g.bases = [null, null, null];
    g.before = null;
    if (g.half === 0) {
      if (g.inning >= innings && g.score[1] > g.score[0]) return finish({});
      g.half = 1;
    } else {
      if (g.inning >= innings && g.score[0] !== g.score[1] || g.inning >= last2) return finish({});
      if (g.inning >= 2 && Math.abs(g.score[0] - g.score[1]) >= 10) {
        g.called = true;
        return finish({});
      }
      g.half = 0;
      g.inning++;
    }
    (_a = g.line[g.half])[_b = g.inning - 1] ?? (_a[_b] = 0);
  }
  function walk(res) {
    const p = res.batter, moves = [{ player: p, from: 0, to: 1 }];
    let carry = p;
    for (let b = 0; b < 3 && carry; b++) {
      const next = g.bases[b];
      g.bases[b] = carry;
      carry = next;
      if (next) moves.push({ player: next, from: b + 1, to: b + 2 });
    }
    if (carry) addRun(res);
    res.walk = moves;
  }
  function resolveSteals(res, steals, ft, type) {
    // 2 人 同時の ときは、たまに 後ろの 走者の ほうへ 投げる
    const target = steals.length > 1 && rnd2() < 0.15 ? steals[1] : steals[0];
    res.stealShown = target;
    for (const s of steals) {
      const z = (0.8 * (s.player.spd - 0.5) + 1.15 * (0.44 - ft.arm) + (type === "curve" ? 0.12 : 0) - (s.from ? 0.16 : 0) - 0.03) / 0.17;
      s.safe = s !== target || rnd2() < 1 / (1 + Math.exp(-z));
      g.bases[s.from] = null;
      if (s.safe) g.bases[s.from + 1] = s.player;
      else {
        addOut(res);
        res.stealOut = true;
      }
    }
    res.stealDone = true;
  }
  function playBall(res, hit) {
    const bt = g.batting, ft = g.fielding, p = res.batter;
    const flight = ballPath(hit.ev, hit.la, hit.angle, hit.bunt);
    const play2 = res.play = { ...flight, runners: [], throws: [], moves: {}, label: "", outsAt: [] };
    const runners = [{ player: p, from: 0 }];
    g.bases.forEach((r, i) => {
      if (r) runners.push({ player: r, from: i + 1, early: res.steals.some((s) => s.from === i) });
    });
    runners.sort((a, b) => b.from - a.from);
    const started = runners.map((r) => r.from);
    g.bases = [null, null, null];
    const legT = (r) => legTime(r.player);
    const leave = (r) => hit.bunt && !r.from ? 0.12 : r.from ? r.early ? -0.9 : -0.35 : p.left ? 0.35 : 0.5;
    const arrive = (r, base) => leave(r) + (base - r.from) * legT(r) + 0.12;
    const keysTo = (r, base, t0 = leave(r)) => {
      const keys2 = [[Math.max(0, t0), r.from]];
      for (let b = r.from + 1; b <= base; b++) keys2.push([t0 + (b - r.from) * legT(r) + 0.12, b]);
      return keys2;
    };
    const settle = (r, base, extra = {}) => {
      play2.runners.push({ player: r.player, from: r.from, to: base, keys: extra.keys ?? keysTo(r, base), out: !!extra.out, outAt: extra.outAt });
      if (extra.out) {
        addOut(res);
        play2.outsAt.push([extra.outAt, base]);
      } else if (base === 4) {
        if (!extra.noRun) addRun(res);
      } else g.bases[base - 1] = r.player;
    };
    if (flight.hr) {
      play2.label = "HR";
      play2.tEnd = flight.path.at(-1)[0];
      for (const r of runners) settle(r, 4, { keys: keysTo(r, 4) });
      return;
    }
    const deep = res.shift === "fback", near = res.shift === "fin";
    const spots = {};
    for (const [k, [x, y]] of Object.entries(SPOTS)) {
      const of = k.endsWith("F"), inf = !of && k !== "P" && k !== "C";
      const m = of ? deep ? 1.13 : near ? 0.93 : 1 : inf ? deep ? 1.05 : near ? 0.76 : 1 : 1;
      const rush = near && hit.bunt && (k === "B1" || k === "B3") ? 0.72 : 1;
      spots[k] = [x * m * rush, y * m * rush];
    }
    play2.spots = spots;
    let best = null;
    const sp = 4.4 + 2.4 * ft.range;
    for (const [k, s] of Object.entries(spots)) {
      const react = k === "P" ? 0.55 : k === "C" ? 0.75 : k.endsWith("F") ? 0.5 : 0.4, reach = k === "P" ? 0.7 : k.endsWith("F") ? 1.2 : 1;
      for (const [t, x, y, h] of flight.path) {
        if (best && t > best.score) break;
        if (t < 0.25 || h > (t < flight.land ? 2.5 : 1.5)) continue;
        const d = Math.hypot(x - s[0], y - s[1]);
        if (d <= reach + Math.max(0, t - react) * sp) {
          const score = t + (k === "P" || k === "C" ? 0.12 : 0);
          if (!best || score < best.score) best = { k, t, at: [x, y], h, score, air: t < flight.land };
          break;
        }
      }
    }
    if (!best) {
      const e = flight.path.at(-1);
      best = { k: "CF", t: e[0] + 0.6, at: [e[1], e[2]], h: 0, air: false };
    }
    const outfield = Math.hypot(...best.at) > 47;
    if (rnd2() > ft.glove) {
      play2.error = true;
      if (best.air) best.air = false;
      best.t += best.t < flight.land ? 0.9 : 1.1;
    }
    play2.by = best.k;
    play2.t = best.t;
    play2.at = best.at;
    play2.air = best.air;
    play2.outfield = outfield;
    play2.moves[best.k] = [[0.2, ...spots[best.k]], [Math.max(0.3, best.t - (play2.error ? 1 : 0)), ...best.at]];
    const cover = { B1: 1, SS: 2, B3: 3, C: 4 };
    if (best.k === "B1") {
      delete cover.B1;
      cover.P = 1;
    }
    if (best.k === "SS" || best.at[0] < 0) {
      delete cover.SS;
      cover.B2 = 2;
    }
    if (best.k === "B3") {
      delete cover.B3;
      cover.SS === void 0 ? cover.SS = 3 : 0;
    }
    if (best.k === "C") {
      delete cover.C;
      cover.P = cover.P ?? 4;
    }
    for (const [k, b] of Object.entries(cover)) if (k !== best.k) {
      const to = b === 4 ? [0.6, 0.4] : BASES[b];
      play2.moves[k] = [[0.3, ...spots[k]], [0.3 + dist(spots[k], to) / 6.5, ...to]];
    }
    const facts = baseFacts(new Set(), p);
    facts.delete("on1");
    facts.delete("on2");
    facts.delete("on3");
    started.forEach((b) => b && facts.add(`on${b}`));
    const isDeep = Math.hypot(...best.at) > 72 || outfield && !best.air && best.t > 3.6;
    const runPlan = (r) => {
      const f = new Set(facts);
      f.delete("on1");
      f.delete("on2");
      f.delete("on3");
      if (r.from) f.add(`on${r.from}`);
      if (isDeep) f.add("deep");
      if (r.player.spd >= 0.6) f.add("fast");
      return decide(bt.run, f, (row) => row.do !== "steal");
    };
    const arm = 26 + 10 * ft.arm;
    const throwAt = (from, base, t0) => t0 + dist(from, BASES[base]) / arm + (dist(from, BASES[base]) > 52 ? 0.45 : 0);
    const toss = (t0, t1, from, base) => play2.throws.push({ t0, t1, from, to: BASES[base], base });
    if (best.air) {
      addOut(res);
      play2.outsAt.push([best.t, 0]);
      play2.label = "FO";
      const batter = runners.find((r) => !r.from);
      play2.runners.push({ player: p, from: 0, to: 0, keys: [[0.5, 0], [Math.min(best.t, arrive(batter, 1)), Math.max(0, Math.min(1, (best.t - 0.5) / legT(batter)))]], out: true, outAt: best.t });
      for (const r of runners.filter((r2) => r2.from)) {
        const tryIt = r.from === 3 && outfield && g.outs < 3;
        if (tryIt) {
          const d = runPlan(r), arr = best.t + 0.2 + legT(r), thr = throwAt(best.at, 4, best.t + 0.75);
          const margin = { go: -0.35, norm: 0.15, stop: 0.8 }[d.act.do];
          if (arr + margin <= thr) {
            const real = thr + gauss() * 0.22;
            toss(best.t + 0.75, Math.max(real, best.t + 1), best.at, 4);
            play2.runDecision = d;
            play2.label = "SF";
            settle(r, 4, { keys: [[0, 3], [best.t + 0.1, 3], [arr, 4]], out: real < arr, outAt: real });
            continue;
          }
        }
        settle(r, r.from, { keys: [[0, r.from], [0.8, r.from + 0.15], [best.t + 0.4, r.from]] });
      }
      play2.tEnd = Math.max(best.t + 0.8, ...play2.throws.map((t) => t.t1), ...play2.runners.map((r) => r.keys.at(-1)[0]));
      return;
    }
    const forced = (b) => {
      for (let i = 1; i < b; i++) if (!started.includes(i)) return false;
      return true;
    };
    if (!outfield) {
      const fd = decide(ft.field, facts, (r) => ["to1", "to2", "home"].includes(r.do));
      play2.fieldDecision = fd;
      const t0 = best.t + (best.k === "C" ? 0.6 : 0.68);
      const batter = runners.find((r) => !r.from), r1 = runners.find((r) => r.from === 1), r3 = runners.find((r) => r.from === 3);
      const going = runners.map((r) => {
        if (!r.from) return true;
        if (forced(r.from)) return true;
        if (r.from === 3) return g.outs === 2 || res.shift !== "fin" || hit.bunt;
        return best.at[0] > 0 || g.outs === 2 || r.early || hit.bunt;
      });
      const dead = new Map();
      let from = best.at, want = fd.act.do;
      play2.want = want;
      const tryBase = (r, base, t2) => {
        const arr = throwAt(from, base, t2);
        toss(t2, arr, from, base);
        const force = base === 1 || forced(r.from) && r.from === base - 1;
        const safe = arrive(r, base) + (force ? 0 : -0.18) < arr;
        if (!safe) dead.set(r, [arr, base]);
        from = BASES[base];
        return arr;
      };
      let t = t0;
      if (want === "home") {
        if (r3 && going[runners.indexOf(r3)]) {
          play2.label = "FC";
          t = tryBase(r3, 4, t) + 0.7;
          if (dead.size && g.outs < 2 && forced(3)) tryBase(batter, 1, t);
        } else {
          toss(t, throwAt(from, 4, t), from, 4);
          play2.wasted = true;
        }
      } else if (want === "to2") {
        const late = r1 && throwAt(best.at, 2, t) > arrive(r1, 2) + 0.05;
        if (late) {
          play2.late = true;
          tryBase(batter, 1, t);
        } else if (r1) {
          t = tryBase(r1, 2, t) + 0.62;
          if (!(dead.size && g.outs === 2)) tryBase(batter, 1, t);
        } else {
          toss(t, throwAt(from, 2, t), from, 2);
          play2.wasted = true;
        }
      } else tryBase(batter, 1, t);
      const total = dead.size;
      const third = g.outs + total >= 3;
      play2.label = total >= 2 ? "DP" : total === 1 ? hit.bunt && !dead.has(r1) && runners.length > 1 ? "SH" : dead.has(batter) ? "GO" : "FC" : play2.error ? "E" : "1B";
      const lastOut = Math.max(0, ...[...dead.values()].map((v) => v[0]));
      runners.forEach((r, i) => {
        if (dead.has(r)) {
          const [at2, base] = dead.get(r);
          settle(r, base, { out: true, outAt: at2 });
        } else if (!going[i]) settle(r, r.from, { keys: [[0, r.from], [0.7, r.from + 0.12], [1.6, r.from]] });
        else if (third && (dead.has(batter) || [...dead.values()].some((v) => v[1] === 2))) play2.runners.push({ player: r.player, from: r.from, to: r.from + 1, keys: keysTo(r, r.from + 1), out: false });
        else settle(r, r.from + 1);
      });
      play2.tEnd = Math.max(lastOut + 0.3, ...play2.throws.map((x) => x.t1), ...play2.runners.map((r) => r.keys.at(-1)[0]));
      return;
    }
    const throwIn = best.t + (play2.error ? 0.4 : 0.7);
    let ahead = 5, chase = null;
    const plans = runners.map((r) => {
      const d = runPlan(r);
      const margin = { go: -0.5, norm: 0.3, stop: 1.1 }[d.act.do];
      const must = r.from ? forced(r.from) ? r.from + 1 : r.from + (hit.ev > 0 ? 1 : 0) : 1;
      let to = Math.min(must, ahead === 4 ? 4 : ahead - 1);
      if (ahead > 4) to = Math.min(must, 4);
      while (to < 4 && (to + 1 < ahead || ahead >= 4) && arrive(r, to + 1) + margin <= throwAt(best.at, to + 1, throwIn)) to++;
      ahead = to;
      const slack = throwAt(best.at, to, throwIn) - arrive(r, to);
      if (to > must && (!chase || slack < chase.slack)) chase = { r, to, slack };
      if (r === runners.find((x) => !x.from) || !play2.runDecision) play2.runDecision = d;
      return to;
    });
    let nail = null;
    if (chase && chase.slack < 0.55) {
      const real = throwAt(best.at, chase.to, throwIn) + gauss() * 0.3;
      toss(throwIn, Math.max(real, throwIn + 0.4), best.at, chase.to);
      if (real < arrive(chase.r, chase.to)) nail = { r: chase.r, t: real, to: chase.to };
      play2.runDecision = runPlan(chase.r);
    } else toss(throwIn, throwAt(best.at, 2, throwIn), best.at, 2);
    runners.forEach((r, i) => {
      if (nail?.r === r) settle(r, plans[i], { out: true, outAt: nail.t });
      else settle(r, plans[i], { noRun: nail && g.outs + (play2.outsAt.length ? 0 : 1) >= 3 && plans[i] === 4 && arrive(r, 4) > nail.t });
    });
    const bases = plans[runners.findIndex((r) => !r.from)];
    const got = nail && !nail.r.from ? bases - 1 : bases;
    play2.label = play2.error && best.t < flight.land + 1.2 && got === 1 ? "E" : ["", "1B", "2B", "3B", "3B"][got];
    play2.tEnd = Math.max(...play2.throws.map((x) => x.t1), ...play2.runners.map((r) => r.keys.at(-1)[0]));
  }
  return g;
}
