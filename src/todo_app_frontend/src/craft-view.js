/**
 * しかけ作りの 絵。ななめ上から 見た 箱を SVG で 描く。
 * 絵は すべて 自前（ゲームの 絵・ロゴ・模様は 写さない）。奥の ものから 順に 描く。
 */
const W = 48, H = 24, Z = 50;
const px = (x, y, z) => [(x - y) * W, (x + y) * H - z * Z];
const poly = (points, fill, more = "") => `<polygon points="${points.map(p => px(...p).map(n => +n.toFixed(1)).join()).join(" ")}" fill="${fill}"${more}/>`;

/** 箱。c = [上, 左の 面, 右の 面] */
function box([x, y, z], [w, d, h], c, hot) {
  const X = x + w, Y = y + d, T = z + h, edge = ` stroke="${hot ? "#ff9d00" : "#0003"}" stroke-width="${hot ? 5 : 1.5}" stroke-linejoin="round"`;
  return poly([[x, Y, z], [X, Y, z], [X, Y, T], [x, Y, T]], c[1], edge)
    + poly([[X, y, z], [X, Y, z], [X, Y, T], [X, y, T]], c[2], edge)
    + poly([[x, y, T], [X, y, T], [X, Y, T], [x, Y, T]], c[0], edge);
}
/** 左の 面（y が 手前）と 右の 面（x が 手前）に 描く 四角。a〜b は 面の 中の 割合 */
const onLeft = ([x, y, z], a, b, e, f, fill) => poly([[x + a, y + 1, z + e], [x + b, y + 1, z + e], [x + b, y + 1, z + f], [x + a, y + 1, z + f]], fill);
const onRight = ([x, y, z], a, b, e, f, fill) => poly([[x + 1, y + a, z + e], [x + 1, y + b, z + e], [x + 1, y + b, z + f], [x + 1, y + a, z + f]], fill);
const onTop = ([x, y, z], a, b, e, f, fill) => poly([[x + a, y + e, z + 1], [x + b, y + e, z + 1], [x + b, y + f, z + 1], [x + a, y + f, z + 1]], fill);

const STONE = ["#c3c8d4", "#a3a9b8", "#8a90a1"];

const WOOD = ["#d9ab6b", "#b98a4e", "#a3773f"], IRON = ["#e6eaf2", "#c3cad8", "#aab2c3"];
const HUES = ["#f7f7fa", "#ff9b3d", "#e76bd0", "#5cb8f2", "#ffd63d", "#7ed957", "#ff7f98", "#a56bf0"];
const line = (points, color, width, more = "") => `<path d="M${points.map(p => px(...p).map(n => +n.toFixed(1)).join(" ")).join("L")}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"${more}/>`;
/** ピストン。dir = 板の 向き（up / x / -x）、ext = のびた 長さ */
function piston([x, y, z], hot, now, p, face) {
  const dir = p?.dir || "up", e = now.ext || 0, body = 0.76, out = [];
  if (dir === "up") {
    out.push(box([x, y, z], [1, 1, body], STONE, hot));
    if (e) out.push(box([x + 0.36, y + 0.36, z + body], [0.28, 0.28, e], WOOD, hot));
    out.push(box([x, y, z + body + e], [1, 1, 1 - body], [face, WOOD[1], WOOD[2]], hot));
    return out.join("");
  }
  const s = dir === "x" ? 1 : -1, rod = s > 0 ? [x + body, y + 0.36, z + 0.36] : [x + 1 - body - e, y + 0.36, z + 0.36];
  const head = box([s > 0 ? x + body + e : x - e, y, z], [1 - body, 1, 1], [WOOD[0], WOOD[1], s > 0 ? face : WOOD[2]], hot);
  const base = box([s > 0 ? x : x + 1 - body, y, z], [body, 1, 1], STONE, hot);
  out.push(e ? box(rod, [e, 0.28, 0.28], WOOD, hot) : "");
  return s > 0 ? base + out.join("") + head : head + out.join("") + base;
}
/** はこ。trap は 赤い 金具 */
function chest([x, y, z], hot, now, latch) {
  const a = [x + 0.06, y + 0.06, z], c = ["#d99a45", "#b87a2e", "#a06823"];
  const lid = now.on
    ? poly([[x + 0.06, y + 0.94, z + 0.55], [x + 0.94, y + 0.94, z + 0.55], [x + 0.94, y + 0.06, z + 0.55], [x + 0.06, y + 0.06, z + 0.55]], "#4a3018") + box([x + 0.06, y - 0.06, z + 0.55], [0.88, 0.14, 0.8], c, hot)
    : box([x + 0.06, y + 0.06, z + 0.55], [0.88, 0.88, 0.3], c, hot);
  return box(a, [0.88, 0.88, 0.55], c, hot) + lid + poly([[x + 0.94, y + 0.4, z + 0.42], [x + 0.94, y + 0.6, z + 0.42], [x + 0.94, y + 0.6, z + 0.68], [x + 0.94, y + 0.4, z + 0.68]], latch, ' stroke="#0005" stroke-width="1.5"');
}
const star = ([x, y, z], svg) => { const [cx, cy] = px(x + 0.5, y + 0.5, z); return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">${svg}</g>`; };

/** コマンドブロック。dir が ある ときは、つながる 向きの 矢印を 上に 描く */
function commandBox(at, hot, now, p, c) {
  const [x, y, z] = at, T = z + 1.01, arrow = "#2a2745";
  return box(at, [1, 1, 1], now.on ? ["#fff3b0", c[1], c[2]] : c, hot)
    + onLeft(at, 0.2, 0.8, 0.25, 0.75, "#3a2a55") + onRight(at, 0.2, 0.8, 0.25, 0.75, "#3a2a55")
    + onLeft(at, 0.28, 0.6, 0.56, 0.64, "#8df0b2") + onLeft(at, 0.28, 0.48, 0.38, 0.46, "#8df0b2") + onRight(at, 0.28, 0.6, 0.56, 0.64, "#8df0b2") + onRight(at, 0.28, 0.48, 0.38, 0.46, "#8df0b2")
    + (p?.dir ? line([[x + 0.2, y + 0.5, T], [x + 0.8, y + 0.5, T]], arrow, 6) + line([[x + 0.56, y + 0.26, T], [x + 0.8, y + 0.5, T], [x + 0.56, y + 0.74, T]], arrow, 6) : "");
}

const DRAW = {
  stone: (at, hot) => box(at, [1, 1, 1], STONE, hot) + onLeft(at, 0.15, 0.5, 0.6, 0.72, "#fff4") + onRight(at, 0.4, 0.8, 0.25, 0.37, "#fff3"),
  /** とじて いる ときは 道を ふさぎ、開くと 道に そって よける */
  door: (at, hot, now) => {
    const [x, y, z] = at, c = ["#f2f5fa", "#cfd6e2", "#dfe5ee"];
    if (now.open) return box(at, [1, 0.18, 2], c, hot);
    // 置いた 人の いる 手前の 端に 立つ
    const X = x + 1, pane = (a, b, e, f, fill) => poly([[X, y + a, z + e], [X, y + b, z + e], [X, y + b, z + f], [X, y + a, z + f]], fill);
    return poly([[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]], "#ffffff59", ' stroke="#fff" stroke-width="2" stroke-dasharray="7 5"') + box([x + 0.82, y, z], [0.18, 1, 2], c, hot) + pane(0.16, 0.44, 1.2, 1.75, "#7d8aa3") + pane(0.56, 0.84, 1.2, 1.75, "#7d8aa3") + pane(0.16, 0.84, 0.25, 0.85, "#c0c8d6") + pane(0.74, 0.86, 0.93, 1.06, "#56607a");
  },
  plate: ([x, y, z], hot, now) => {
    const down = now.who !== undefined && Math.abs(now.who - x) < 0.55;
    return box([x + 0.08, y + 0.08, z], [0.84, 0.84, down ? 0.03 : 0.1], down ? ["#ffd34d", "#d9a514", "#c08f08"] : ["#dde1ea", "#a3a9b8", "#8a90a1"], hot);
  },
  lamp: (at, hot, now) => {
    const c = now.on ? ["#fff3b0", "#ffd84a", "#ffc21f"] : ["#9a6a45", "#7a5033", "#664128"], g = now.on ? "#fffbe0" : "#b98a5f";
    const [cx, cy] = px(at[0] + 0.5, at[1] + 0.5, at[2] + 0.5);
    return (now.on ? `<circle cx="${cx}" cy="${cy}" r="120" fill="url(#cr-glow)"/>` : "") + box(at, [1, 1, 1], c, hot)
      + onLeft(at, 0.2, 0.8, 0.2, 0.8, g) + onRight(at, 0.2, 0.8, 0.2, 0.8, g) + onTop(at, 0.2, 0.8, 0.2, 0.8, g);
  },
  dust: ([x, y, z], hot, now, p) => box([x, y + 0.36, z], [1, 0.28, 0.05], now.on ? ["#ff4a3d", "#d62a1e", "#d62a1e"] : ["#a3281f", "#7f1c15", "#7f1c15"], hot),
  lever: ([x, y, z], hot, now, p) => {
    if (p?.side) {
      const tip = [x + 0.5, y + 0.62, z + (now.on ? 0.12 : 0.92)], [bx, by] = px(...tip);
      return box([x + 0.28, y, z + 0.3], [0.44, 0.2, 0.44], STONE, hot) + line([[x + 0.5, y + 0.2, z + 0.52], tip], "#7a5033", 9) + `<circle cx="${bx}" cy="${by}" r="7" fill="${now.on ? "#ff4a3d" : "#a3281f"}"/>`;
    }
    const [ax, ay] = px(x + 0.5, y + 0.5, z + 0.2), [bx, by] = px(x + (now.on ? 0.05 : 0.95), y + 0.5, z + 0.8);
    return box([x + 0.28, y + 0.28, z], [0.44, 0.44, 0.2], STONE, hot)
      + `<path d="M${ax} ${ay}L${bx} ${by}" stroke="#7a5033" stroke-width="9" stroke-linecap="round"/><circle cx="${bx}" cy="${by}" r="7" fill="${now.on ? "#ff4a3d" : "#a3281f"}"/>`;
  },
  shoot: (at, hot) => box(at, [1, 1, 1], ["#b4bac8", "#959bac", "#7d8395"], hot) + onTop(at, 0.26, 0.74, 0.26, 0.74, "#2f3342") + onLeft(at, 0.12, 0.88, 0.12, 0.24, "#0002") + onRight(at, 0.12, 0.88, 0.12, 0.24, "#0002"),
  chain: (at, hot, now, p) => commandBox(at, hot, now, p, ["#8fe0b4", "#57bd8a", "#45a276"]),
  cmd: (at, hot, now, p) => commandBox(at, hot, now, p, ["#ffc08a", "#f59a4e", "#e08236"]),
  button: ([x, y, z], hot, now, p) => p?.side ? box([x + 0.32, y, z + 0.34], [0.36, now.push || now.on ? 0.06 : 0.18, 0.28], now.push || now.on ? ["#ffd34d", "#d9a514", "#c08f08"] : ["#eceff5", "#b4bac8", "#9aa1b1"], hot) : box([x + 0.28, y + 0.34, z], [0.44, 0.32, now.push || now.on ? 0.05 : 0.16], now.push || now.on ? ["#ffd34d", "#d9a514", "#c08f08"] : ["#eceff5", "#b4bac8", "#9aa1b1"], hot),
  rocket: ([x, y, z], hot) => {
    const [cx, cy] = px(x + 0.5, y + 0.5, z + 0.1);
    return `<g transform="translate(${cx} ${cy})"><path d="M0 0v18" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M-10 0v-34h20V0z" fill="#e8453a" stroke="${hot ? "#ff9d00" : "#0003"}" stroke-width="${hot ? 5 : 1.5}"/><path d="M-13 -34L0 -54l13 20z" fill="#fff" stroke="#8a90a1" stroke-width="1.500"/><path d="M-10 -22h20v8h-20z" fill="#fff"/></g>`;
  },
  sensor: ([x, y, z], hot, now) => box([x, y, z], [1, 1, 0.36], [now.flipped ? "#8fb2d9" : "#e9d9b0", "#8a6242", "#75502f"], hot)
    + [0.12, 0.4, 0.68].flatMap(a => [0.12, 0.4, 0.68].map(b => poly([[x + a, y + b, z + 0.36], [x + a + 0.2, y + b, z + 0.36], [x + a + 0.2, y + b + 0.2, z + 0.36], [x + a, y + b + 0.2, z + 0.36]], now.flipped ? "#dcebff" : "#fffaf0"))).join(""),
  note: (at, hot, now) => {
    const mark = on => on(at, 0.42, 0.52, 0.3, 0.76, "#f6e3c4") + on(at, 0.42, 0.74, 0.68, 0.78, "#f6e3c4") + on(at, 0.28, 0.52, 0.22, 0.38, "#f6e3c4");
    return box(at, [1, 1, 1], ["#a06a45", "#7d4f31", "#694026"], hot) + mark(onLeft) + mark(onRight)
      + (now.on ? star([at[0], at[1], at[2] + 1.3], '<path d="M-6 10V-20L14 -26V4" stroke="#2f7de0" stroke-width="5" fill="none"/><ellipse cx="-12" cy="11" rx="8" ry="6" fill="#2f7de0"/><ellipse cx="8" cy="5" rx="8" ry="6" fill="#2f7de0"/>') : "");
  },
  target: (at, hot, now) => {
    const rings = (on, a) => on(at, a, 1 - a, a, 1 - a, "#e2574c") + on(at, a + 0.13, 0.87 - a, a + 0.13, 0.87 - a, "#fff6e6") + on(at, a + 0.25, 0.75 - a, a + 0.25, 0.75 - a, now.on ? "#ffc928" : "#e2574c");
    return box(at, [1, 1, 1], ["#fff6e6", "#ecdcc2", "#f6e8d2"], hot) + rings(onRight, 0.12) + rings(onLeft, 0.12) + rings(onTop, 0.12);
  },
  ball: ([x, y, z], hot) => star([x, y, z + 0.6], `<circle r="15" fill="#fff" stroke="${hot ? "#ff9d00" : "#8fa6c4"}" stroke-width="${hot ? 5 : 2}"/><path d="M-7 5a9 9 0 0 0 12 2" stroke="#c4d6ea" stroke-width="3" fill="none"/>`),
  trap: (at, hot, now) => chest(at, hot, now, "#e2453a"),
  chest: (at, hot, now) => chest(at, hot, now, "#dfe3ec"),
  piston: (at, hot, now, p) => piston(at, hot, now, p, "#e8c48b"),
  sticky: (at, hot, now, p) => piston(at, hot, now, p || { dir: "x" }, "#7fc65a"),
  slime: ([x, y, z], hot, now) => box([x, y, z + (now.ext || 0)], [1, 1, 1], ["#a4e58acc", "#7ccb62cc", "#69b850cc"], hot) + box([x + 0.25, y + 0.25, z + 0.25 + (now.ext || 0)], [0.5, 0.5, 0.5], ["#7ccb62", "#5cad45", "#4e9c39"]),
  rail: ([x, y, z], hot) => [0.12, 0.42, 0.72].map(a => box([x + a, y + 0.12, z], [0.16, 0.76, 0.05], WOOD, hot)).join("") + [0.22, 0.68].map(b => box([x, y + b, z + 0.05], [1, 0.1, 0.05], IRON)).join(""),
  gold: ([x, y, z], hot, now) => [0.12, 0.42, 0.72].map(a => box([x + a, y + 0.12, z], [0.16, 0.76, 0.05], WOOD, hot)).join("") + box([x, y + 0.44, z + 0.03], [1, 0.12, 0.04], now.on ? ["#ff4a3d", "#d62a1e", "#d62a1e"] : ["#a3281f", "#7f1c15", "#7f1c15"]) + [0.22, 0.68].map(b => box([x, y + b, z + 0.05], [1, 0.1, 0.05], ["#ffd34d", "#d9a514", "#c08f08"])).join(""),
  cart: ([x, y, z], hot, now) => {
    const X = x + (now.go || 0), c = ["#8f97a8", "#a9b1c1", "#7f8798"];
    const rider = now.ride ? star([X, y, z + 0.25], '<path d="M-14 -3c0-32 28-32 28 0z" fill="#2f7de0"/><circle cy="-42" r="19" fill="#ffd9b8"/><path d="M-19 -44a19 19 0 0 1 38 0c-10-7-28-7-38 0z" fill="#4a3428"/><circle cx="3" cy="-40" r="2.600" fill="#2a2745"/><circle cx="14" cy="-40" r="2.600" fill="#2a2745"/>') : "";
    return box([X + 0.06, y + 0.12, z + 0.12], [0.88, 0.76, 0.1], ["#4b5264", "#4b5264", "#4b5264"], hot) + box([X + 0.06, y + 0.12, z + 0.2], [0.88, 0.1, 0.5], c) + box([X + 0.06, y + 0.12, z + 0.2], [0.1, 0.76, 0.5], c)
      + rider + box([X + 0.06, y + 0.78, z + 0.2], [0.88, 0.1, 0.5], c, hot) + box([X + 0.84, y + 0.12, z + 0.2], [0.1, 0.76, 0.5], c, hot);
  },
  /** やじるしの 向きに 力が すすむ */
  rep: ([x, y, z], hot, now, p) => {
    const T = z + 0.13, turn = { x: (a, b) => [x + a, y + b, T], y: (a, b) => [x + 1 - b, y + a, T], "-y": (a, b) => [x + b, y + 1 - a, T] }[p?.dir || "x"], c = now.on ? "#ff4a3d" : "#8d2a22";
    return box([x, y, z], [1, 1, 0.13], ["#d5d9e3", "#a3a9b8", "#8a90a1"], hot) + line([turn(0.14, 0.5), turn(0.82, 0.5)], c, 7) + line([turn(0.55, 0.22), turn(0.86, 0.5), turn(0.55, 0.78)], c, 7);
  },
  torch: ([x, y, z], hot, now, p) => {
    const on = now.on !== false, foot = p?.side === "x" ? [x + 0.02, y + 0.5, z + 0.25] : p?.side === "y" ? [x + 0.5, y + 0.02, z + 0.25] : [x + 0.5, y + 0.5, z];
    const tip = p?.side === "x" ? [x + 0.32, y + 0.5, z + 0.78] : p?.side === "y" ? [x + 0.5, y + 0.32, z + 0.78] : [x + 0.5, y + 0.5, z + 0.62], [cx, cy] = px(...tip);
    return (on ? `<circle cx="${cx}" cy="${cy}" r="24" fill="#ff5a4a55"/>` : "") + line([foot, tip], hot ? "#ff9d00" : "#0004", 15) + line([foot, tip], "#a3773f", 9) + `<circle cx="${cx}" cy="${cy}" r="9" fill="${on ? "#ff4a3d" : "#5a2a26"}" stroke="${on ? "#ffd0c9" : "#0004"}" stroke-width="2"/>`;
  },
  /** 口は 細い ほう。dir の 向きに 入れる */
  hopper: ([x, y, z], hot, now, p) => {
    const c = ["#6b7285", "#565c6e", "#494f60"], pipe = p?.dir === "-x" ? box([x - 0.02, y + 0.36, z + 0.08], [0.6, 0.28, 0.26], c, hot) : box([x + 0.36, y + 0.36, z], [0.28, 0.28, 0.3], c, hot);
    return pipe + box([x + 0.22, y + 0.22, z + 0.26], [0.56, 0.56, 0.36], c, hot) + box([x, y, z + 0.6], [1, 1, 0.4], c, hot) + onTop([x, y, z], 0.14, 0.86, 0.14, 0.86, "#2f3342");
  },
  oven: (at, hot, now) => box(at, [1, 1, 1], STONE, hot) + [onRight, onLeft].map(on => on(at, 0.2, 0.8, 0.58, 0.8, "#565c6e") + on(at, 0.2, 0.8, 0.12, 0.46, "#2f3342") + (now.on ? on(at, 0.28, 0.72, 0.12, 0.34, "#ff9d2e") + on(at, 0.4, 0.6, 0.12, 0.26, "#ffe08a") : "")).join(""),
  coal: ([x, y, z], hot) => star([x, y, z + 0.35], `<path d="M-20 4l6-17 17-7 17 9 2 15-14 11-19-1z" fill="#3a3d4a" stroke="${hot ? "#ff9d00" : "#15161c"}" stroke-width="${hot ? 5 : 2}"/><path d="M-9 -8l10-5 9 6-8 6z" fill="#6a6f80"/>`),
  meat: ([x, y, z], hot) => star([x, y, z + 0.45], `<path d="M-20 0c-3-17 14-25 28-16 12 8 10 23-3 26-11 3-23 1-25-10z" fill="#f7b9a8" stroke="${hot ? "#ff9d00" : "#c9806c"}" stroke-width="${hot ? 5 : 2}"/><path d="M12 8l12 9" stroke="#fff6e6" stroke-width="7" stroke-linecap="round"/><path d="M-8 -7c5-5 11-5 15-2" stroke="#fde0d6" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  water: ([x, y, z], hot) => poly([[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]], "#8d623d", hot ? ' stroke="#ff9d00" stroke-width="5"' : "") + poly([[x + 0.06, y + 0.1, z], [x + 0.96, y + 0.1, z], [x + 0.96, y + 0.96, z], [x + 0.06, y + 0.96, z]], "#3f8fe6") + line([[x + 0.3, y + 0.35, z], [x + 0.7, y + 0.35, z]], "#bfe0ff", 4) + line([[x + 0.35, y + 0.7, z], [x + 0.75, y + 0.7, z]], "#bfe0ff", 4),
  cane: ([x, y, z], hot, now) => {
    const high = now.grow || 1;
    return [[0.3, 0.3], [0.62, 0.42], [0.4, 0.68]].map(([a, b], i) => line([[x + a, y + b, z], [x + a, y + b, z + high - i * 0.08]], hot ? "#ff9d00" : "#3f8b33", 13) + line([[x + a, y + b, z], [x + a, y + b, z + high - i * 0.08]], "#8bd46a", 8)).join("")
      + Array.from({ length: high }, (_, i) => line([[x + 0.62, y + 0.42, z + i + 0.5], [x + 0.95, y + 0.42, z + i + 0.75]], "#5cb34b", 6)).join("");
  },
  bone: ([x, y, z], hot) => star([x, y, z + 0.4], `<path d="M-19 9c0-15 9-25 19-25s19 10 19 25c0 6-38 6-38 0z" fill="#fff" stroke="${hot ? "#ff9d00" : "#a9b1c1"}" stroke-width="${hot ? 5 : 2}"/><circle cx="-6" cy="2" r="2.500" fill="#c3cad8"/><circle cx="6" cy="-4" r="2.500" fill="#c3cad8"/><circle cx="8" cy="6" r="2.500" fill="#c3cad8"/>`),
  tree: ([x, y, z]) => box([x + 0.32, y + 0.32, z], [0.36, 0.36, 1], ["#8a6242", "#75502f", "#634226"]) + box([x - 0.15, y - 0.15, z + 1], [1.3, 1.3, 1], ["#6fc65a", "#4ea33f", "#3f8b33"]) + box([x + 0.2, y + 0.2, z + 2], [0.6, 0.6, 0.45], ["#84d66d", "#5cb34b", "#4a9a3b"]),
};

/** 歩く 子。丸い 頭の かんたんな 人形 */
function who(x, y, z = 0) {
  const [cx, cy] = px(x + 0.5, y + 0.5, z);
  return `<g transform="translate(${cx} ${cy})"><ellipse rx="17" ry="8" fill="#0003"/><path d="M-14 -3c0-32 28-32 28 0z" fill="#2f7de0"/><circle cy="-42" r="19" fill="#ffd9b8"/><path d="M-19 -44a19 19 0 0 1 38 0c-10-7-28-7-38 0z" fill="#4a3428"/><circle cx="-3" cy="-40" r="2.600" fill="#2a2745"/><circle cx="10" cy="-40" r="2.600" fill="#2a2745"/></g>`;
}

const SPARK = ["#ffd34d", "#ff6f91", "#6fd3ff", "#9dff8a"];
/** 上がる 花火。up は 0〜1、open は 開いた 大きさ 0〜1 */
function firework([x, y], up, open) {
  const [cx, base] = px(x + 0.5, y + 0.5, 1.1), cy = base - up * 175;
  if (!open) return `<path d="M${cx} ${cy + 14}v${Math.min(60, up * 90)}" stroke="#ffd34d" stroke-width="5" stroke-linecap="round" opacity="0.7"/><g transform="translate(0 ${cy - base})">${DRAW.rocket([x, y, 1], false)}</g>`;
  let out = "";
  for (let ring = 1; ring <= 2; ring += 1) {
    for (let i = 0; i < 12; i += 1) {
      const a = (i + ring / 2) * Math.PI / 6, r = open * 42 * ring;
      out += `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="${ring === 1 ? 6 : 5}" fill="${SPARK[(i + ring) % 4]}"/>`;
    }
  }
  return `<g opacity="${open < 0.8 ? 1 : 0.75}">${out}</g>`;
}

/** 虹色の ヒツジ。hue で 毛の 色が かわる */
const sheep = hue => {
  const wool = HUES[Math.floor(hue) % HUES.length], skin = ["#f3d9c0", "#e2c4a6", "#d3b294"];
  return [[1.25, 0.95], [2, 0.95], [1.25, 1.45], [2, 1.45]].map(([x, y]) => box([x, y, 0], [0.22, 0.22, 0.45], skin)).join("")
    + box([1.05, 0.8, 0.4], [1.35, 1, 0.85], [wool, wool, wool]) + poly([[1.05, 1.8, 0.4], [2.4, 1.8, 0.4], [2.4, 1.8, 1.25], [1.05, 1.8, 1.25]], "#0001") + poly([[2.4, 0.8, 0.4], [2.4, 1.8, 0.4], [2.4, 1.8, 1.25], [2.4, 0.8, 1.25]], "#0002")
    + box([2.3, 1.02, 0.85], [0.5, 0.56, 0.6], skin) + box([2.26, 0.98, 1.35], [0.45, 0.64, 0.18], [wool, wool, wool]) + [1.12, 1.38].map(y => poly([[2.8, y, 1.12], [2.8, y + 0.1, 1.12], [2.8, y + 0.1, 1.27], [2.8, y, 1.27]], "#2a2745")).join("");
};
/** 命令で 出る 家。gate = 入口を こわした あと */
const house = gate => {
  const c = ["#e0b778", "#c4975a", "#b0854a"];
  let out = box([1, 0.5, 0], [3, 2.6, 2.3], c);
  for (let z = 0.46; z < 2.2; z += 0.46) out += line([[1, 3.1, z], [4, 3.1, z], [4, 0.5, z]], "#0002", 2);
  return out + (gate ? poly([[2.1, 3.1, 0], [2.8, 3.1, 0], [2.8, 3.1, 1.35], [2.1, 3.1, 1.35]], "#3a2a1a") : "");
};
const flower = (x, y) => star([x, y, 0], '<path d="M0 0v-17" stroke="#3f8b33" stroke-width="5" stroke-linecap="round"/><path d="M0 -4l9-6" stroke="#3f8b33" stroke-width="5" stroke-linecap="round"/><circle cy="-24" r="10" fill="#e8453a"/><circle cy="-24" r="4" fill="#4a1a18"/>');

const GLOW = '<defs><radialGradient id="cr-glow"><stop offset="0" stop-color="#fff2a0" stop-opacity="0.9"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient></defs>';

/** 場面の 絵。ドアの 後ろに 置く 手順では、ドアを すかす。step までに 置いた ものを 描き、ちょうど step で 置く ものは 光らせる。now は 動いた ようす */
export function drawScene(set, step, now = {}) {
  const [w, d] = set.size, top = set.top?.[now.wide ? 1 : 0] ?? (set.tall ? (now.wide ? 5 : 2.4) : { lamp: 2, prep: 1 }[set.id] ?? 2.9), hotOne = set.steps[step - 1]?.mark;
  let out = GLOW + box([0, 0, -0.45], [w, d, 0.45], ["#8ed36f", "#a5764c", "#8d623d"]);
  for (let x = 1; x < w; x += 1) out += `<path d="M${px(x, 0, 0)}L${px(x, d, 0)}" stroke="#0002" stroke-width="1.500"/>`;
  for (let y = 1; y < d; y += 1) out += `<path d="M${px(0, y, 0)}L${px(w, y, 0)}" stroke="#0002" stroke-width="1.500"/>`;
  if (now.night !== undefined) {
    out = (now.night ? `<g transform="translate(${W * 2.6} ${-Z * 2.1})"><circle r="24" fill="#fff3c4"/><circle cx="10" cy="-6" r="20" fill="#232a5c"/></g>` + [[-90, -70], [-40, -112], [30, -96], [-120, -20], [170, -40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`).join("")
      : `<circle cx="${W * 2.6}" cy="${-Z * 2.1}" r="25" fill="#ffc928"/>`) + out;
  }
  const hot = [], items = (set.parts || []).filter(p => p.s <= step && !(p.only && p.s !== step) && !(p.until <= step)).map(p => {
    const on = p.s === step && step > 0 || hotOne && (p.k === hotOne || p.n === hotOne);
    if (on) hot.push(p);
    // 名前の ある ものは、いま はたらいて いるか を now.lit で 決める
    const at = p.moves ? [p.at[0] + (now.ext || 0), p.at[1], p.at[2]] : p.at;
    const mine = p.n ? { ...now, on: now.lit ? now.lit.includes(p.n) : p.k === "torch" } : now;
    // 開いた 戸は 奥へ よけて いるので、歩く 子より 先に 描く
    const clear = set.steps[step - 1]?.clear && p.s < step && p.at[2] + p.at[0] > 0 && (p.k === "sticky" || p.moves);
    return { deep: p.k === "door" && now.open ? 2.05 : p.flat ? -1 : at[0] + at[1] + at[2] * 0.5 + (p.on ? 0.1 + (now.go || 0) : 0), svg: p.k === "door" && step === 3 ? `<g opacity="0.35">${DRAW.door(p.at, on, now)}</g>` : clear ? `<g opacity="0.3">${DRAW[p.k](at, on, mine, p)}</g>` : DRAW[p.k](at, on, mine, p) };
  });
  if (now.who !== undefined) items.push({ deep: now.who + 1 + 0.3 + (now.hop || 0), svg: who(now.who, 1, now.hop || 0) });
  // 隠し扉を 通る 子は、手前から 奥へ すすむ
  if (now.pass !== undefined) items.push({ deep: 3 + now.pass + 0.3, svg: who(3, now.pass) });
  if (now.ball !== undefined) items.push({ deep: 9, svg: DRAW.ball([now.ball, 1, 0.1], false) });
  if (now.drop !== undefined) items.push({ deep: 9, svg: DRAW[set.id === "cook" ? "meat" : "coal"]([set.id === "cook" ? 1 : 2, 1, now.drop], false) });
  if (now.fall !== undefined) items.push({ deep: 3.4, svg: [[1.9, 2.1], [2.5, 2.35]].map(([x, y]) => [["#3f8b33", 14], ["#8bd46a", 9]].map(([c, w]) => line([[x, y, now.fall + 0.1], [x + 0.7, y - 0.15, now.fall + 0.1]], c, w)).join("")).join("") });
  if (now.hue !== undefined) items.push({ deep: 3, svg: sheep(now.hue) });
  if (now.floor) items.push({ deep: 0, svg: poly([[1, 0.5, 0], [4, 0.5, 0], [4, 3.1, 0], [1, 3.1, 0]], "#e0b778", ' stroke="#b0854a" stroke-width="2"') });
  if (now.house) items.push({ deep: 3, svg: house(now.gate) });
  if (now.bloom) for (let x = Math.ceil(now.who); x <= 5; x += 1) items.push({ deep: x + 1.1, svg: flower(x, 1) });
  out += items.sort((a, b) => a.deep - b.deep).map(i => i.svg).join("");
  if (now.up !== undefined) out += firework(set.up || set.parts[0].at, now.up, now.boom || 0);
  // 置く 所を さす 矢印
  for (const p of hot) {
    const [cx, cy] = px(p.at[0] + 0.5, p.at[1] + 0.5, p.at[2] + ({ door: 2, rocket: 1.2, plate: 0.1, dust: 0.1, button: 0.2, lever: 0.8, sensor: 0.4, rail: 0.1, gold: 0.1, rep: 0.2, torch: 0.9, cart: 0.8, water: 0, ball: 1, coal: 0.8, meat: 0.9, bone: 0.8 }[p.k] ?? 1));
    out += `<path d="M${cx} ${cy - 8}l-17 -19h10v-21h14v21h10z" fill="#ff9d00" stroke="#fff" stroke-width="3.500" stroke-linejoin="round"/>`;
  }
  const L = -d * W - 14, T = -top * Z - 6;
  return `<svg viewBox="${L} ${T} ${(w + d) * W + 28} ${(w + d) * H + 0.45 * Z + 14 - T}" aria-hidden="true">${out}</svg>`;
}

/** 使う ものの 小さな 絵 */
export function itemIcon(kind) {
  const view = { door: "-30 -92 88 150", plate: "-48 -4 96 64", dust: "-38 4 76 46", lever: "-54 -44 108 100", button: "-24 4 48 38", rocket: "-34 -42 68 90", sensor: "-52 -24 104 78", ball: "-24 -28 48 44", rep: "-52 -12 104 66", torch: "-26 -34 52 64", rail: "-52 -10 104 64", gold: "-52 -10 104 64", coal: "-28 -20 58 48", meat: "-28 -26 58 50", bone: "-26 -20 52 44", water: "-52 -6 104 60", cane: "-46 -46 100 90", cart: "-52 -44 104 92" }[kind] || "-54 -56 108 110";
  if (kind === "water") return '<svg viewBox="-34 -34 68 66" aria-hidden="true"><path d="M-20 -12C-16 -36 16 -36 20 -12" fill="none" stroke="#8a90a1" stroke-width="4"/><path d="M-24 -12h48l-7 38a17 6 0 0 1-34 0z" fill="#c3cad8" stroke="#6b7285" stroke-width="2"/><ellipse cy="-12" rx="24" ry="8" fill="#3f8fe6" stroke="#6b7285" stroke-width="3"/></svg>';
  return `<svg viewBox="${view}" aria-hidden="true">${DRAW[kind]([0, 0, 0], false, {}, kind === "piston" ? { dir: "x" } : undefined)}</svg>`;
}

/** コントローラーの 絵（どの 会社の ものとも 言えない 形）。keys の ボタンを 光らせる */
export function drawPad(keys) {
  const key = (id, x, y, w, h, r) => {
    const on = keys.includes(id);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${on ? "#ffc928" : "#5b6078"}" stroke="${on ? "#ff9d00" : "#3b3f55"}" stroke-width="${on ? 5 : 2}"/><text x="${x + w / 2}" y="${y + h / 2 + 7}" text-anchor="middle" font-size="20" font-weight="900" fill="${on ? "#2a2745" : "#d9dcea"}">${id}</text>`;
  };
  return `<svg viewBox="0 0 440 270" aria-hidden="true">
    ${key("ZL", 40, 8, 104, 40, 14)}${key("ZR", 296, 8, 104, 40, 14)}${key("L", 48, 54, 92, 28, 10)}${key("R", 300, 54, 92, 28, 10)}
    <rect x="14" y="84" width="412" height="172" rx="70" fill="#3b3f55"/><rect x="132" y="98" width="176" height="122" rx="10" fill="#a9dcff"/><path d="M132 190h176v20a10 10 0 0 1-10 10H142a10 10 0 0 1-10-10z" fill="#8ed36f"/>
    <circle cx="76" cy="128" r="23" fill="#5b6078"/><circle cx="76" cy="128" r="14" fill="#7d839c"/><circle cx="352" cy="212" r="21" fill="#5b6078"/><circle cx="352" cy="212" r="13" fill="#7d839c"/>
    <path d="M67 172h20v18h18v20H87v18H67v-18H49v-20h18z" fill="#5b6078"/>${keys.includes("→") ? '<rect x="84" y="184" width="32" height="32" rx="8" fill="#ffc928" stroke="#ff9d00" stroke-width="5"/><path d="M92 200h14M101 194l6 6-6 6" stroke="#2a2745" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : ""}
    ${key("X", 338, 94, 30, 30, 15)}${key("Y", 310, 122, 30, 30, 15)}${key("A", 366, 122, 30, 30, 15)}${key("B", 338, 150, 30, 30, 15)}</svg>`;
}
