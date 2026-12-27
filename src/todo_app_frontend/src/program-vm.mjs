/**
 * プログラミングの 実行エンジン。並べた ブロック（Blockly が 書き出す JSON）を そのまま 読んで 動かす。
 *
 * 画面・音・Blockly には 触らない（node だけで 検算できる）。外の ことは io に たのむ。
 * 動きかたは Scratch 3 に そろえる: 1 秒に 30 コマ、くり返しは 1 まわりごとに 順番を ゆずる、
 * 画面が 変わらない あいだは 同じ コマの 中で 先へ 進む。
 */

export const STAGE_W = 480;
export const STAGE_H = 360;
export const FPS = 30;
const HALF_W = STAGE_W / 2, HALF_H = STAGE_H / 2;
/** 分身は ここまで（増やしつづける プログラムで 端末を 止めない） */
export const MAX_CLONES = 300;
const MAX_LIST = 10000;
const MAX_THREADS = 600;
/** 1 コマの 中で 先へ 進んで よい 時間と 回数 */
const FRAME_BUDGET_MS = 14;
const MAX_PASSES = 20000;
/** 「画面を 描かずに」動く ブロックが 1 コマを 使って よい 時間 */
const WARP_MS = 300;
/** 自分を 呼びつづける ブロックで 落ちない ように する */
const MAX_DEPTH = 400;

// --- 値 ---------------------------------------------------------------------

export function toNum(v) {
  if (typeof v === "number") return Number.isNaN(v) ? 0 : v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = Number(String(v).normalize("NFKC").trim());
  return Number.isNaN(n) ? 0 : n;
}

export function toStr(v) {
  if (typeof v !== "number") return String(v);
  if (Number.isInteger(v) || !Number.isFinite(v)) return String(v);
  // 0.1 + 0.2 が 0.30000000000000004 と 出ない ように する
  return String(Number(v.toPrecision(14)));
}

export function toBool(v) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  return !(v === "" || v === "0" || String(v).toLowerCase() === "false");
}

const isNumeric = v => typeof v === "number" || (String(v).trim() !== "" && !Number.isNaN(Number(String(v).normalize("NFKC"))));

/** 両方 数なら 数で、そうで なければ 文字で くらべる（大文字と 小文字は 同じ） */
export function compare(a, b) {
  if (isNumeric(a) && isNumeric(b)) return toNum(a) - toNum(b);
  const x = toStr(a).toLowerCase(), y = toStr(b).toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

/** 向きを -180 より 大きく 180 以下に する */
export function wrapDir(d) {
  if (!Number.isFinite(d)) return 90;
  const r = (((d + 180) % 360) + 360) % 360 - 180;
  return r === -180 ? 180 : r;
}

const rad = d => (d * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** 計算の 誤差で sin(180°) が 0 に ならないのを 直す */
const tidy = v => Number(v.toFixed(10));

export function mathOp(fn, v) {
  switch (fn) {
    case "abs": return Math.abs(v);
    case "floor": return Math.floor(v);
    case "ceil": return Math.ceil(v);
    case "sqrt": return Math.sqrt(v);
    case "sin": return tidy(Math.sin(rad(v)));
    case "cos": return tidy(Math.cos(rad(v)));
    case "tan": return Math.abs(v % 180) === 90 ? (v % 360 === 90 || v % 360 === -270 ? Infinity : -Infinity) : tidy(Math.tan(rad(v)));
    case "asin": return tidy((Math.asin(v) * 180) / Math.PI);
    case "acos": return tidy((Math.acos(v) * 180) / Math.PI);
    case "atan": return tidy((Math.atan(v) * 180) / Math.PI);
    case "ln": return Math.log(v);
    case "log": return Math.log10(v);
    case "exp": return Math.exp(v);
    case "pow10": return 10 ** v;
    default: return 0;
  }
}

// --- 形と 当たり -------------------------------------------------------------

/** 絵の 中の 点（左上が 0,0）を 舞台の 座標へ */
function toStage(t, m, u, v) {
  const s = t.size / 100;
  let x = (u - m.w / 2) * s, y = (v - m.h / 2) * s;
  if (t.rot === "flip" && t.dir < 0) x = -x;
  if (t.rot === "all") {
    const a = rad(t.dir - 90), c = Math.cos(a), n = Math.sin(a);
    [x, y] = [x * c - y * n, x * n + y * c];
  }
  return [t.x + x, t.y - y];
}

/** 絵の 見えて いる 所を 囲む 四角 */
export function boundsOf(t, m) {
  const pts = [[m.l, m.t], [m.r, m.t], [m.l, m.b], [m.r, m.b]].map(([u, v]) => toStage(t, m, u, v));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
}

/** 舞台の (x, y) に 絵の 色が 付いて いるか */
export function hitAt(t, m, x, y) {
  const s = t.size / 100;
  if (!s) return false;
  let dx = x - t.x, dy = t.y - y;
  if (t.rot === "all") {
    const a = rad(90 - t.dir), c = Math.cos(a), n = Math.sin(a);
    [dx, dy] = [dx * c - dy * n, dx * n + dy * c];
  }
  if (t.rot === "flip" && t.dir < 0) dx = -dx;
  const u = Math.floor(dx / s + m.w / 2), v = Math.floor(dy / s + m.h / 2);
  if (u < 0 || v < 0 || u >= m.w || v >= m.h) return false;
  return m.alpha ? m.alpha[v * m.w + u] > 40 : true;
}

function overlap(a, ma, b, mb) {
  const p = boundsOf(a, ma), q = boundsOf(b, mb);
  const l = Math.max(p.left, q.left), r = Math.min(p.right, q.right);
  const lo = Math.max(p.bottom, q.bottom), hi = Math.min(p.top, q.top);
  if (l > r || lo > hi) return false;
  const step = (r - l) * (hi - lo) > 16000 ? 2 : 1;
  for (let y = lo + 0.5; y <= hi + 0.5; y += step) {
    for (let x = l + 0.5; x <= r + 0.5; x += step) {
      if (hitAt(a, ma, x, y) && hitAt(b, mb, x, y)) return true;
    }
  }
  return false;
}

// --- 色（ペン） --------------------------------------------------------------

export function hexToHsv(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16) || 0;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h / 6) * 100, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }) {
  const f = n => {
    const k = (n + (h / 100) * 6) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0");
  };
  return "#" + f(5) + f(3) + f(1);
}

// --- エンジン ----------------------------------------------------------------

const STOP = "stop";
const FULL_MASK = { w: 80, h: 80, l: 0, t: 0, r: 80, b: 80, alpha: null };
const noop = () => {};

/** 何も しない io（検算と、音の 出ない 端末の ため） */
export const SILENT_IO = {
  clock: () => Date.now(), random: Math.random, mask: () => FULL_MASK, touchingColor: () => false,
  playSound: () => 0, playNote: noop, stopSounds: noop, setVolume: noop,
  penLine: noop, penClear: noop, stamp: noop, date: () => new Date(),
};

export class VM {
  /**
   * project = { sprites: [舞台, スプライト…], vars: [{ id, name, sprite, list, value, show }] }
   * io      = SILENT_IO と 同じ 形
   */
  constructor(project, io = {}) {
    this.io = { ...SILENT_IO, ...io };
    this.project = project;
    this.targets = project.sprites.map(s => this.makeTarget(s));
    this.globals = new Map();
    this.varInfo = new Map();
    this.programs = new Map();
    this.threads = [];
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.answer = "";
    this.asking = null;
    this.askQueue = [];
    this.tempo = 60;
    this.now = this.io.clock();
    this.timerStart = this.now;
    this.redraw = true;
    this.syncVars();
    project.sprites.forEach(s => this.setBlocks(s.id, s.blocks));
  }

  makeTarget(s) {
    return {
      id: s.id, name: s.name, isStage: !!s.isStage, isClone: false,
      x: s.x || 0, y: s.y || 0, dir: s.dir === undefined ? 90 : s.dir, size: s.size === undefined ? 100 : s.size,
      visible: s.visible !== false, rot: s.rot || "all",
      costumes: s.costumes, costume: s.costume || 0,
      effects: { color: 0, ghost: 0, bright: 0 }, volume: 100,
      say: null, pen: { down: false, size: 2, h: 60, s: 1, v: 1 },
      locals: new Map(), gone: false, asleep: new Map(),
    };
  }

  // --- 組み立て（編集で 呼ばれる） ---

  addSprite(s) {
    this.targets.push(this.makeTarget(s));
    this.syncVars();
    this.setBlocks(s.id, s.blocks);
    this.redraw = true;
  }

  removeSprite(id) {
    this.targets.filter(t => t.id === id).forEach(t => this.kill(t));
    this.targets = this.targets.filter(t => t.id !== id);
    this.programs.delete(id);
    this.redraw = true;
  }

  /** 元の スプライト（分身では ない ほう） */
  target(id) { return this.targets.find(t => t.id === id && !t.isClone); }
  get stage() { return this.targets[0]; }

  /** ブロックを 読みこむ。動いて いる 途中の ものは そのまま 走る */
  setBlocks(id, json) {
    const tops = (json && json.blocks && json.blocks.blocks) || [];
    const hats = tops.filter(b => HATS.has(b.type) && !disabled(b));
    const defs = new Map();
    tops.filter(b => b.type === "my_def" && !disabled(b)).forEach(b => defs.set(b.extraState.id, b));
    this.programs.set(id, { tops, hats, defs });
  }

  /** 変数の 一覧（project.vars）と 中身を そろえる。もう ある ものの 値は のこす */
  syncVars() {
    this.varInfo = new Map(this.project.vars.map(v => [v.id, v]));
    const first = v => (v.list ? [...(v.value || [])] : v.value === undefined ? 0 : v.value);
    for (const v of this.project.vars) {
      if (!v.sprite) {
        if (!this.globals.has(v.id)) this.globals.set(v.id, first(v));
      } else {
        this.targets.filter(t => t.id === v.sprite && !t.locals.has(v.id)).forEach(t => t.locals.set(v.id, first(v)));
      }
    }
    for (const id of [...this.globals.keys()]) if (!this.varInfo.has(id)) this.globals.delete(id);
    for (const t of this.targets) for (const id of [...t.locals.keys()]) if (!this.varInfo.has(id)) t.locals.delete(id);
  }

  bagOf(t, id) {
    if (t.locals.has(id)) return t.locals;
    if (this.globals.has(id)) return this.globals;
    return null;
  }
  getVar(t, id) {
    const bag = this.bagOf(t, id);
    return bag ? bag.get(id) : 0;
  }
  setVar(t, id, value) {
    const bag = this.bagOf(t, id), info = this.varInfo.get(id);
    if (!bag || info.list) return;
    bag.set(id, value);
    if (info.show) this.redraw = true;
  }
  listOf(t, id) {
    const bag = this.bagOf(t, id), v = bag && bag.get(id);
    return Array.isArray(v) ? v : [];
  }

  /** いまの 位置や 値を project に 書きもどす（保存の 前に 呼ぶ） */
  store() {
    for (const s of this.project.sprites) {
      const t = this.target(s.id);
      if (!t) continue;
      Object.assign(s, { x: t.x, y: t.y, dir: t.dir, size: t.size, visible: t.visible, rot: t.rot, costume: t.costume });
    }
    for (const v of this.project.vars) {
      const owner = v.sprite ? this.target(v.sprite) : null;
      const value = owner ? owner.locals.get(v.id) : this.globals.get(v.id);
      if (value !== undefined) v.value = Array.isArray(value) ? [...value] : value;
    }
    // 重なりの 順も のこす
    const order = this.targets.filter(t => !t.isClone).map(t => t.id);
    this.project.sprites.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  }

  // --- 走らせる ---

  spawn(t, top, first) {
    if (this.threads.length >= MAX_THREADS) return null;
    const th = { target: t, top: top.id, done: false, wait: null, warp: 0, warpFrom: 0, args: [], depth: 0 };
    th.gen = this.slow ? this.slowly(top, first, th) : this.stack(first, th);
    this.threads.push(th);
    return th;
  }

  /** ぼうしの ブロックを 起こす。restart なら、走って いる 同じ ものは 最初から */
  fire(type, match = () => true, { restart = true, only = null } = {}) {
    const started = [];
    // 手前に ある ものから 順に（Scratch と 同じ）
    for (const t of [...this.targets].reverse()) {
      if (only && t !== only) continue;
      const program = this.programs.get(t.id);
      if (!program) continue;
      for (const hat of program.hats) {
        if (hat.type !== type || !match(hat, t)) continue;
        const running = this.threads.find(th => th.target === t && th.top === hat.id && !th.done);
        if (running && !restart) continue;
        if (running) running.done = true;
        const th = this.spawn(t, hat, nextOf(hat));
        if (th) started.push(th);
      }
    }
    return started;
  }

  flag() {
    this.stopAll();
    this.live = true;
    this.timerStart = this.now = this.io.clock();
    this.fire("ev_flag");
  }

  stopAll() {
    this.live = false; // タイマーの ぼうしは「始める」から「止める」まで
    this.threads.forEach(th => { th.done = true; });
    this.threads = [];
    this.targets = this.targets.filter(t => !t.isClone);
    this.asking = null;
    this.askQueue = [];
    for (const t of this.targets) {
      t.say = null;
      t.effects = { color: 0, ghost: 0, bright: 0 };
      t.asleep.clear();
    }
    this.io.stopSounds();
    this.redraw = true;
  }

  keyDown(key) {
    if (this.keys.has(key)) return;
    this.keys.add(key);
    this.pressKey(key);
  }
  /** 押しっぱなしの くり返しでも 呼ぶ */
  pressKey(key) {
    this.fire("ev_key", hat => ["any", key].includes(field(hat, "KEY")), { restart: false });
  }
  keyUp(key) { this.keys.delete(key); }

  /** 舞台の (x, y) に ある いちばん 手前の もの（なければ 舞台） */
  pick(x, y) {
    for (let i = this.targets.length - 1; i > 0; i -= 1) {
      const t = this.targets[i];
      if (t.visible && t.effects.ghost < 100 && hitAt(t, this.io.mask(t), x, y)) return t;
    }
    return this.stage;
  }
  click(t) { this.fire("ev_click", () => true, { only: t }); }

  /** 編集の 画面で ブロックを 押した とき。並びなら 走らせ、値なら 答えを 返す */
  runBlock(id, block) {
    const t = this.target(id);
    if (!t) return undefined;
    if (REPORTERS[block.type]) {
      return this.value(block, { target: t, args: [], done: false });
    }
    const running = this.threads.find(th => th.target === t && th.top === block.id && !th.done);
    if (running) { running.done = true; return undefined; }
    const first = HATS.has(block.type) || block.type === "my_def" ? nextOf(block) : block;
    this.spawn(t, block, first);
    return undefined;
  }

  answerWith(text) {
    if (!this.asking) return;
    // 日本語の キーボードの 全角の 数字も 数と して 受ける
    const half = String(text).normalize("NFKC").replace(/[−ー]/g, "-").trim();
    this.answer = /^-?\d*\.?\d+$/.test(half) ? half : String(text).slice(0, TEXT_MAX);
    this.asking.answered = true;
    if (this.asking.target.say && this.asking.target.say.ask) this.asking.target.say = null;
    this.asking = this.askQueue.shift() || null;
    if (this.asking) this.showAsk();
    this.redraw = true;
  }
  showAsk() {
    const { target, text } = this.asking;
    if (!target.isStage && target.visible) target.say = { text, ask: true };
    this.redraw = true;
  }

  get running() { return this.threads.length > 0; }

  /** 1 コマ 進める */
  frame() {
    const start = this.now = this.io.clock();
    this.redraw = false;
    this.fireTimers();
    let active;
    let passes = 0;
    do {
      active = 0;
      for (const th of [...this.threads]) {
        if (th.done) continue;
        if (th.wait) {
          if (!th.wait()) continue;
          th.wait = null;
        }
        const r = th.gen.next();
        if (r.done) th.done = true;
        else if (r.value) th.wait = r.value;
        else active += 1;
      }
      this.threads = this.threads.filter(th => !th.done);
      passes += 1;
    } while (active && !this.redraw && passes < MAX_PASSES && this.io.clock() - start < FRAME_BUDGET_MS);
    return this.redraw;
  }

  /** 「タイマーが … を こえた とき」。こえた 瞬間に 1 回だけ */
  fireTimers() {
    if (!this.live) return;
    for (const t of [...this.targets]) {
      const program = this.programs.get(t.id);
      for (const hat of program ? program.hats : []) {
        if (hat.type !== "ev_timer") continue;
        const over = this.timer() > toNum(this.input(hat, "SEC", { target: t, args: [] }));
        const before = t.asleep.get(hat.id);
        t.asleep.set(hat.id, over);
        if (over && before === false) this.fire("ev_timer", h => h.id === hat.id, { only: t });
      }
    }
  }
  timer() { return Math.max(0, (this.now - this.timerStart) / 1000); }

  kill(t) {
    this.threads.forEach(th => { if (th.target === t) th.done = true; });
    if (this.asking && this.asking.target === t) {
      this.asking = this.askQueue.find(a => a.target !== t) || null;
      this.askQueue = this.askQueue.filter(a => a.target !== t && a !== this.asking);
      if (this.asking) this.showAsk();
    } else {
      this.askQueue = this.askQueue.filter(a => a.target !== t);
    }
    t.gone = true;
    this.redraw = true;
  }

  // --- ブロックを 読む ---

  /** お手本を 見せる とき（slow = 待つ 秒数）。はじめて 動く ブロックの 前で 待って、at に その 番号を 入れる */
  *slowly(top, first, th) {
    yield* this.pause(top);
    return yield* this.stack(first, th);
  }
  *pause(b) {
    this.shown = this.shown || new Set();
    if (this.shown.has(b.id)) return;
    this.shown.add(b.id);
    this.at = b.id;
    const end = this.now + this.slow * 1000;
    yield () => this.now >= end;
  }

  *stack(block, th) {
    for (let b = block; b; b = nextOf(b)) {
      if (disabled(b)) continue;
      if (this.slow) yield* this.pause(b);
      const run = STATEMENTS[b.type];
      if (!run) continue;
      const r = run(this, b, th);
      if (r && typeof r.next === "function") {
        const end = yield* r;
        if (end === STOP) return STOP;
      } else if (r === STOP) return STOP;
      if (th.done) return STOP;
    }
    return undefined;
  }

  /** くり返しの 1 まわりごとに 順番を ゆずる */
  *tick(th) {
    if (th.warp && this.io.clock() - th.warpFrom < WARP_MS) return;
    yield null;
    if (th.warp) th.warpFrom = this.io.clock();
  }

  value(block, th) {
    const fn = !disabled(block) && REPORTERS[block.type];
    return fn ? fn(this, block, th) : "";
  }

  input(block, name, th) {
    const i = block.inputs && block.inputs[name];
    const b = i && (i.block || i.shadow);
    return b ? this.value(b, th) : "";
  }
  num(block, name, th) { return toNum(this.input(block, name, th)); }
  str(block, name, th) { return toStr(this.input(block, name, th)); }
  bool(block, name, th) { return toBool(this.input(block, name, th)); }

  // --- 動き ---

  move(t, x, y) {
    if (t.isStage || !Number.isFinite(x) || !Number.isFinite(y)) return;
    // 舞台の 外へ 出きって しまわない ように、はしを 少し のこす
    const b = boundsOf(t, this.io.mask(t));
    const keep = Math.min(15, (b.right - b.left) / 2, (b.top - b.bottom) / 2);
    const nx = clamp(x, t.x - b.right - HALF_W + keep, t.x - b.left + HALF_W - keep);
    const ny = clamp(y, t.y - b.top - HALF_H + keep, t.y - b.bottom + HALF_H - keep);
    if (t.pen.down) this.io.penLine(t.x, t.y, nx, ny, hsvToHex(t.pen), t.pen.size);
    t.x = tidy(nx);
    t.y = tidy(ny);
    this.redraw = true;
  }

  turnTo(t, d) {
    if (t.isStage) return;
    t.dir = tidy(wrapDir(d));
    this.redraw = true;
  }

  bounce(t) {
    if (t.isStage) return;
    const m = this.io.mask(t);
    const b = boundsOf(t, m);
    const gap = { left: b.left + HALF_W, top: HALF_H - b.top, right: HALF_W - b.right, bottom: b.bottom + HALF_H };
    const edge = Object.keys(gap).reduce((a, k) => (gap[k] < gap[a] ? k : a));
    if (gap[edge] > 0) return;
    let dx = Math.cos(rad(90 - t.dir)), dy = Math.sin(rad(90 - t.dir));
    if (edge === "left") dx = Math.max(0.2, Math.abs(dx));
    if (edge === "right") dx = -Math.max(0.2, Math.abs(dx));
    if (edge === "top") dy = -Math.max(0.2, Math.abs(dy));
    if (edge === "bottom") dy = Math.max(0.2, Math.abs(dy));
    this.turnTo(t, 90 - (Math.atan2(dy, dx) * 180) / Math.PI);
    // 向きが 変わって 形も 変わったので、はみ出した 分だけ もどす
    const c = boundsOf(t, m);
    let x = t.x, y = t.y;
    if (c.left < -HALF_W) x += -HALF_W - c.left; else if (c.right > HALF_W) x -= c.right - HALF_W;
    if (c.bottom < -HALF_H) y += -HALF_H - c.bottom; else if (c.top > HALF_H) y -= c.top - HALF_H;
    this.move(t, x, y);
  }

  /** 「どこかの 場所」「マウスの ポインター」「ほかの スプライト」 */
  place(name) {
    if (name === "_random") {
      return [Math.round(this.io.random() * STAGE_W - HALF_W), Math.round(this.io.random() * STAGE_H - HALF_H)];
    }
    if (name === "_mouse") return [this.mouse.x, this.mouse.y];
    const o = this.target(name);
    return o ? [o.x, o.y] : null;
  }

  *glide(t, place, secs) {
    if (!place || t.isStage) return;
    const [x0, y0] = [t.x, t.y], from = this.now, ms = secs * 1000;
    while (ms > 0 && this.now - from < ms) {
      const p = (this.now - from) / ms;
      this.move(t, x0 + (place[0] - x0) * p, y0 + (place[1] - y0) * p);
      this.redraw = true;
      yield null;
    }
    this.move(t, ...place);
  }

  touching(t, what) {
    if (t.isStage) return false;
    const m = this.io.mask(t);
    if (what === "_edge") {
      const b = boundsOf(t, m);
      return b.left <= -HALF_W || b.right >= HALF_W || b.bottom <= -HALF_H || b.top >= HALF_H;
    }
    if (!t.visible) return false;
    if (what === "_mouse") return hitAt(t, m, this.mouse.x, this.mouse.y);
    return this.targets.some(o => o.id === what && o !== t && o.visible && !o.gone && overlap(t, m, o, this.io.mask(o)));
  }

  setCostume(t, i) {
    const n = t.costumes.length;
    if (!n || !Number.isFinite(i)) return;
    t.costume = ((Math.round(i) % n) + n) % n;
    this.redraw = true;
  }

  setBackdrop(i) {
    this.setCostume(this.stage, i);
    const name = this.stage.costumes[this.stage.costume].id;
    return this.fire("ev_backdrop", hat => field(hat, "BACKDROP") === name);
  }

  clone(id, self) {
    const from = id === "_self" ? self : this.target(id);
    if (!from || from.isStage || this.targets.filter(t => t.isClone).length >= MAX_CLONES) return;
    const c = {
      ...from, isClone: true, gone: false, say: null, asleep: new Map(),
      effects: { ...from.effects }, pen: { ...from.pen },
      locals: new Map([...from.locals].map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])),
    };
    this.targets.splice(this.targets.indexOf(from), 0, c);
    this.redraw = true;
    this.fire("ct_clone_start", () => true, { only: c });
  }

  /** 重なりの 順。舞台は いつも いちばん うしろ */
  layer(t, to) {
    if (t.isStage) return;
    this.targets.splice(this.targets.indexOf(t), 1);
    this.targets.splice(clamp(Math.round(to), 1, this.targets.length), 0, t);
    this.redraw = true;
  }

  setSize(t, v) {
    if (t.isStage || !Number.isFinite(v)) return;
    t.size = clamp(v, 5, 500);
    this.redraw = true;
  }
  effect(t, name, v) {
    if (!Number.isFinite(v)) return;
    t.effects[name] = name === "ghost" ? clamp(v, 0, 100) : name === "bright" ? clamp(v, -100, 100) : v;
    this.redraw = true;
  }
  say(t, text, think) {
    if (t.isStage) return;
    t.say = text === "" ? null : { text: text.slice(0, 300), think };
    this.redraw = true;
  }
}

// --- 小さな 道具 ---------------------------------------------------------------

const nextOf = b => b.next && b.next.block;
const field = (b, name) => b.fields && b.fields[name];
const sub = (b, name) => b.inputs && b.inputs[name] && b.inputs[name].block;
const disabled = b => b.enabled === false || (b.disabledReasons && b.disabledReasons.length > 0);

/** リストの 何番目か。「最後」「どれか」の ことばでも よい。はずれは -1 */
function listIndex(vm, list, v, extra = 0) {
  const n = list.length + extra;
  const w = toStr(v).toLowerCase();
  if (w === "last" || w === "最後") return n - 1;
  if (w === "random" || w === "any" || w === "どれか") return n ? Math.floor(vm.io.random() * n) : -1;
  const i = Math.floor(toNum(v));
  return i >= 1 && i <= n ? i - 1 : -1;
}

/** ことばの 長さの 上限。倍に し続けても 止まらない ように */
const TEXT_MAX = 10000;
function joined(list) {
  let out = "";
  for (const v of list) { if (out.length > TEXT_MAX) break; out += (out ? " " : "") + toStr(v); }
  return out.slice(0, TEXT_MAX);
}
export const HATS = new Set(["ev_flag", "ev_key", "ev_click", "ev_backdrop", "ev_timer", "ev_receive", "ct_clone_start"]);

// --- 並べる ブロック -------------------------------------------------------------

export const STATEMENTS = {
  // 動き
  mo_move(vm, b, th) {
    const t = th.target, n = vm.num(b, "STEPS", th), a = rad(90 - t.dir);
    vm.move(t, t.x + n * Math.cos(a), t.y + n * Math.sin(a));
  },
  mo_right(vm, b, th) { vm.turnTo(th.target, th.target.dir + vm.num(b, "DEG", th)); },
  mo_left(vm, b, th) { vm.turnTo(th.target, th.target.dir - vm.num(b, "DEG", th)); },
  mo_goto(vm, b, th) { const p = vm.place(field(b, "TO")); if (p) vm.move(th.target, ...p); },
  mo_gotoxy(vm, b, th) { vm.move(th.target, vm.num(b, "X", th), vm.num(b, "Y", th)); },
  mo_glide(vm, b, th) { return vm.glide(th.target, vm.place(field(b, "TO")), vm.num(b, "SEC", th)); },
  mo_glidexy(vm, b, th) { return vm.glide(th.target, [vm.num(b, "X", th), vm.num(b, "Y", th)], vm.num(b, "SEC", th)); },
  mo_point(vm, b, th) { vm.turnTo(th.target, vm.num(b, "DEG", th)); },
  mo_towards(vm, b, th) {
    const t = th.target, p = vm.place(field(b, "TO"));
    if (field(b, "TO") === "_random") vm.turnTo(t, Math.round(vm.io.random() * 360) - 180);
    else if (p && (p[0] !== t.x || p[1] !== t.y)) vm.turnTo(t, 90 - (Math.atan2(p[1] - t.y, p[0] - t.x) * 180) / Math.PI);
  },
  mo_changex(vm, b, th) { vm.move(th.target, th.target.x + vm.num(b, "N", th), th.target.y); },
  mo_setx(vm, b, th) { vm.move(th.target, vm.num(b, "N", th), th.target.y); },
  mo_changey(vm, b, th) { vm.move(th.target, th.target.x, th.target.y + vm.num(b, "N", th)); },
  mo_sety(vm, b, th) { vm.move(th.target, th.target.x, vm.num(b, "N", th)); },
  mo_bounce(vm, b, th) { vm.bounce(th.target); },
  mo_rot(vm, b, th) { th.target.rot = field(b, "STYLE"); vm.redraw = true; },

  // 見た目
  *lo_sayfor(vm, b, th) { yield* sayFor(vm, b, th, false); },
  lo_say(vm, b, th) { vm.say(th.target, vm.str(b, "TEXT", th), false); },
  *lo_thinkfor(vm, b, th) { yield* sayFor(vm, b, th, true); },
  lo_think(vm, b, th) { vm.say(th.target, vm.str(b, "TEXT", th), true); },
  lo_costume(vm, b, th) { switchTo(vm, th.target, field(b, "COSTUME")); },
  lo_costume_num(vm, b, th) { vm.setCostume(th.target, vm.num(b, "N", th) - 1); },
  lo_next(vm, b, th) { vm.setCostume(th.target, th.target.costume + 1); },
  lo_backdrop(vm, b) { const i = vm.stage.costumes.findIndex(c => c.id === field(b, "BACKDROP")); if (i >= 0) vm.setBackdrop(i); },
  lo_nextbackdrop(vm) { vm.setBackdrop(vm.stage.costume + 1); },
  lo_changesize(vm, b, th) { vm.setSize(th.target, th.target.size + vm.num(b, "N", th)); },
  lo_setsize(vm, b, th) { vm.setSize(th.target, vm.num(b, "N", th)); },
  lo_changeeffect(vm, b, th) { const e = field(b, "EFFECT"); vm.effect(th.target, e, th.target.effects[e] + vm.num(b, "N", th)); },
  lo_seteffect(vm, b, th) { vm.effect(th.target, field(b, "EFFECT"), vm.num(b, "N", th)); },
  lo_cleareffects(vm, b, th) { th.target.effects = { color: 0, ghost: 0, bright: 0 }; vm.redraw = true; },
  lo_show(vm, b, th) { if (!th.target.isStage) th.target.visible = true; vm.redraw = true; },
  lo_hide(vm, b, th) { if (!th.target.isStage) th.target.visible = false; vm.redraw = true; },
  lo_layer(vm, b, th) { vm.layer(th.target, field(b, "WHERE") === "front" ? Infinity : 1); },
  lo_layerby(vm, b, th) {
    const n = vm.num(b, "N", th);
    vm.layer(th.target, vm.targets.indexOf(th.target) + (field(b, "WAY") === "forward" ? n : -n));
  },

  // 音
  so_start(vm, b, th) { vm.io.playSound(field(b, "SOUND"), th.target.volume, th.target); },
  *so_play(vm, b, th) {
    const end = vm.now + vm.io.playSound(field(b, "SOUND"), th.target.volume, th.target) * 1000;
    yield () => vm.now >= end;
  },
  *so_note(vm, b, th) {
    const secs = clamp(vm.num(b, "BEATS", th), 0, 100) * (60 / vm.tempo);
    const end = vm.now + secs * 1000;
    vm.io.playNote(clamp(vm.num(b, "NOTE", th), 0, 127), secs, th.target.volume, th.target);
    yield () => vm.now >= end;
  },
  *so_rest(vm, b, th) {
    const end = vm.now + clamp(vm.num(b, "BEATS", th), 0, 100) * (60 / vm.tempo) * 1000;
    yield () => vm.now >= end;
  },
  so_stop(vm) { vm.io.stopSounds(); },
  so_changevol(vm, b, th) { th.target.volume = clamp(th.target.volume + vm.num(b, "N", th), 0, 100); vm.io.setVolume(th.target); },
  so_setvol(vm, b, th) { th.target.volume = clamp(vm.num(b, "N", th), 0, 100); vm.io.setVolume(th.target); },
  so_tempo(vm, b, th) { vm.tempo = clamp(vm.num(b, "N", th), 20, 500); },

  // イベント
  ev_send(vm, b) { send(vm, field(b, "MSG")); },
  *ev_sendwait(vm, b) {
    const started = send(vm, field(b, "MSG"));
    yield () => started.every(th => th.done);
  },

  // 制御
  *ct_wait(vm, b, th) {
    const end = vm.now + vm.num(b, "SEC", th) * 1000;
    vm.redraw = true; // 0 秒でも 1 コマは 待つ
    yield () => vm.now >= end;
  },
  *ct_repeat(vm, b, th) {
    const n = Math.round(vm.num(b, "TIMES", th));
    for (let i = 0; i < n; i += 1) {
      if ((yield* vm.stack(sub(b, "DO"), th)) === STOP) return STOP;
      yield* vm.tick(th);
    }
    return undefined;
  },
  *ct_forever(vm, b, th) {
    for (;;) {
      if ((yield* vm.stack(sub(b, "DO"), th)) === STOP) return STOP;
      yield* vm.tick(th);
    }
  },
  ct_if(vm, b, th) { return vm.bool(b, "COND", th) ? vm.stack(sub(b, "DO"), th) : undefined; },
  ct_ifelse(vm, b, th) { return vm.stack(sub(b, vm.bool(b, "COND", th) ? "DO" : "ELSE"), th); },
  *ct_waituntil(vm, b, th) { while (!vm.bool(b, "COND", th)) yield null; },
  *ct_until(vm, b, th) {
    while (!vm.bool(b, "COND", th)) {
      if ((yield* vm.stack(sub(b, "DO"), th)) === STOP) return STOP;
      yield* vm.tick(th);
    }
    return undefined;
  },
  ct_stop(vm, b, th) {
    const what = field(b, "WHAT");
    if (what === "all") { vm.stopAll(); return STOP; }
    if (what === "this") return STOP;
    vm.threads.forEach(o => { if (o !== th && o.target === th.target) o.done = true; });
    return undefined;
  },
  ct_clone(vm, b, th) { vm.clone(field(b, "WHO"), th.target); },
  ct_delete(vm, b, th) {
    if (!th.target.isClone) return undefined;
    vm.kill(th.target);
    vm.targets = vm.targets.filter(t => t !== th.target);
    return STOP;
  },

  // 調べる
  *se_ask(vm, b, th) {
    const q = { target: th.target, text: vm.str(b, "TEXT", th), answered: false };
    if (vm.asking) vm.askQueue.push(q);
    else { vm.asking = q; vm.showAsk(); }
    yield () => q.answered;
  },
  se_resettimer(vm) { vm.timerStart = vm.now; },

  // 変数と リスト
  va_set(vm, b, th) { vm.setVar(th.target, field(b, "VAR"), vm.input(b, "VALUE", th)); },
  va_change(vm, b, th) {
    const id = field(b, "VAR");
    vm.setVar(th.target, id, toNum(toStr(toNum(vm.getVar(th.target, id)) + vm.num(b, "VALUE", th))));
  },
  va_show(vm, b) { showVar(vm, field(b, "VAR"), true); },
  va_hide(vm, b) { showVar(vm, field(b, "VAR"), false); },
  li_add(vm, b, th) {
    const list = vm.listOf(th.target, field(b, "LIST"));
    if (list.length < MAX_LIST) list.push(vm.input(b, "ITEM", th));
    vm.redraw = true;
  },
  li_delete(vm, b, th) {
    const list = vm.listOf(th.target, field(b, "LIST"));
    const i = listIndex(vm, list, vm.input(b, "INDEX", th));
    if (i >= 0) list.splice(i, 1);
    vm.redraw = true;
  },
  li_clear(vm, b, th) { vm.listOf(th.target, field(b, "LIST")).length = 0; vm.redraw = true; },
  li_insert(vm, b, th) {
    const list = vm.listOf(th.target, field(b, "LIST"));
    const i = listIndex(vm, list, vm.input(b, "INDEX", th), 1);
    if (i >= 0 && list.length < MAX_LIST) list.splice(i, 0, vm.input(b, "ITEM", th));
    vm.redraw = true;
  },
  li_replace(vm, b, th) {
    const list = vm.listOf(th.target, field(b, "LIST"));
    const i = listIndex(vm, list, vm.input(b, "INDEX", th));
    if (i >= 0) list[i] = vm.input(b, "ITEM", th);
    vm.redraw = true;
  },
  li_show(vm, b) { showVar(vm, field(b, "LIST"), true); },
  li_hide(vm, b) { showVar(vm, field(b, "LIST"), false); },

  // 自分で 作る ブロック
  *my_call(vm, b, th) {
    const def = vm.programs.get(th.target.id).defs.get(b.extraState.id);
    if (!def || th.depth >= MAX_DEPTH) return undefined;
    const args = {};
    (b.extraState.params || []).forEach((name, i) => { args[name] = vm.input(b, "ARG" + i, th); });
    th.args.push(args);
    th.depth += 1;
    const warp = !!def.extraState.warp;
    if (warp) { th.warp += 1; if (th.warp === 1) th.warpFrom = vm.io.clock(); }
    // 自分を 呼ぶ ブロックは 1 回ごとに ゆずる（終わらない ときに 画面が 止まらない）
    if (th.depth > 1) yield* vm.tick(th);
    yield* vm.stack(nextOf(def), th);
    if (warp) th.warp -= 1;
    th.depth -= 1;
    th.args.pop();
    return th.done ? STOP : undefined; // 中の「この スクリプトを 止める」は、この ブロックだけを 終える
  },

  // ペン
  pe_clear(vm) { vm.io.penClear(); vm.redraw = true; },
  pe_stamp(vm, b, th) { if (!th.target.isStage) vm.io.stamp(th.target); vm.redraw = true; },
  pe_down(vm, b, { target: t }) {
    if (t.isStage) return;
    t.pen.down = true;
    vm.io.penLine(t.x, t.y, t.x, t.y, hsvToHex(t.pen), t.pen.size);
    vm.redraw = true;
  },
  pe_up(vm, b, th) { th.target.pen.down = false; },
  pe_color(vm, b, th) { Object.assign(th.target.pen, hexToHsv(field(b, "COLOR"))); },
  pe_changecolor(vm, b, th) {
    const p = th.target.pen;
    p.h = (((p.h + vm.num(b, "N", th)) % 100) + 100) % 100;
    // 黒や 白は 色みが 無いので、変えても 見えない。はっきりした 色から 始める
    if (p.s < 0.2 || p.v < 0.2) { p.s = 1; p.v = 1; }
  },
  pe_size(vm, b, th) { th.target.pen.size = clamp(vm.num(b, "N", th), 1, 200); },
  pe_changesize(vm, b, th) { th.target.pen.size = clamp(th.target.pen.size + vm.num(b, "N", th), 1, 200); },
};

function* sayFor(vm, b, th, think) {
  const t = th.target;
  vm.say(t, vm.str(b, "TEXT", th), think);
  const mine = t.say, end = vm.now + vm.num(b, "SEC", th) * 1000;
  yield () => vm.now >= end;
  if (t.say === mine) { t.say = null; vm.redraw = true; }
}

function switchTo(vm, t, id) {
  const i = t.costumes.findIndex(c => c.id === id);
  if (i >= 0) vm.setCostume(t, i);
}

const send = (vm, msg) => vm.fire("ev_receive", hat => field(hat, "MSG") === msg);

function showVar(vm, id, on) {
  const info = vm.varInfo.get(id);
  if (info) info.show = on;
  vm.redraw = true;
}

// --- 値の ブロック --------------------------------------------------------------

export const REPORTERS = {
  // 打ちこむ ところ
  in_num: (vm, b) => { const v = field(b, "V"); return v === "" || v === undefined ? "" : isNumeric(v) ? toNum(v) : v; },
  in_text: (vm, b) => String(field(b, "V") ?? ""),
  in_note: (vm, b) => toNum(field(b, "V")),

  mo_x: (vm, b, th) => tidy(th.target.x),
  mo_y: (vm, b, th) => tidy(th.target.y),
  mo_dir: (vm, b, th) => tidy(th.target.dir),
  lo_costumeno: (vm, b, th) => th.target.costume + 1,
  lo_backdropno: vm => vm.stage.costume + 1,
  lo_size: (vm, b, th) => Math.round(th.target.size),
  so_vol: (vm, b, th) => th.target.volume,

  se_touching: (vm, b, th) => vm.touching(th.target, field(b, "WHAT")),
  se_touchcolor: (vm, b, th) => !th.target.isStage && vm.io.touchingColor(th.target, field(b, "COLOR")),
  se_distance: (vm, b, th) => {
    const p = vm.place(field(b, "TO"));
    return p ? tidy(Math.hypot(p[0] - th.target.x, p[1] - th.target.y)) : 0;
  },
  se_answer: vm => vm.answer,
  se_key: (vm, b) => (field(b, "KEY") === "any" ? vm.keys.size > 0 : vm.keys.has(field(b, "KEY"))),
  se_mousedown: vm => vm.mouse.down,
  se_mousex: vm => Math.round(vm.mouse.x),
  se_mousey: vm => Math.round(vm.mouse.y),
  se_timer: vm => Math.round(vm.timer() * 1000) / 1000,
  se_of: (vm, b) => {
    const t = vm.target(field(b, "WHO"));
    if (!t) return 0;
    return { x: t.x, y: t.y, dir: t.dir, costume: t.costume + 1, size: t.size, volume: t.volume }[field(b, "WHAT")];
  },
  se_now: (vm, b) => {
    const d = vm.io.date();
    return {
      year: d.getFullYear(), month: d.getMonth() + 1, date: d.getDate(), day: d.getDay() + 1,
      hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(),
    }[field(b, "WHAT")];
  },

  op_add: (vm, b, th) => vm.num(b, "A", th) + vm.num(b, "B", th),
  op_sub: (vm, b, th) => vm.num(b, "A", th) - vm.num(b, "B", th),
  op_mul: (vm, b, th) => vm.num(b, "A", th) * vm.num(b, "B", th),
  op_div: (vm, b, th) => vm.num(b, "A", th) / vm.num(b, "B", th),
  op_random: (vm, b, th) => {
    const a = vm.input(b, "A", th), c = vm.input(b, "B", th);
    const lo = Math.min(toNum(a), toNum(c)), hi = Math.max(toNum(a), toNum(c));
    // どちらかが 小数なら 小数で 出す
    if ([a, c].some(v => toStr(v).includes("."))) return lo + vm.io.random() * (hi - lo);
    return lo + Math.floor(vm.io.random() * (hi - lo + 1));
  },
  op_gt: (vm, b, th) => compare(vm.input(b, "A", th), vm.input(b, "B", th)) > 0,
  op_lt: (vm, b, th) => compare(vm.input(b, "A", th), vm.input(b, "B", th)) < 0,
  op_eq: (vm, b, th) => compare(vm.input(b, "A", th), vm.input(b, "B", th)) === 0,
  op_and: (vm, b, th) => vm.bool(b, "A", th) && vm.bool(b, "B", th),
  op_or: (vm, b, th) => vm.bool(b, "A", th) || vm.bool(b, "B", th),
  op_not: (vm, b, th) => !vm.bool(b, "A", th),
  op_join: (vm, b, th) => (vm.str(b, "A", th) + vm.str(b, "B", th)).slice(0, TEXT_MAX),
  op_letter: (vm, b, th) => [...vm.str(b, "TEXT", th)][Math.floor(vm.num(b, "N", th)) - 1] || "",
  op_length: (vm, b, th) => [...vm.str(b, "TEXT", th)].length,
  op_contains: (vm, b, th) => vm.str(b, "A", th).toLowerCase().includes(vm.str(b, "B", th).toLowerCase()),
  op_mod: (vm, b, th) => {
    const a = vm.num(b, "A", th), n = vm.num(b, "B", th);
    return a - n * Math.floor(a / n);
  },
  op_round: (vm, b, th) => Math.round(vm.num(b, "A", th)),
  op_math: (vm, b, th) => mathOp(field(b, "FN"), vm.num(b, "A", th)),

  va_get: (vm, b, th) => {
    const v = vm.getVar(th.target, field(b, "VAR"));
    return Array.isArray(v) ? joined(v) : v;
  },
  li_get: (vm, b, th) => joined(vm.listOf(th.target, field(b, "LIST"))),
  li_item: (vm, b, th) => {
    const list = vm.listOf(th.target, field(b, "LIST"));
    const i = listIndex(vm, list, vm.input(b, "INDEX", th));
    return i >= 0 ? list[i] : "";
  },
  li_index: (vm, b, th) => {
    const want = vm.input(b, "ITEM", th);
    return vm.listOf(th.target, field(b, "LIST")).findIndex(v => compare(v, want) === 0) + 1;
  },
  li_length: (vm, b, th) => vm.listOf(th.target, field(b, "LIST")).length,
  li_contains: (vm, b, th) => {
    const want = vm.input(b, "ITEM", th);
    return vm.listOf(th.target, field(b, "LIST")).some(v => compare(v, want) === 0);
  },

  my_arg: (vm, b, th) => {
    const args = th.args[th.args.length - 1];
    const v = args && args[field(b, "NAME")];
    return v === undefined ? "" : v;
  },
};
