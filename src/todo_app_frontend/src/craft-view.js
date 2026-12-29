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
  dust: ([x, y, z], hot, now) => box([x, y + 0.36, z], [1, 0.28, 0.05], now.on ? ["#ff4a3d", "#d62a1e", "#d62a1e"] : ["#a3281f", "#7f1c15", "#7f1c15"], hot),
  lever: ([x, y, z], hot, now) => {
    const [ax, ay] = px(x + 0.5, y + 0.5, z + 0.2), [bx, by] = px(x + (now.on ? 0.05 : 0.95), y + 0.5, z + 0.8);
    return box([x + 0.28, y + 0.28, z], [0.44, 0.44, 0.2], STONE, hot)
      + `<path d="M${ax} ${ay}L${bx} ${by}" stroke="#7a5033" stroke-width="9" stroke-linecap="round"/><circle cx="${bx}" cy="${by}" r="7" fill="${now.on ? "#ff4a3d" : "#a3281f"}"/>`;
  },
  shoot: (at, hot) => box(at, [1, 1, 1], ["#b4bac8", "#959bac", "#7d8395"], hot) + onTop(at, 0.26, 0.74, 0.26, 0.74, "#2f3342") + onLeft(at, 0.12, 0.88, 0.12, 0.24, "#0002") + onRight(at, 0.12, 0.88, 0.12, 0.24, "#0002"),
  cmd: (at, hot) => box(at, [1, 1, 1], ["#ffc08a", "#f59a4e", "#e08236"], hot) + onLeft(at, 0.2, 0.8, 0.25, 0.75, "#3a2a55") + onRight(at, 0.2, 0.8, 0.25, 0.75, "#3a2a55")
    + onLeft(at, 0.28, 0.6, 0.56, 0.64, "#8df0b2") + onLeft(at, 0.28, 0.48, 0.38, 0.46, "#8df0b2") + onRight(at, 0.28, 0.6, 0.56, 0.64, "#8df0b2") + onRight(at, 0.28, 0.48, 0.38, 0.46, "#8df0b2"),
  button: ([x, y, z], hot, now) => box([x + 0.28, y + 0.34, z], [0.44, 0.32, now.push ? 0.05 : 0.16], now.push ? ["#ffd34d", "#d9a514", "#c08f08"] : ["#eceff5", "#b4bac8", "#9aa1b1"], hot),
  rocket: ([x, y, z], hot) => {
    const [cx, cy] = px(x + 0.5, y + 0.5, z + 0.1);
    return `<g transform="translate(${cx} ${cy})"><path d="M0 0v18" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M-10 0v-34h20V0z" fill="#e8453a" stroke="${hot ? "#ff9d00" : "#0003"}" stroke-width="${hot ? 5 : 1.5}"/><path d="M-13 -34L0 -54l13 20z" fill="#fff" stroke="#8a90a1" stroke-width="1.500"/><path d="M-10 -22h20v8h-20z" fill="#fff"/></g>`;
  },
  tree: ([x, y, z]) => box([x + 0.32, y + 0.32, z], [0.36, 0.36, 1], ["#8a6242", "#75502f", "#634226"]) + box([x - 0.15, y - 0.15, z + 1], [1.3, 1.3, 1], ["#6fc65a", "#4ea33f", "#3f8b33"]) + box([x + 0.2, y + 0.2, z + 2], [0.6, 0.6, 0.45], ["#84d66d", "#5cb34b", "#4a9a3b"]),
};

/** 歩く 子。丸い 頭の かんたんな 人形 */
function who(x, y) {
  const [cx, cy] = px(x + 0.5, y + 0.5, 0);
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

const GLOW = '<defs><radialGradient id="cr-glow"><stop offset="0" stop-color="#fff2a0" stop-opacity="0.9"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient></defs>';

/** 場面の 絵。ドアの 後ろに 置く 手順では、ドアを すかす。step までに 置いた ものを 描き、ちょうど step で 置く ものは 光らせる。now は 動いた ようす */
export function drawScene(set, step, now = {}) {
  const [w, d] = set.size, top = set.tall ? (now.wide ? 5 : 2.4) : { lamp: 2, prep: 1 }[set.id] ?? 2.9, hotOne = set.steps[step - 1]?.mark;
  let out = GLOW + box([0, 0, -0.45], [w, d, 0.45], ["#8ed36f", "#a5764c", "#8d623d"]);
  for (let x = 1; x < w; x += 1) out += `<path d="M${px(x, 0, 0)}L${px(x, d, 0)}" stroke="#0002" stroke-width="1.500"/>`;
  for (let y = 1; y < d; y += 1) out += `<path d="M${px(0, y, 0)}L${px(w, y, 0)}" stroke="#0002" stroke-width="1.500"/>`;
  if (now.night !== undefined) {
    out = (now.night ? `<g transform="translate(${W * 2.6} ${-Z * 2.1})"><circle r="24" fill="#fff3c4"/><circle cx="10" cy="-6" r="20" fill="#232a5c"/></g>` + [[-90, -70], [-40, -112], [30, -96], [-120, -20], [170, -40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`).join("")
      : `<circle cx="${W * 2.6}" cy="${-Z * 2.1}" r="25" fill="#ffc928"/>`) + out;
  }
  const hot = [], items = (set.parts || []).filter(p => p.s <= step && !(p.only && p.s !== step)).map(p => {
    const on = p.s === step && step > 0 || p.k === hotOne;
    if (on) hot.push(p);
    // 開いた 戸は 奥へ よけて いるので、歩く 子より 先に 描く
    return { deep: p.k === "door" && now.open ? 2.05 : p.at[0] + p.at[1] + p.at[2] * 0.5, svg: p.k === "door" && step === 3 ? `<g opacity="0.35">${DRAW.door(p.at, on, now)}</g>` : DRAW[p.k](p.at, on, now) };
  });
  if (now.who !== undefined) items.push({ deep: now.who + 1 + 0.3, svg: who(now.who, 1) });
  out += items.sort((a, b) => a.deep - b.deep).map(i => i.svg).join("");
  if (now.up !== undefined) out += firework(set.parts[0].at, now.up, now.boom || 0);
  // 置く 所を さす 矢印
  for (const p of hot) {
    const [cx, cy] = px(p.at[0] + 0.5, p.at[1] + 0.5, p.at[2] + ({ door: 2, rocket: 1.2, plate: 0.1, dust: 0.1, button: 0.2, lever: 0.8 }[p.k] ?? 1));
    out += `<path d="M${cx} ${cy - 8}l-17 -19h10v-21h14v21h10z" fill="#ff9d00" stroke="#fff" stroke-width="3.500" stroke-linejoin="round"/>`;
  }
  const L = -d * W - 14, T = -top * Z - 6;
  return `<svg viewBox="${L} ${T} ${(w + d) * W + 28} ${(w + d) * H + 0.45 * Z + 14 - T}" aria-hidden="true">${out}</svg>`;
}

/** 使う ものの 小さな 絵 */
export function itemIcon(kind) {
  const view = { door: "-54 -106 108 160", plate: "-54 -14 108 70", dust: "-54 -14 108 70", lever: "-54 -44 108 100", button: "-34 -8 68 48", rocket: "-34 -42 68 90" }[kind] || "-54 -56 108 110";
  return `<svg viewBox="${view}" aria-hidden="true">${DRAW[kind]([0, 0, 0], false, {})}</svg>`;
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
