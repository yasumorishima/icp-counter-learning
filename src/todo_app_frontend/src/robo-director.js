/**
 * ロボの 冒険の 進行。engine の 計算を、順番に 動く 絵と 音に する
 */
import { tm } from "./i18n";
import { decide } from "./baseball-blocks.mjs";
import { wordKey } from "./robo-blocks.mjs";
import { clamp, ease, mix, out } from "./robo-draw";
import { factsOf, foeTurn, meTurn, newFight, step } from "./robo-engine.mjs";
import { FOE } from "./robo-foes";
import { EYE } from "./robo-robot";
import { HEARTS } from "./robo-stages.mjs";

const V = 190;
const SEE = 170;
const GAP = 325;
const HALF = { pit: 42, wide: 100, mob: 20, fly: 20, box: 22, tall: 22, low: 75, zap: 58 };
const HOP = { jump: [190, 84], big: [300, 128] };
export function layout(course) {
  let x = 560;
  const obs = [], coins = [], line = (a, y, n) => {
    for (let i = 0; i < n; i++) coins.push({ x: a + i * 28, y });
  };
  for (const kind of course) {
    const ks = kind.split("+"), items = [];
    if (kind === "pit+zap") {
      const c = x + 60;
      items.push({ k: "zap", x: c, half: 60, on: true }, { k: "pit", x: c, half: 42 });
    } else for (const k of ks) {
      const h = HALF[k];
      items.push({ k, x: x + h, half: h, ...k === "zap" ? { on: true } : {} });
      x += h * 2 + 34;
    }
    const last = items.at(-1), left = items[0].x - items[0].half, right = last.x + last.half;
    obs.push({ kind, items, left, right });
    const p = items.find((q) => q.k === "pit" || q.k === "wide" || q.k === "box" || q.k === "tall");
    if (p && !kind.includes("low")) {
      const [L, H2] = HOP[p.k === "wide" || p.k === "tall" ? "big" : "jump"];
      for (let i = 1; i < 6; i++) {
        const u = i / 6;
        coins.push({ x: p.x - L / 2 + L * u, y: 4 * H2 * u * (1 - u) + 34 });
      }
    }
    if (kind.includes("low") || kind === "fly") line(last.x - 42, 20, 4);
    if (kind === "mob") line(left - 90, 34, 2);
    x = right + GAP;
  }
  return { obs, coins, end: x - GAP + 260 };
}
export function createDirector({ sound, onTrace, onMode, onFail, onOver, onAsk }) {
  const S = { theme: "field", mode: "intro", t: 0, wx: 0, dx: 0, y: 0, v: V, pose: ["run", 0], ph: 0, obs: [], coins: [], parts: [], pops: [], got: 0, hearts: HEARTS, foe: null, shake: 0, blink: 0, lift: 0, prog: 0, rot: 0 };
  let dt = 0, script = null, team = null, stage = null, hits = 0, last = null, slips = [], note = "", helped = false;
  const D = { S, speed: 1, paused: false, ask: null, get time() {
    return S.t;
  } };
  function* wait(s) {
    let a = 0;
    while (a < s) {
      a += dt;
      yield;
    }
  }
  /**
   * 1 つ ごとに 止まって、押されるのを 待つ。勝手に 進まない（持ち主の 指摘。2026-12-28）。
   * info = { prog, facts } これから 使う 行を 示す ／ { fail } しくじった わけ。note = すぐ 前の 結果
   */
  function* ask(info) {
    const v = S.v;
    S.v = 0;
    pose("stand");
    D.ask = { ...info, note };
    note = "";
    onAsk(D.ask);
    while (D.ask) {
      if (S.look) S.look.age = Math.min(S.look.age, 0.6);
      yield;
    }
    S.v = v;
    pose("run");
  }
  function* anim(s, f) {
    let a = 0;
    while (a < s) {
      a += dt;
      f(clamp(a / s));
      yield;
    }
  }
  function* par(...g) {
    let live = g;
    while (live.length) {
      live = live.filter((q) => !q.next().done);
      if (live.length) yield;
    }
  }
  function* until(x) {
    while (S.wx < x) yield;
  }
  function* later(s, f) {
    yield* wait(s);
    f();
  }
  const pose = (n, u = 0) => {
    S.pose = [n, u];
  };
  const px = () => S.wx + S.dx;
  const burst = (x, y, n, cols, sp = 170, size = 6, g = 420) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = sp * (0.35 + Math.random() * 0.8);
      S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + sp * 0.35, g, r: size * (0.5 + Math.random()), c: cols[i % cols.length], life: 0.45 + Math.random() * 0.5, age: 0, sq: i % 2 });
    }
  };
  const boom = (x, y, big = 1) => {
    S.parts.push({ x, y, ring: 1, r: 46 * big, life: 0.32, age: 0, c: "#fff" });
    for (let i = 0; i < 6 * big; i++) S.parts.push({ x: x + (Math.random() - 0.5) * 34 * big, y: y + (Math.random() - 0.5) * 34 * big, puff: 1, r: (13 + Math.random() * 12) * Math.sqrt(big), life: 0.4 + Math.random() * 0.25, age: -Math.random() * 0.08, c: i % 3 ? "#ffb52e" : "#fff3c4", vx: (Math.random() - 0.5) * 60, vy: 30, g: 0 });
    burst(x, y, 10 * big, ["#ffd84a", "#ff7a1a", "#fff", "#8b95b8"], 230, 5);
  };
  const dust = (x, n = 5) => {
    for (let i = 0; i < n; i++) S.parts.push({ x: x + (Math.random() - 0.5) * 22, y: 4, puff: 1, r: 4 + Math.random() * 5, life: 0.35, age: 0, c: "rgba(255,255,255,.8)", vx: -40 - Math.random() * 60, vy: 24, g: 0 });
  };
  const pop = (text, x, y, color = "#fff", size = 20) => {
    if (x === "mid") note = text;
    if (x === "mid" && S.act) S.act.age = Math.max(S.act.age, 1.02);
    S.pops.push({ text, x, y, color, size, age: 0, life: 1.05 });
  };
  const bump = (s = 6, f = 0.07) => {
    S.shake = Math.max(S.shake, S.calm ? 0 : s);
    S.freeze = f;
  };
  const caption = (d, text, late = 0) => {
    S.cap = { cond: d.act.if || [], act: d.act.do, prog: d.prog, text, age: -late, life: 2.6 };
  };
  const showAct = (prog, id) => {
    S.act = { prog, id, age: 0 };
  };
  function* jump(L, H2, x0 = S.wx, stopAt = 1, each) {
    sound.jump(H2 > 100);
    dust(px());
    let u = 0;
    while (u < stopAt) {
      u = clamp((S.wx - x0) / L);
      S.y = 4 * H2 * u * (1 - u);
      pose("jump", 0.5 - u);
      each?.(u);
      yield;
    }
    if (stopAt >= 1) {
      S.y = 0;
      dust(px(), 6);
      sound.land();
      pose("run");
    }
  }
  const whyText = (it, d, o) => {
    const n = tm(wordKey("run", "conds", it.k));
    return tm("rb_y_" + o.why, n) + (d.act.if ? "" : tm("rb_noRow", n));
  };
  /** 走って いる 間に 組みかえても 話が 変わらない ように、決めた ときの 形を 写して おく。own = 行 そのもの */
  const shown = (d, prog) => ({ ...d, prog, own: d.act, act: { ...d.act, ...(d.act.if ? { if: [...d.act.if] } : {}) } });
  const clear = new Set();
  function* idle() {
    const d = decide(team.run, clear);
    onTrace("run", d);
    const a = d.act.do;
    if (a === "run") return;
    showAct("run", a);
    if (a === "jump" || a === "big") yield* jump(105, a === "big" ? 62 : 38);
    else if (a === "slide") {
      pose("slide");
      sound.slide();
      yield* until(S.wx + 90);
      pose("run");
    } else if (a === "beam") {
      // まだ 見えて いない 先の 敵までは とどかない
      yield* beam(S.wx + SEE);
    }
  }
  function* beam(x1, y1 = EYE, back) {
    pose("beam", 0);
    S.beam = { x0: 22, x1, y1, age: 0, back };
    sound.beam(S.foe && S.power);
    yield* anim(0.2, (k) => {
      S.beam.age = k;
      pose("beam", k);
    });
    S.beam = null;
    pose("run");
  }
  const kill = (it) => {
    it.gone = true;
    if (S.look) S.look.age = Math.max(S.look.age, 1.25);
    boom(it.x, it.k === "fly" ? 86 : 24, 1);
    sound.boom();
    bump(4, 0.04);
  };
  function* cross(ob) {
    let f = factsOf(ob.kind), again = false;
    helped = false;
    for (let n = 0; n < 6; n++) {
      const it = ob.items.find((q) => !q.gone && (q.k === "zap" ? f.has("zap") : true));
      S.look = { it, facts: [...f], age: 0 };
      if (S.cap) S.cap.age = Math.max(S.cap.age, 2.35);
      sound.scan();
      // 「もう一度」を 押した すぐ あとに、同じ ことを 2 度 きかない
      if (!again) yield* ask({ prog: "run", facts: f });
      again = false;
      const d = shown(decide(team.run, f), "run"), a = d.act.do, o = step(f, a), L = it.x - it.half, R = it.x + it.half, hitAt = L - 26;
      onTrace("run", d);
      showAct("run", a);
      if (a === "stop") {
        const x0 = S.wx, x1 = Math.max(x0 + 20, ob.left - 48);
        pose("stop");
        sound.skid();
        while (S.wx < x1 - 1) {
          S.v = Math.max(16, V * (x1 - S.wx) / (x1 - x0));
          yield;
        }
        S.v = 0;
        pose("stand");
        if (o.r === "again" || o.r === "pass") {
          yield* wait(0.55);
          it.on = false;
          it.gone = true;
          sound.off();
          yield* wait(0.25);
          S.v = V;
          pose("run");
          if (o.r === "pass") return;
          f = o.f;
          continue;
        }
        yield* wait(1.3);
        if (!(yield* hurt(ob, it, d, o, f))) return;
        again = true;
        n = -1;
        continue;
      }
      if (a === "beam") {
        yield* wait(0.14);
        if (o.r !== "hurt") {
          yield* par(beam(it.x), later(0.07, () => kill(it)));
          if (o.r === "pass") return;
          f = o.f;
          yield* wait(0.05);
          continue;
        }
        yield* beam(o.why === "hard" ? L : S.wx + 420, EYE, o.why === "hard");
        if (o.why === "hard") sound.clang();
      }
      if (o.r === "pass") {
        if (a === "slide") {
          yield* until(L - 22);
          pose("slide");
          sound.slide();
          while (S.wx < R + 20) {
            if (Math.random() < 0.3) dust(px() - 10, 1);
            yield;
          }
          pose("run");
          return;
        }
        const [len, H2] = HOP[a];
        yield* until(it.x - len / 2);
        yield* jump(len, H2);
        return;
      }
      if (a === "slide") {
        yield* until(L - 60);
        pose("slide");
        sound.slide();
        yield* until(o.why === "fall" ? L + 16 : hitAt);
      } else if (a === "jump" || a === "big") {
        // 天井に ぶつかる ときは、手前の 箱では なく 天井の 所で 止まる
        const [len, H2] = HOP[a], roof = o.why === "head" && ob.items.find((q) => q.k === "low"), end = roof ? roof.x - roof.half - 12 : hitAt, x0 = o.why === "short" ? L - 42 : L - (o.why === "head" ? 62 : 84);
        yield* until(x0);
        const s = Math.max(x0, S.wx);
        yield* jump(len, H2, s, o.why === "short" ? 0.999 : clamp((end - s) / len), (u) => {
          if (o.why === "hop") it.up = 4 * 74 * u * (1 - u) * 1.2;
        });
      } else yield* until(o.why === "fall" ? L + 16 : o.why === "zap" ? L - 6 : hitAt);
      if (!(yield* hurt(ob, it, d, o, f))) return;
      again = true;
      n = -1;
    }
  }
  const lose = (n = 1) => {
    S.hearts = Math.max(0, S.hearts - n);
    S.beat = 1;
    hits++;
  };
  /** 空から おりて くる */
  function* drop(x) {
    const a = S.wx;
    S.hide = true;
    S.v = 0;
    yield* anim(0.55, (k) => {
      S.wx = mix(a, x, ease(k));
    });
    S.hide = false;
    S.chute = 1;
    pose("stand");
    sound.chute();
    yield* anim(0.85, (k) => {
      S.y = 190 * (1 - k);
    });
    S.y = 0;
    S.chute = 0;
    dust(px());
  }
  /**
   * しくじった。手前に もどって、組みかえるのを 待つ。true = 組みかえたので、同じ 所を もう一度 やる
   * （直した ものが うまく いくかを、その 場で たしかめられる。持ち主の 指摘「設定を させる 時間を くれない」。2026-12-28）
   */
  function* hurt(ob, it, d, o, f) {
    lose();
    last = { prog: "run", own: d.own, act: d.act, facts: [...f], why: o.why };
    slips.push(last);
    onFail(last);
    const y0 = S.y, back = ob.left - SEE, down = o.why === "fall" || o.why === "short";
    if (down) {
      sound.fall();
      S.v = o.why === "short" ? 30 : 45;
      pose("hurt");
      yield* anim(0.6, (k) => {
        S.y = y0 - 150 * k * k;
        S.rot = k * 1.4;
      });
      S.hide = true;
      S.rot = 0;
      S.v = 0;
      if (!S.hearts) {
        boom(S.wx, 10, 2);
        sound.boom();
        yield* wait(0.7);
        return false;
      }
      yield* drop(back);
    } else {
      sound.hurt();
      bump(9, 0.1);
      burst(S.wx + 24, y0 + 40, 9, ["#fff", "#ffd84a"], 190, 4);
      if (o.why === "zap" || o.why === "stuck") S.shock = 0.5;
      S.v = -90;
      pose("hurt");
      yield* anim(0.4, (k) => {
        S.y = y0 * (1 - k) + 60 * k * (1 - k);
      });
      S.y = 0;
      S.v = 0;
      pose("dizzy");
      if (!S.hearts) {
        yield* wait(0.35);
        boom(S.wx, 30, 2);
        sound.boom();
        S.hide = true;
        yield* wait(0.7);
        return false;
      }
      yield* wait(0.45);
      const a = S.wx;
      yield* anim(0.5, (k) => {
        S.wx = mix(a, back, ease(k));
      });
    }
    it.up = 0;
    S.look = { it, facts: [...f], age: 0 };
    yield* ask({ fail: whyText(it, d, o), last, facts: f });
    S.v = V;
    pose("run");
    if (decide(team.run, f).act.do !== d.act.do) return true;
    if (down) yield* drop(it.x + it.half + 52);
    else {
      for (const q of ob.items) if (!q.gone) {
        if (q.k === "low") {
          yield* anim(0.3, (k) => {
            q.lift = ease(k);
          });
        } else if (q.k === "zap") {
          q.on = false;
          q.gone = true;
          sound.off();
        } else if (q.k !== "pit" && q.k !== "wide") kill(q);
      }
      if (ob.items.some((q) => !q.gone && (q.k === "pit" || q.k === "wide"))) {
        S.v = V;
        const p = ob.items.find((q) => q.k === "pit" || q.k === "wide");
        pose("run");
        const len = p.k === "wide" ? 300 : 190;
        yield* until(p.x - len / 2);
        yield* jump(len, p.k === "wide" ? 128 : 84);
      }
    }
    S.blink = 1.3;
    helped = true;
    pose("run");
    S.v = V;
    return false;
  }
  const F = () => S.foe, fh = () => FOE[S.foe.id].h * S.foe.scale, fx = () => S.foe.x;
  function* hitFoe(n, why) {
    F().hurt = 0.55;
    bump(n > 2 ? 11 : 6, n > 2 ? 0.14 : 0.07);
    boom(S.wx + fx() - 14, F().y + fh() * 0.5, n > 2 ? 2 : 1);
    sound.hit(n);
    pop(tm("rb_p_" + (["pierce", "break", "cancel", "airhit", "stomp", "reflect"].includes(why) ? why : "hit")), "mid", 90, "#ffe14a", 21);
    pop("−" + n, "foe", F().y + fh() + 16, "#fff", 25);
    const x = F().x;
    yield* anim(0.22, (k) => {
      F().dx = 24 * Math.sin(k * Math.PI);
      F().squash = 0.12 * Math.sin(k * Math.PI);
    });
    F().x = x;
    F().dx = F().squash = 0;
  }
  function* hitMe(n, r) {
    lose(n);
    last = { prog: "fight", own: r.own, act: r.act, facts: [...S.facts], why: r.why };
    note = tm("rb_o_" + (["trade", "crushed", "cracked", "under", "far"].includes(r.why) ? r.why : "ouch"));
    onFail(last);
    sound.hurt();
    bump(9, 0.09);
    burst(px() + 14, S.y + 46, 10, ["#fff", "#ff5d5d"], 190, 4);
    S.blink = 0.7;
    pose("hurt");
    const a = S.dx;
    yield* anim(0.34, (k) => {
      S.dx = mix(a, 0, k) - 34 * Math.sin(k * Math.PI);
      S.y = S.y * (1 - k) + 26 * Math.sin(k * Math.PI) * 0.5;
    });
    S.dx = 0;
    S.y = 0;
    pose("run");
  }
  function* strike(p, reach = 1) {
    const f = F(), x0 = f.x, y0 = f.y;
    if (p === "rush") {
      sound.dash();
      yield* anim(0.26, (k) => {
        f.x = mix(x0, 44, k * k);
      });
      f.back = [x0, y0];
    } else if (p === "shot") {
      sound.shot();
      S.shot = { x: f.x - 34, y: 46 };
      const a = S.shot.x;
      yield* anim(0.3, (k) => {
        S.shot.x = mix(a, 26, k);
      });
      if (reach) S.shot = null;
    } else if (p === "air" || p === "gair") {
      sound.dive();
      yield* anim(0.27, (k) => {
        f.x = mix(x0, 40, ease(k));
        f.y = mix(y0, 38, ease(k));
      });
      f.back = [x0, y0];
    } else if (p === "smash") {
      sound.smash();
      bump(12, 0.05);
      S.wave = { x: f.x - 40 };
      const a = S.wave.x;
      yield* anim(0.34, (k) => {
        S.wave.x = mix(a, 10, k);
      });
    }
  }
  function* home() {
    const f = F();
    S.wave = null;
    S.shot = null;
    const x0 = f.x, y0 = f.y, a = S.dx, b = S.y, s0 = f.shield, sc = f.scale;
    f.back = null;
    yield* anim(0.26, (k) => {
      f.x = mix(x0, S.home, ease(k));
      f.y = mix(y0, f.id === "bat" ? 18 : 0, ease(k));
      S.dx = mix(a, 0, ease(k));
      S.y = b * (1 - k);
      f.shield = s0 * (1 - k);
      f.scale = mix(sc, 1, k);
    });
    f.broke = 0;
    S.guard = 0;
  }
  function* fight(g) {
    const f = F(), rest = f.id === "bat" ? 18 : 0;
    while (!g.over) {
      const T = foeTurn(g);
      S.facts = [...T.facts];
      f.pose = T.pose;
      onTrace("foe", T);
      S.look = { foe: true, facts: S.facts, age: 0 };
      const x0 = f.x, big = f.id === "king";
      const near = T.pose === "guard" || T.pose === "charge" ? -52 : T.pose === "rush" ? 14 : T.pose === "open" ? 10 : 0, high = T.pose === "air" || T.pose === "gair";
      if (T.pose === "guard" || T.pose === "gair") sound.guard();
      else if (high) sound.rise();
      else if (T.pose === "charge") sound.charge();
      else sound.scan();
      yield* anim(0.4, (k) => {
        const e = ease(k);
        f.x = mix(x0, S.home + near, e);
        f.y = mix(rest, high ? big ? 80 : 78 : rest, e);
        f.scale = high && big ? mix(1, 0.74, e) : 1;
        f.shield = T.pose === "guard" || T.pose === "gair" ? out(k) : 0;
        if (T.pose === "rush") f.squash = 0.1 * Math.sin(k * 20);
      });
      f.squash = 0;
      yield* ask({ prog: "fight", facts: T.facts });
      const r = shown(meTurn(g, team.fight), "fight"), a = r.act.do;
      onTrace("fight", r);
      showAct("fight", a);
      S.left = g.left;
      yield* wait(0.24);
      const p = T.pose, atk = ["rush", "shot", "air", "gair", "smash"].includes(p), hurtMe = r.me > 0;
      if (a === "beam") {
        const miss = r.why === "under", clang = r.why === "clang", go = beam(S.wx + (miss ? 460 : clang ? f.x - 46 : f.x), EYE, clang);
        yield* par(go, later(0.1, () => {
          if (clang) {
            sound.clang();
            pop(tm("rb_p_clang"), "mid", 90, "#dfe7f5", 19);
            burst(S.wx + f.x - 46, EYE, 6, ["#fff", "#7df3ff"], 160, 3);
          }
          if (miss) pop(tm("rb_p_under"), "mid", 90, "#dfe7f5", 19);
        }), r.foe ? (function* () {
          yield* wait(0.1);
          yield* hitFoe(r.foe, r.why);
        })() : wait(0));
        if (atk && hurtMe && g.hp) {
          yield* strike(p);
        }
      } else if (a === "punch") {
        const good = r.foe > 0, to = good ? f.x - 66 : p === "open" ? f.x - 118 : 40;
        if (atk && hurtMe) {
          yield* par(anim(0.26, (k) => {
            S.dx = to * ease(k) * 0.6;
            pose("punch", k * 0.4);
          }), strike(p));
        } else {
          sound.dash();
          yield* anim(0.2, (k) => {
            S.dx = to * out(k);
            pose("punch", k * 0.36);
          });
          yield* anim(0.09, (k) => pose("punch", 0.36 + k * 0.2));
          if (good) {
            if (r.why === "break") sound.crack();
            yield* par(hitFoe(r.foe, r.why), anim(0.3, (k) => {
              if (r.why === "break") f.broke = k;
            }));
            f.shield = 0;
          } else {
            sound.whiff();
            pop(tm("rb_p_far"), "mid", 90, "#dfe7f5", 19);
          }
          yield* wait(0.12);
        }
      } else if (a === "kick") {
        if (r.foe) {
          const ty = Math.max(26, f.y + fh() * (f.y > 40 ? 0.18 : 0.42)), tx = f.x - 48;
          sound.jump(true);
          yield* par(anim(0.3, (k) => {
            S.dx = tx * k;
            S.y = mix(0, ty, out(k)) + 34 * Math.sin(k * Math.PI);
            pose(k < 0.45 ? "jump" : "kick", 1);
          }), p === "rush" ? anim(0.3, (k) => {
            f.x = mix(S.home + near, S.home - 40, k);
          }) : wait(0));
          yield* hitFoe(r.foe, r.why);
        } else {
          const cl = r.why === "clang";
          sound.jump(true);
          yield* par(anim(cl ? 0.3 : 0.52, (k) => {
            S.dx = cl ? (f.x - 78) * k : 26 * Math.sin(k * Math.PI);
            S.y = cl ? mix(0, f.y + 30, out(k)) : 104 * Math.sin(k * Math.PI);
            pose(k < 0.3 ? "jump" : "kick", 1);
          }), atk && !cl ? (function* () {
            yield* wait(0.06);
            yield* strike(p, 0);
          })() : wait(0));
          if (cl) sound.clang();
          else if (r.why === "whiff") sound.whiff();
          pop(tm("rb_p_" + r.why), "mid", 90, r.why === "dodge" ? "#9ff7c4" : "#dfe7f5", 19);
        }
      } else if (a === "barrier") {
        S.guard = 0.01;
        sound.barrier();
        pose("shield");
        yield* par(anim(0.2, (k) => {
          S.guard = out(k);
        }), atk ? strike(p, r.why === "cracked" ? 1 : 0) : wait(0.4));
        if (r.why === "reflect") {
          sound.reflect();
          bump(5, 0.05);
          const s = S.shot;
          yield* anim(0.2, (k) => {
            s.x = mix(26, f.x - 20, k);
            s.back = 1;
          });
          S.shot = null;
          yield* hitFoe(r.foe, r.why);
        } else if (atk && !hurtMe) {
          sound.clang();
          bump(5, 0.05);
          pop(tm("rb_p_block"), "mid", 90, "#9ff7c4", 19);
          burst(px() + 44, 46, 8, ["#7df3ff", "#fff"], 160, 4);
        } else if (!hurtMe) pop(tm("rb_p_whiff"), "mid", 90, "#dfe7f5", 19);
      } else {
        sound.load();
        pose("load");
        S.power = true;
        yield* par(anim(0.42, () => {
          if (Math.random() < 0.5) S.parts.push({ x: px() + (Math.random() - 0.5) * 80, y: Math.random() * 90, suck: 1, r: 4, life: 0.3, age: 0, c: "#ffe14a" });
        }), atk && hurtMe ? strike(p) : wait(0));
        if (!hurtMe) pop(tm("rb_p_load"), "mid", 90, "#ffe14a", 19);
      }
      S.power = g.power;
      f.hp = g.hp;
      if (hurtMe) {
        yield* hitMe(r.me, r);
        S.hearts = g.me;
      }
      pose("run");
      if (g.over) break;
      yield* home();
      // 当たったら、つぎの 手の 前に、わけと 直し方を 読む 時間を とる
      if (hurtMe) {
        const why = note;
        S.look = null;
        f.pose = "rest";
        note = "";
        yield* ask({ fail: why, last, facts: last.facts });
      }
      f.pose = "rest";
      f.hurt = 0;
      yield* wait(0.1);
    }
  }
  function* whole(from) {
    if (from !== "fight") {
      S.mode = "run";
      onMode("run");
      sound.music("run");
      S.banner = { text: tm("rb_w_" + stage.id), age: 0, life: 1.7 };
      const { end } = S;
      for (const ob of S.obs) {
        yield* until(ob.left - SEE);
        yield* cross(ob);
        note = !helped ? tm("rb_g_ok") : "";
        if (!S.hearts) {
          sound.music(null);
          return finish(false, "run");
        }
        yield* until(S.wx + 24);
        yield* idle();
      }
      yield* until(end);
    }
    S.mode = "fight";
    onMode("fight");
    S.look = S.cap = S.act = null;
    S.wx = Math.max(S.wx, S.end);
    S.v = V * 0.8;
    sound.music("boss");
    sound.warn();
    const q = stage.foe;
    S.home = 205;
    S.foe = { id: q.id, x: 480, y: q.id === "bat" ? 18 : 0, dx: 0, scale: 1, shield: 0, broke: 0, hp: q.hp, max: q.hp, show: q.hp, pose: "rest", hurt: 0, squash: 0 };
    S.left = S.turns = q.turns;
    S.banner = { text: tm("rb_f_" + q.id), sub: tm("rb_warn"), age: 0, life: 1.8 };
    yield* anim(1, (k) => {
      S.foe.x = mix(480, S.home, out(k));
    });
    sound.stomp();
    bump(9, 0);
    yield* wait(0.7);
    const g = newFight(q, S.hearts);
    note = "";
    yield* fight(g);
    sound.music(null);
    S.wave = S.shot = null;
    if (g.over === "win") {
      const f = S.foe;
      f.hurt = 99;
      f.pose = "dead";
      S.beam = null;
      const y = f.y;
      for (let i = 0; i < 7; i++) {
        boom(S.wx + f.x + (Math.random() - 0.5) * 70, y + Math.random() * fh(), 1);
        sound.boom();
        bump(6, 0);
        yield* anim(0.13, () => {
          f.dx = Math.sin(S.t * 60) * 5;
        });
      }
      boom(S.wx + f.x, y + fh() / 2, 4);
      bump(16, 0.12);
      sound.bigboom();
      S.white = 1;
      f.dead = true;
      yield* home0();
      yield* wait(0.5);
      finish(true, "fight");
    } else {
      if (g.over === "empty") {
        S.v = 0;
        pose("dizzy");
        sound.off();
        caption({ act: { do: "beam" }, prog: "fight" }, tm("rb_empty"));
        S.cap.only = true;
        last = { prog: "fight", why: "empty", facts: [] };
        yield* wait(1.1);
      } else {
        S.v = 0;
        pose("dizzy");
        yield* wait(0.3);
        boom(S.wx, 30, 2);
        sound.boom();
        S.hide = true;
        yield* wait(0.7);
      }
      finish(false, "fight");
    }
  }
  function* home0() {
    const a = S.dx, b = S.y;
    yield* anim(0.3, (k) => {
      S.dx = a * (1 - k);
      S.y = b * (1 - k);
    });
    pose("run");
  }
  function finish(win, at) {
    S.mode = "over";
    S.look = null;
    if (win) {
      S.v = 0;
      pose("win");
      S.party = 1;
    }
    onOver({ win, at, hearts: S.hearts, hits, last, slips, got: S.got, total: S.total });
  }
  const reset = (s, me) => {
    stage = s;
    team = me;
    D.ask = null;
    note = "";
    const L = layout(s.course);
    Object.assign(S, { theme: s.id, wx: 0, dx: 0, y: 0, v: V, rot: 0, ph: 0, obs: L.obs, coins: L.coins.map((c) => ({ ...c })), end: L.end, total: L.coins.length, parts: [], pops: [], got: 0, hearts: HEARTS, foe: null, hide: false, chute: 0, guard: 0, power: false, beam: null, shot: null, wave: null, look: null, act: null, cap: null, banner: null, blink: 0, shock: 0, white: 0, party: 0, freeze: 0, shake: 0, lift: 0 });
    pose("run");
    hits = 0;
    last = null;
    slips = [];
  };
  D.intro = (s, me) => {
    reset(s, me);
    S.mode = "intro";
    S.obs = [];
    S.coins = [];
    S.lift = 74;
    // 始める 前は 止まって 待つ。走らせて おくと、押す 前から 勝手に 進んで いる ように 見える（持ち主の 指摘。2026-12-27）
    S.v = 0;
    pose("stand");
    S.wx = 40;
    S.home = 190;
    const q = s.foe;
    S.foe = { id: q.id, x: 190, y: q.id === "bat" ? 22 : 0, dx: 0, scale: q.id === "king" ? 0.6 : q.id === "coil" ? 0.8 : 1, shield: 0, broke: 0, hp: q.hp, max: q.hp, show: q.hp, pose: "rest", hurt: 0, squash: 0 };
    script = null;
  };
  D.start = (s, me, from) => {
    reset(s, me);
    if (from === "fight") S.wx = S.end;
    script = whole(from);
  };
  D.update = (real) => {
    if (D.paused) return;
    dt = real * D.speed;
    S.t += dt;
    for (const k of ["shake"]) S[k] = Math.max(0, S[k] - dt * 40);
    if (S.freeze > 0) {
      S.freeze -= dt;
      return;
    }
    S.wx += S.v * dt;
    S.ph += S.v * dt * 0.066;
    for (const k of ["blink", "shock", "white", "beat"]) S[k] = Math.max(0, (S[k] || 0) - dt * (k === "white" ? 1.6 : 1));
    if (S.foe) {
      const f = S.foe;
      f.roll = S.wx * 0.022;
      if (f.hurt < 90) f.hurt = Math.max(0, f.hurt - dt);
      f.show += (f.hp - f.show) * Math.min(1, dt * 7);
    }
    for (const k of ["look", "act", "cap", "banner"]) if (S[k]) {
      S[k].age += dt;
      if (S[k].age > (S[k].life ?? 1.5)) S[k] = null;
    }
    for (const p of S.parts) {
      p.age += dt;
      if (p.vx !== void 0 && p.age > 0) {
        p.x += p.vx * dt;
        p.vy -= (p.g || 0) * dt;
        p.y += p.vy * dt;
      }
    }
    S.parts = S.parts.filter((p) => p.age < p.life);
    for (const p of S.pops) p.age += dt;
    S.pops = S.pops.filter((p) => p.age < p.life);
    if (S.party && Math.random() < dt * 30) S.parts.push({ x: S.wx - 90 + Math.random() * 400, y: 250, vx: -20 + Math.random() * 40, vy: -60, g: 30, r: 5, c: ["#ff5d7a", "#ffd84a", "#6fe08a", "#6cc8ff"][Math.floor(Math.random() * 4)], life: 2.6, age: 0, sq: 1 });
    for (const c of S.coins) if (!c.got && !S.hide && Math.abs(c.x - px() - 6) < 24 && Math.abs(c.y - S.y - 40) < 46) {
      c.got = S.t;
      S.got++;
      sound.coin();
    }
    if (script && script.next().done) script = null;
  };
  return D;
}
