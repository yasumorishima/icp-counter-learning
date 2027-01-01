/**
 * 立体の 画面。形を 回す・展開図に ひらく・1cm の 積み木で 体積を 数える。
 *
 * 計算と 描く 順番は solid-math に まかせ、ここは 指の 動きと 絵だけを 持つ。
 * 動きが あった ときだけ 描く（出しっぱなしでも 電池を 使わない）。記録は 残さない。
 */
import {
  SOLIDS, cubeFaces, foldNet, frameEdges, makeView, nearness, normalOf, outlineCurve, project, sortFaces,
} from "./solid-math.mjs";
import { t, tm } from "./i18n";
import { setRuby } from "./ruby";

const $ = id => document.getElementById(id);

const SHAPES = ["cube", "cuboid", "prism", "cylinder"];
const FACTS = { cube: "so_factCube", cuboid: "so_factCuboid", prism: "so_factPrism", cylinder: "so_factCylinder" };
/** 組み立てた 形を 見る 向きと、展開図を ま上から 見る 向き */
const HOME = { yaw: -28, pitch: 26 };
/** 三角柱は -28 度だと 横の 面が 線に つぶれて 板に 見える */
const PRISM_HOME = { yaw: -16, pitch: 26 };
const NET_VIEW = { yaw: 0, pitch: 84 };
/** 面の 色。向かい合う 面が 同じ 色に なる */
const COLORS = [[251, 191, 36], [56, 189, 248], [244, 114, 182]];
const CUBE_COLORS = [[56, 189, 248], [251, 191, 36]];
const OPEN_MS = 1100;

const state = {
  mode: "shape", shape: "cube", open: 0,
  // ボタンを 押すと 向かう ほうの 反対。動いて いる 途中でも ボタンの ことばは これで 決める
  target: 0,
  depth: 3, width: 4, height: 2, put: 12,
  yaw: HOME.yaw, pitch: HOME.pitch,
};

let canvas = null;
let ctx = null;
let raf = 0;
let anim = 0;
let active = false;
let drag = null;

const total = () => state.depth * state.width * state.height;
const home = () => (state.mode === "shape" && state.shape === "prism" ? PRISM_HOME : HOME);
const clampPitch = v => Math.max(-89, Math.min(89, v));

function invalidate() {
  if (!active || raf) return;
  raf = requestAnimationFrame(() => { raf = 0; draw(); });
}

function resize() {
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** 光の あたりかた。光は いつも 見て いる 人の 左上から 来る */
function paint(color, pts, view, twoSided) {
  let n = normalOf(pts);
  let inside = false;
  if (nearness(view, n) < 0) n = n.map(v => -v);
  else if (twoSided) inside = true;
  const [nx, ny] = project(view, n);
  const lit = 0.78 + 0.22 * Math.max(0, -0.35 * nx + 0.72 * ny + 0.6 * nearness(view, n));
  // 展開図の うちがわは 少し 白く して、外がわと 見分けられる ように する
  return "rgb(" + color.map(c => Math.round((inside ? c + (255 - c) * 0.35 : c) * lit)).join(",") + ")";
}

function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!active || !w || !h) return;
  const view = makeView(state.yaw, state.pitch);
  const volume = state.mode === "volume";
  const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();

  let faces, center, radius, colors = COLORS, frameLines = [], margin = 12;
  if (volume) {
    const { width, depth, height } = state;
    faces = cubeFaces(width, depth, height, state.put, view);
    frameLines = frameEdges(width, depth, height, view);
    margin = 40; // 辺の 長さを 書く ぶん
    center = [width / 2, depth / 2, height / 2];
    // 小さい 箱を 大きく 引きのばすと 1cm の 大きさが 分からなく なるので、下限を 置く
    radius = Math.max(3.2, Math.hypot(...center));
    colors = CUBE_COLORS;
  } else {
    const folded = foldNet(SOLIDS[state.shape], state.open);
    const all = folded.flatMap(f => f.pts);
    center = [0, 1, 2].map(i => {
      const v = all.map(p => p[i]);
      return (Math.min(...v) + Math.max(...v)) / 2;
    });
    radius = Math.max(...all.map(p => Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2])));
    faces = sortFaces(outlineCurve(SOLIDS[state.shape], folded, view), view);
  }

  const scale = (Math.min(w, h) / 2 - margin) / radius;
  const [cx, cy] = project(view, center);
  const at = p => {
    const [x, y] = project(view, p);
    return [w / 2 + (x - cx) * scale, h / 2 - (y - cy) * scale];
  };
  const line = (a, b) => {
    ctx.beginPath();
    ctx.moveTo(...at(a));
    ctx.lineTo(...at(b));
    ctx.stroke();
  };

  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const frame = front => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(front ? [] : [5, 6]);
    if (state.put < total()) frameLines.filter(e => e.front === front).forEach(e => line(e.a, e.b));
    ctx.setLineDash([]);
  };

  frame(false);
  for (const face of faces) {
    const fill = paint(colors[face.group], face.pts, view, !volume);
    ctx.beginPath();
    face.pts.forEach((p, i) => (i ? ctx.lineTo(...at(p)) : ctx.moveTo(...at(p))));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // となりの 面との すきまを 同じ 色で うめてから、りんかくを 引く
    ctx.strokeStyle = fill;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = volume ? 1.2 : 2;
    face.pts.forEach((p, i) => { if (face.lines[i]) line(p, face.pts[(i + 1) % face.pts.length]); });
  }
  frame(true);
  if (volume) writeSizes(frameLines, at, w, h, ink);

  // いまの 向きを 画面にも 残す（検査で 読む）
  canvas.dataset.yaw = state.yaw.toFixed(1);
  canvas.dataset.pitch = state.pitch.toFixed(1);
  canvas.dataset.open = state.open.toFixed(2);
  canvas.dataset.faces = String(faces.length);
}

/** たて・横・高さを、箱の いちばん 外がわの 辺の よこに 書く（回しても 辺に ついて くる） */
function writeSizes(edges, at, w, h, ink) {
  const names = [["so_width", state.width], ["so_depth", state.depth], ["so_height", state.height]];
  ctx.font = `800 ${h < 240 ? 13 : 15}px ` + getComputedStyle(document.body).fontFamily;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = ink;
  names.forEach(([key, size], axis) => {
    const sides = edges.filter(e => e.outline && e.axis === axis).map(e => {
      const a = at(e.a), b = at(e.b);
      return { a, b, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    });
    if (!sides.length) return;
    // 高さは 左、たてと 横は 下に ある ほうの 辺
    const s = sides.sort((p, q) => (axis === 2 ? p.x - q.x : q.y - p.y))[0];
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], len = Math.hypot(dx, dy);
    if (len < 12) return; // まっすぐ 奥へ 向いて いて 見えない 辺
    let nx = dy / len, ny = -dx / len;
    if (nx * (s.x - w / 2) + ny * (s.y - h / 2) < 0) { nx = -nx; ny = -ny; }
    // 高さは 箱の 左に 出るので、せまい 画面で 箱に 重ならない ように 2 行に する
    const lines = axis === 2 ? [t(key), t("so_cm", size)] : [t(key) + " " + t("so_cm", size)];
    const half = Math.max(...lines.map(text => ctx.measureText(text).width)) / 2;
    const tall = lines.length * 9;
    const gap = 6 + Math.abs(nx) * half + Math.abs(ny) * tall;
    const x = Math.max(half + 4, Math.min(w - half - 4, s.x + nx * gap));
    const y = Math.max(tall + 3, Math.min(h - tall - 3, s.y + ny * gap));
    lines.forEach((text, i) => ctx.fillText(text, x, y + (i - (lines.length - 1) / 2) * 18));
  });
}

/** ひらき具合を 変える。見る 向きも 展開図が よく 見える ほうへ いっしょに 動かす */
function setOpen(next) {
  const prev = state.open;
  if (next === prev) return;
  const goal = next > prev ? NET_VIEW : home();
  const part = next > prev ? (next - prev) / (1 - prev) : (prev - next) / prev;
  state.yaw += (goal.yaw - state.yaw) * part;
  state.pitch += (goal.pitch - state.pitch) * part;
  state.open = next;
  $("solid-open").value = String(Math.round(next * 100));
  $("solid-open").setAttribute("aria-valuetext", Math.round(next * 100) + "%");
  invalidate();
}

/** 動きを 途中で 止める。ボタンの ことばも 止まった ところに 合わせる */
function stopAnim() {
  if (anim) cancelAnimationFrame(anim);
  anim = 0;
  state.target = state.open < 0.5 ? 0 : 1;
  nameToggle();
}

function nameToggle() {
  setRuby($("solid-toggle"), tm(state.target ? "so_close" : "so_open"));
}

function toggleOpen() {
  if (anim) cancelAnimationFrame(anim);
  anim = 0;
  const from = state.open, to = 1 - state.target;
  state.target = to;
  nameToggle();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setOpen(to); return; }
  const start = performance.now();
  const step = now => {
    const p = Math.max(0, Math.min(1, (now - start) / OPEN_MS));
    setOpen(p === 1 ? to : from + (to - from) * p * p * (3 - 2 * p));
    anim = p < 1 ? requestAnimationFrame(step) : 0;
  };
  anim = requestAnimationFrame(step);
}

function turn(dx, dy) {
  // 1 まわりしたら 0 に もどす（元の 向きへ もどる ときに 何周も 回らない ように）
  state.yaw = ((state.yaw + dx + 540) % 360 + 360) % 360 - 180;
  state.pitch = clampPitch(state.pitch + dy);
  invalidate();
}

function resetView() {
  const from = home(), part = state.mode === "shape" ? state.open : 0;
  state.yaw = from.yaw + (NET_VIEW.yaw - from.yaw) * part;
  state.pitch = from.pitch + (NET_VIEW.pitch - from.pitch) * part;
  invalidate();
}

/** 読み上げられる 所は、変わった ときだけ 書く（同じ 文でも 書き直すと また 読まれる） */
function say(id, marked) {
  const el = $(id);
  if (el.dataset.said === marked) return;
  el.dataset.said = marked;
  setRuby(el, marked);
}

/** ことばと ボタンの 見た目を いまの 状態に そろえる */
function refresh() {
  const volume = state.mode === "volume";
  document.querySelectorAll("#view-rittai [data-mode]").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
  });
  document.querySelectorAll("#view-rittai [data-shape]").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.shape === state.shape));
  });
  $("solid-shape-box").classList.toggle("is-hidden", volume);
  $("solid-volume-box").classList.toggle("is-hidden", !volume);
  nameToggle();
  say("solid-fact", tm(FACTS[state.shape]));

  const { depth, width, height, put } = state;
  for (const key of ["depth", "width", "height"]) {
    $("solid-" + key).value = String(state[key]);
    $("solid-" + key).setAttribute("aria-valuetext", t("so_cm", state[key]));
    $("solid-" + key + "-now").textContent = t("so_cm", state[key]);
  }
  $("solid-put").max = String(total());
  $("solid-put").value = String(put);
  $("solid-put").setAttribute("aria-valuetext", t("so_putNow", put));
  setRuby($("solid-put-now"), tm("so_putNow", put));
  setRuby($("solid-layer-put"), tm(put < total() ? "so_layerPut" : "so_empty"));
  document.querySelectorAll("#view-rittai [data-step]").forEach(b => {
    const key = b.dataset.step, less = b.dataset.by === "-1";
    b.setAttribute("aria-label", t(less ? "so_less" : "so_more", t("so_" + key)));
    // disabled に すると、押して いた ボタンから キーボードの 焦点が 外れる
    b.setAttribute("aria-disabled", String(less
      ? state[key] <= (key === "put" ? 0 : 1) : state[key] >= (key === "put" ? total() : 6)));
  });
  say("solid-layer", tm("so_layer", depth, width, depth * width));
  say("solid-total", tm("so_total", height, depth * width, total()));
  say("solid-volume", tm("so_volume", depth, width, height, total()));

  canvas.setAttribute("aria-label", volume
    ? t("so_canvasVolume", depth, width, height, put)
    : t("so_canvasShape", t("so_" + state.shape)));
  invalidate();
}

function onKeydown(e) {
  const moves = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
  const move = moves[e.code];
  if (!move) return;
  e.preventDefault();
  turn(...move);
}

export function initSolid() {
  canvas = $("solid-canvas");
  ctx = canvas.getContext("2d");

  document.querySelectorAll("#view-rittai [data-mode]").forEach(b => b.addEventListener("click", () => {
    if (state.mode === b.dataset.mode) return;
    stopAnim();
    state.mode = b.dataset.mode;
    resetView();
    refresh();
  }));
  document.querySelectorAll("#view-rittai [data-shape]").forEach(b => b.addEventListener("click", () => {
    stopAnim();
    state.shape = b.dataset.shape;
    resetView();
    refresh();
  }));

  $("solid-toggle").addEventListener("click", toggleOpen);
  $("solid-open").addEventListener("input", () => {
    const next = Number($("solid-open").value) / 100;
    if (anim) cancelAnimationFrame(anim);
    setOpen(next);
    stopAnim();
  });
  // 箱の 大きさを 変えたら、いちど いっぱいに 入れた 形で 見せる
  const setSize = (key, value) => {
    state[key] = value;
    if (key !== "put") state.put = total();
    refresh();
  };
  for (const key of ["depth", "width", "height", "put"]) {
    $("solid-" + key).addEventListener("input", () => setSize(key, Number($("solid-" + key).value)));
  }
  document.querySelectorAll("#view-rittai [data-step]").forEach(b => b.addEventListener("click", () => {
    if (b.getAttribute("aria-disabled") === "true") return;
    setSize(b.dataset.step, state[b.dataset.step] + Number(b.dataset.by));
  }));
  $("solid-layer-put").addEventListener("click", () => {
    const layer = state.depth * state.width;
    setSize("put", state.put < total() ? (Math.floor(state.put / layer) + 1) * layer : 0);
  });
  $("solid-left").addEventListener("click", () => turn(-20, 0));
  $("solid-right").addEventListener("click", () => turn(20, 0));
  $("solid-up").addEventListener("click", () => turn(0, -15));
  $("solid-down").addEventListener("click", () => turn(0, 15));
  $("solid-reset").addEventListener("click", resetView);

  canvas.addEventListener("keydown", onKeydown);
  canvas.addEventListener("pointerdown", e => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", e => {
    if (!drag || drag.id !== e.pointerId) return;
    turn((e.clientX - drag.x) * 0.6, (e.clientY - drag.y) * 0.6);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const end = e => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  window.addEventListener("resize", () => {
    if (!active) return;
    resize();
    invalidate();
  });
  // 線の 色は 明暗で 変わる
  new MutationObserver(invalidate).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}

export function renderSolid() {
  active = true;
  resize();
  refresh();
}

/** ほかの 画面へ 移る ときは 動きを 止める */
export function stopSolid() {
  active = false;
  drag = null;
  stopAnim();
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}
