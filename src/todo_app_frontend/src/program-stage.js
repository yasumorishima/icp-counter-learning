/**
 * プログラミングの 舞台。絵・ふきだし・変数の 札・ペンを canvas に 描き、当たりの 形と 音を エンジンに わたす。
 */
import { STAGE_H, STAGE_W, boundsOf, hitAt, toStr } from "./program-vm.mjs";
import { SOUNDS, artOf, soundLength } from "./program-art.mjs";
import { soundOn } from "./effects";

/** 自分で 描いた 絵は、舞台の 2 倍の 細かさで 持つ */
export const PNG_SCALE = 2;
const PEN_SCALE = 2;
const TOUCH_COLOR_NEAR = 24;

const canvasOf = (w, h, read) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d", read ? { willReadFrequently: true } : undefined) };
};

// --- 絵の 置き場 -----------------------------------------------------------

const pictures = new Map();
const waiting = new Set();

export const srcOf = costume => costume.png || "data:image/svg+xml," + encodeURIComponent(artOf(costume.art).svg);

/** 絵と、色の 付いて いる 所の 形。まだ 読めて いなければ 大きさだけ */
export function pictureOf(costume) {
  const key = costume.png || costume.art;
  let p = pictures.get(key);
  if (p) return p;
  const size = costume.png ? { w: 100, h: 100 } : artOf(costume.art);
  p = { img: new Image(), ready: false, mask: { w: size.w, h: size.h, l: 0, t: 0, r: size.w, b: size.h, alpha: null }, tinted: new Map() };
  pictures.set(key, p);
  p.done = new Promise(resolve => {
    p.img.onload = () => {
      if (costume.png) { p.mask.w = Math.round(p.img.naturalWidth / PNG_SCALE); p.mask.h = Math.round(p.img.naturalHeight / PNG_SCALE); }
      p.mask = shapeOf(p.img, p.mask.w, p.mask.h);
      p.ready = true;
      waiting.forEach(fn => fn());
      resolve(p);
    };
    p.img.onerror = () => resolve(p);
  });
  p.img.src = srcOf(costume);
  return p;
}
export const onPicture = fn => waiting.add(fn);

function shapeOf(img, w, h) {
  const { g } = canvasOf(w, h, true);
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const alpha = new Uint8Array(w * h);
  let l = w, r = 0, t = h, b = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const a = alpha[y * w + x] = d[(y * w + x) * 4 + 3];
      if (a > 40) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
    }
  }
  if (l > r) { l = 0; t = 0; r = w; b = h; } // 何も 描いて いない 絵
  return { w, h, l, t, r, b, alpha };
}

/** 色と 明るさの 効果。Safari は canvas の filter を 知らないので、点を 自分で 塗りかえる */
function tinted(p, effects) {
  const hue = Math.round((((effects.color % 200) + 200) % 200) / 5) * 5, bright = Math.round(effects.bright / 5) * 5;
  if (!hue && !bright) return p.img;
  const key = hue + "/" + bright;
  let c = p.tinted.get(key);
  if (c) return c;
  const made = canvasOf(p.mask.w * 2, p.mask.h * 2, true);
  made.g.drawImage(p.img, 0, 0, made.c.width, made.c.height);
  const image = made.g.getImageData(0, 0, made.c.width, made.c.height), d = image.data;
  const a = (hue / 200) * Math.PI * 2, co = Math.cos(a), si = Math.sin(a), up = (bright / 100) * 255;
  // 明るさを 保って 色みだけ 回す
  const m = [
    0.213 + co * 0.787 - si * 0.213, 0.715 - co * 0.715 - si * 0.715, 0.072 - co * 0.072 + si * 0.928,
    0.213 - co * 0.213 + si * 0.143, 0.715 + co * 0.285 + si * 0.140, 0.072 - co * 0.072 - si * 0.283,
    0.213 - co * 0.213 - si * 0.787, 0.715 - co * 0.715 + si * 0.715, 0.072 + co * 0.928 + si * 0.072,
  ];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    for (let k = 0; k < 3; k += 1) d[i + k] = m[k * 3] * r + m[k * 3 + 1] * g + m[k * 3 + 2] * b + up;
  }
  made.g.putImageData(image, 0, 0);
  if (p.tinted.size > 60) p.tinted.clear();
  p.tinted.set(key, made.c);
  return made.c;
}

// --- 描く -------------------------------------------------------------------

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.pen = canvasOf(STAGE_W * PEN_SCALE, STAGE_H * PEN_SCALE);
    this.pen.g.lineCap = "round";
    this.pen.g.lineJoin = "round";
    this.probe = canvasOf(STAGE_W, STAGE_H, true);
    this.vm = null;
    this.font = "sans-serif";
    this.zoom = 1;
  }

  resize() {
    const w = this.canvas.clientWidth;
    if (!w) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round((w * dpr * STAGE_H) / STAGE_W);
    this.font = getComputedStyle(document.body).fontFamily;
    this.zoom = Math.max(1, Math.min(1.9, 330 / w)); // 小さい 舞台では、字だけ 大きく かく
  }

  /** エンジンが 使う 道具 */
  io(audio) {
    return {
      clock: () => performance.now(),
      mask: t => pictureOf(t.costumes[t.costume]).mask,
      touchingColor: (t, color) => this.touchingColor(t, color),
      penLine: (x1, y1, x2, y2, color, size) => {
        const { g } = this.pen;
        g.strokeStyle = color;
        g.lineWidth = size * PEN_SCALE;
        g.beginPath();
        g.moveTo((x1 + STAGE_W / 2) * PEN_SCALE, (STAGE_H / 2 - y1) * PEN_SCALE);
        g.lineTo((x2 + STAGE_W / 2) * PEN_SCALE, (STAGE_H / 2 - y2) * PEN_SCALE + 0.01);
        g.stroke();
      },
      penClear: () => this.pen.g.clearRect(0, 0, this.pen.c.width, this.pen.c.height),
      stamp: t => { const { g } = this.pen; g.save(); g.scale(PEN_SCALE, PEN_SCALE); this.drawTarget(g, t); g.restore(); },
      playSound: (id, vol, t) => audio.play(id, vol, t.id), playNote: (n, secs, vol, t) => audio.note(n, secs, vol, t.id),
      stopSounds: () => audio.stop(), setVolume: t => audio.volume(t.id, t.volume),
    };
  }

  drawTarget(g, t) {
    const p = pictureOf(t.costumes[t.costume]);
    if (!p.ready) return;
    const { w, h } = p.mask, s = t.size / 100;
    g.save();
    if (t.isStage) {
      g.translate(STAGE_W / 2, STAGE_H / 2);
      const k = Math.max(STAGE_W / w, STAGE_H / h);
      g.scale(k, k);
    } else {
      g.translate(t.x + STAGE_W / 2, STAGE_H / 2 - t.y);
      if (t.rot === "all") g.rotate(((t.dir - 90) * Math.PI) / 180);
      g.scale(t.rot === "flip" && t.dir < 0 ? -s : s, s);
    }
    g.globalAlpha = 1 - t.effects.ghost / 100;
    g.drawImage(tinted(p, t.effects), -w / 2, -h / 2, w, h);
    g.restore();
  }

  scene(g, skip) {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, STAGE_W, STAGE_H);
    for (const t of this.vm.targets) {
      if (t !== skip && (t.visible || t.isStage)) this.drawTarget(g, t);
      if (t.isStage) g.drawImage(this.pen.c, 0, 0, STAGE_W, STAGE_H);
    }
  }

  render() {
    const { g, canvas, vm } = this;
    if (!vm || !canvas.width) return;
    const k = canvas.width / STAGE_W;
    g.setTransform(k, 0, 0, k, 0, 0);
    this.scene(g, null);
    this.drawMonitors(g);
    for (const t of vm.targets) if (t.say && t.visible) this.drawSay(g, t);
  }

  drawMonitors(g) {
    let y = 8;
    g.save();
    g.scale(this.zoom, this.zoom);
    g.textBaseline = "middle";
    g.textAlign = "left";
    for (const v of this.vm.project.vars) {
      if (!v.show) continue;
      const owner = v.sprite ? this.vm.target(v.sprite) : null;
      const value = owner ? owner.locals.get(v.id) : this.vm.globals.get(v.id);
      const rows = Array.isArray(value) ? value.slice(0, 8).map((x, i) => `${i + 1}  ${toStr(x).slice(0, 16)}`) : null;
      g.font = "700 13px " + this.font;
      const name = v.name.slice(0, 16), nw = g.measureText(name).width;
      const text = rows ? `(${value.length})` : toStr(value ?? "").slice(0, 20);
      const vw = Math.max(34, g.measureText(text).width + 14);
      const w = rows ? Math.max(nw + vw + 22, ...rows.map(r => g.measureText(r).width + 20)) : nw + vw + 22;
      const h = 26 + (rows ? rows.length * 18 + (rows.length ? 6 : 0) : 0);
      box(g, 8, y, w, h, 7, "rgba(255,255,255,.93)", "#94a3b8");
      g.fillStyle = "#26324a";
      g.fillText(name, 16, y + 13.5);
      box(g, 16 + nw + 6, y + 4, vw, 18, 5, "#c2500e");
      g.fillStyle = "#fff";
      g.fillText(text, 16 + nw + 6 + (vw - g.measureText(text).width) / 2, y + 13.5);
      g.fillStyle = "#26324a";
      if (rows) rows.forEach((r, i) => g.fillText(r, 16, y + 36 + i * 18));
      y += h + 5;
    }
    g.restore();
  }

  drawSay(g, t) {
    const z = this.zoom;
    g.font = `600 ${14 * z}px ${this.font}`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    const lines = [];
    let line = "";
    for (const ch of [...t.say.text]) {
      if (ch === "\n" || (line && g.measureText(line + ch).width > 170 * Math.min(z, 1.6))) { lines.push(line); line = ch === "\n" ? "" : ch; } else line += ch;
    }
    lines.push(line);
    const shown = lines.slice(0, 8);
    const w = Math.max(40, ...shown.map(x => g.measureText(x).width)) + 24, h = shown.length * 19 * z + 16;
    const b = boundsOf(t, pictureOf(t.costumes[t.costume]).mask);
    const right = b.right + STAGE_W / 2 + w < STAGE_W - 4;
    const x = Math.max(4, Math.min(STAGE_W - w - 4, right ? b.right + STAGE_W / 2 - 6 : b.left + STAGE_W / 2 - w + 6));
    const y = Math.max(4, Math.min(STAGE_H - h - 16, STAGE_H / 2 - b.top - h - 6));
    box(g, x, y, w, h, 14, "#fff", "#94a3b8");
    const tx = right ? x + 16 : x + w - 16, way = right ? -1 : 1;
    g.fillStyle = "#fff";
    g.strokeStyle = "#94a3b8";
    if (t.say.think) {
      [[0, 7, 5], [way * 9, 15, 3]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(tx + dx, y + h + dy, r, 0, 7); g.fill(); g.stroke(); });
    } else {
      g.beginPath();
      g.moveTo(tx, y + h - 1);
      g.lineTo(tx + way * 10, y + h + 11);
      g.lineTo(tx - way * 14, y + h - 1);
      g.fill();
      g.beginPath();
      g.moveTo(tx, y + h);
      g.lineTo(tx + way * 10, y + h + 11);
      g.lineTo(tx - way * 14, y + h);
      g.stroke();
    }
    g.fillStyle = "#26324a";
    shown.forEach((s, i) => g.fillText(s, x + 12, y + 8 + (i + 0.5) * 19 * z));
  }

  /** その 絵の 下に、その 色が あるか */
  touchingColor(t, color) {
    const m = pictureOf(t.costumes[t.costume]).mask, b = boundsOf(t, m);
    const x0 = Math.max(0, Math.floor(b.left + STAGE_W / 2)), x1 = Math.min(STAGE_W, Math.ceil(b.right + STAGE_W / 2));
    const y0 = Math.max(0, Math.floor(STAGE_H / 2 - b.top)), y1 = Math.min(STAGE_H, Math.ceil(STAGE_H / 2 - b.bottom));
    if (x1 <= x0 || y1 <= y0) return false;
    this.scene(this.probe.g, t);
    const d = this.probe.g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const n = parseInt(color.slice(1), 16), want = [n >> 16, (n >> 8) & 255, n & 255];
    for (let y = y0, i = 0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1, i += 4) {
        if (Math.abs(d[i] - want[0]) < TOUCH_COLOR_NEAR && Math.abs(d[i + 1] - want[1]) < TOUCH_COLOR_NEAR
          && Math.abs(d[i + 2] - want[2]) < TOUCH_COLOR_NEAR && hitAt(t, m, x + 0.5 - STAGE_W / 2, STAGE_H / 2 - y - 0.5)) return true;
      }
    }
    return false;
  }
}

function box(g, x, y, w, h, r, fill, line) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (line) { g.strokeStyle = line; g.lineWidth = 1.5; g.stroke(); }
}

// --- 音 ---------------------------------------------------------------------

export class Audio {
  constructor() {
    this.ctx = null;
    this.live = new Set();
    this.gains = new Map();
    this.noise = null;
  }

  /** 音は、画面を 押した あとで ないと 出せない 決まり。押された ときに 呼ぶ */
  wake() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    if (!this.ctx) this.ctx = new Ctor();
    if (this.ctx.state === "suspended") this.ctx.resume();
  }
  ready() { return soundOn() && this.ctx && this.ctx.state !== "closed" ? this.ctx : null; }

  out(id, vol) {
    let g = this.gains.get(id);
    if (!g) {
      g = this.ctx.createGain();
      g.connect(this.ctx.destination);
      this.gains.set(id, g);
    }
    g.gain.value = (vol / 100) ** 2;
    return g;
  }
  volume(id, vol) { if (this.ctx) this.out(id, vol); }

  voice(from, to, when, secs, type, loud, out) {
    const { ctx } = this;
    if (this.live.size > 60) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(loud, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + secs);
    let node;
    if (type === "noise") {
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      }
      node = ctx.createBufferSource();
      node.buffer = this.noise;
    } else {
      node = ctx.createOscillator();
      node.type = type;
      node.frequency.setValueAtTime(from, when);
      if (to !== from) node.frequency.exponentialRampToValueAtTime(to, when + secs);
    }
    node.connect(gain).connect(out);
    node.start(when);
    node.stop(when + secs + 0.02);
    this.live.add(node);
    node.onended = () => { this.live.delete(node); gain.disconnect(); };
  }

  /** 鳴らして、長さ（秒）を 返す。音を 切って いても 長さは 同じ（動きが 変わらない ように） */
  play(id, vol, owner) {
    const ctx = this.ready();
    if (ctx) {
      const out = this.out(owner, vol);
      for (const [from, to, at, secs, type, loud] of SOUNDS[id] || []) this.voice(from, to, ctx.currentTime + at, secs, type, loud, out);
    }
    return SOUNDS[id] ? soundLength(id) : 0;
  }
  note(n, secs, vol, owner) {
    const ctx = this.ready();
    if (!ctx || !secs) return;
    const f = 440 * 2 ** ((n - 69) / 12);
    this.voice(f, f, ctx.currentTime, Math.max(0.08, secs), "triangle", 0.45, this.out(owner, vol));
  }
  stop() {
    this.live.forEach(n => { try { n.stop(); } catch (error) { /* もう 終わって いる */ } });
    this.live.clear();
  }
}
