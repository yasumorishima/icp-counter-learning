/**
 * プログラミングの 絵と 音。この ファイルは 自前、program-cast は Fluent Emoji（MIT）。外からは 読み込まない。
 * 絵は SVG の 文字列、音は 鳴らしかたの 数だけを 持つ。
 */
import { D } from "./asobi-art.js";
import { MORE_CAST, MORE_PICTURES } from "./program-cast.mjs";

const eyes = (x1, x2, y, r = 5) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="#26324a"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#26324a"/>`;

/** 歩く ロボット（横むき）。足だけ ちがう 2 枚 */
const robot = legs =>
  legs +
  '<path d="M40 14 V6" stroke="#5b6b8c" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="6" r="5" fill="#fbbf24"/>' +
  '<rect x="16" y="14" width="52" height="36" rx="13" fill="#38bdf8"/><rect x="34" y="21" width="36" height="21" rx="10" fill="#f0f9ff"/>' +
  eyes(46, 60, 31, 4) +
  '<rect x="22" y="51" width="40" height="28" rx="9" fill="#0ea5e9"/><circle cx="50" cy="63" r="5" fill="#fbbf24"/>';
const leg = (x, dx) => `<path d="M${x} 76 L${x + dx} 92 h8" stroke="#5b6b8c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const arm = d => `<path d="${d}" stroke="#5b6b8c" stroke-width="7" stroke-linecap="round" fill="none"/>`;

const star = (cx, cy, r, fill) => {
  const p = [];
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.46 : r;
    p.push((cx + Math.cos(a) * k).toFixed(1) + "," + (cy + Math.sin(a) * k).toFixed(1));
  }
  return `<polygon points="${p.join(" ")}" fill="${fill}" stroke="${fill}" stroke-width="5" stroke-linejoin="round"/>`;
};

/** 右を 向かせる（舞台では 右が 前） */
const turn = body => `<g transform="translate(100 0) scale(-1 1)">${body}</g>`;

/** 100 x 100 の 絵（舞台では 90 x 90） */
const PICTURES = {
  robot1: robot(leg(32, -7) + leg(50, 5) + arm("M58 60 L74 68")),
  robot2: robot(leg(38, 1) + leg(44, 1) + arm("M58 60 L70 74")),
  cat: D.neko, dog: D.inu, rabbit: D.usagi, bear: D.kuma, bird: turn(D.tori), fish: turn(D.sakana),
  butterfly: D.cho, car: D.kuruma, apple: D.ringo, flower: D.hana,
  ghost:
    '<path d="M18 88 V46 a32 32 0 0 1 64 0 V88 l-11 -9 -10 9 -11 -9 -11 9 -10 -9 Z" fill="#ede9fe" stroke="#a78bfa" stroke-width="3" stroke-linejoin="round"/>' +
    eyes(40, 62, 44, 6) + '<ellipse cx="51" cy="60" rx="6" ry="8" fill="#26324a"/>',
  rocket:
    '<path d="M10 50 L26 38 V62 Z" fill="#f97316"/><path d="M30 24 L48 34 H28 Z M30 76 L48 66 H28 Z" fill="#dc2626"/>' +
    '<path d="M24 32 H62 Q86 36 94 50 Q86 64 62 68 H24 Q30 50 24 32 Z" fill="#e2e8f0"/>' +
    '<path d="M74 36.5 Q88 42 94 50 Q88 58 74 63.5 Q79 50 74 36.5 Z" fill="#dc2626"/>' +
    '<circle cx="56" cy="50" r="9" fill="#38bdf8" stroke="#64748b" stroke-width="4"/>',
  star: star(50, 54, 40, "#fbbf24") + eyes(42, 58, 52, 4) + '<path d="M43 63 q7 7 14 0" stroke="#26324a" stroke-width="3.4" fill="none" stroke-linecap="round"/>',
  heart: '<path d="M50 88 C8 58 6 36 16 24 C28 11 44 16 50 30 C56 16 72 11 84 24 C94 36 92 58 50 88 Z" fill="#f43f5e"/><ellipse cx="29" cy="35" rx="7" ry="10" fill="#fff" opacity=".5" transform="rotate(35 29 35)"/>',
  rock: '<path d="M22 30 L44 12 L74 18 L90 42 L84 72 L58 90 L26 82 L10 56 Z" fill="#94a3b8"/><path d="M22 30 L44 12 L74 18 L58 36 L34 40 Z" fill="#b6c2d2"/><circle cx="60" cy="60" r="9" fill="#7c8aa0"/><circle cx="34" cy="64" r="6" fill="#7c8aa0"/>',
  pencil: '<path d="M6 94 L14 70 L30 86 Z" fill="#fde7c4"/><path d="M6 94 L9 85 L15 91 Z" fill="#26324a"/><path d="M14 70 L68 16 L84 32 L30 86 Z" fill="#fbbf24"/><path d="M68 16 L76 8 Q80 4 84 8 L92 16 Q96 20 92 24 L84 32 Z" fill="#f472b6"/>',
};
/** 大きさの ちがう 絵 = [幅, 高さ, 中身] */
const SIZED = {
  ball: [44, 44, '<circle cx="22" cy="22" r="21" fill="#f43f5e"/><ellipse cx="15" cy="13" rx="6" ry="4.5" fill="#fff" opacity=".6" transform="rotate(-35 15 13)"/>'],
  paddle: [96, 18, '<rect x="1" y="1" width="94" height="16" rx="8" fill="#2563eb"/>'],
  dot: [16, 16, '<circle cx="8" cy="8" r="7.5" fill="#fbbf24"/>'],
};

const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const dots = (n, seed, w, h, make) => { const r = rnd(seed); return Array.from({ length: n }, () => make(r() * w, r() * h, r())).join(""); };
const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".92"><ellipse cx="0" cy="0" rx="42" ry="17"/><circle cx="-14" cy="-11" r="17"/><circle cx="12" cy="-14" r="21"/></g>`;
const bg = fill => `<rect width="480" height="360" fill="${fill}"/>`;

const grid = () => {
  let s = bg("#fff");
  for (let x = 40; x < 480; x += 50) s += `<path d="M${x} 0 V360" stroke="${x === 240 ? "#2563eb" : "#dbe4f0"}" stroke-width="${x === 240 ? 2 : 1}"/>`;
  for (let y = 30; y < 360; y += 50) s += `<path d="M0 ${y} H480" stroke="${y === 180 ? "#dc2626" : "#dbe4f0"}" stroke-width="${y === 180 ? 2 : 1}"/>`;
  const t = (x, y, v) => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="13" fill="#475569">${v}</text>`;
  return s + t(444, 172, "240") + t(4, 172, "−240") + t(246, 15, "180") + t(246, 354, "−180") + t(246, 196, "0");
};

const maze = () => bg("#f8fafc") +
  '<path d="M0 0 H480 V360 H0 Z M14 14 V346 H466 V14 Z" fill="#2563eb" fill-rule="evenodd"/>' +
  '<path d="M96 14 V260 M178 346 V100 M260 14 V250 M342 346 V110 M260 250 H300 M342 110 H400 M96 180 H130" stroke="#2563eb" stroke-width="14" stroke-linecap="round" fill="none"/>';

const air = (top, low) => `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs>` + bg("url(#a)");
const sunAt = (x, y) => `<circle cx="${x}" cy="${y}" r="42" fill="#ffd54a" opacity=".35"/><circle cx="${x}" cy="${y}" r="29" fill="#ffd54a"/>`;
const pine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-7" y="-6" width="14" height="34" fill="#8a5a33"/><path d="M0 -120 L36 -62 H-36 Z M0 -92 L44 -28 H-44 Z M0 -62 L52 2 H-52 Z" fill="#2f8a4e"/></g>`;
const palm = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q14 -70 4 -140" stroke="#a8703d" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M4 -140 q-50 -30 -74 10 q40 -14 74 -10 q-34 14 -40 52 q34 -34 40 -52 q50 -34 78 4 q-44 -10 -78 -4 q38 12 48 48 q-38 -26 -48 -48" fill="#2f9a55"/></g>`;
const panes = (x, y, w, h) => Array.from({ length: Math.floor(h / 26) * Math.floor(w / 22) }, (_, i) => {
  const n = Math.floor(w / 22);
  return `<rect x="${x + 9 + (i % n) * 21}" y="${y + 14 + Math.floor(i / n) * 26}" width="11" height="14" fill="#e8f3ff"/>`;
}).join("");

/** 480 x 360 の 背景 */
const BACKDROPS = {
  white: bg("#ffffff"),
  sky: '<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#7cc8f8"/><stop offset="1" stop-color="#e3f5ff"/></linearGradient></defs>' + bg("url(#a)") + cloud(100, 90, 1) + cloud(350, 130, 1.3) + cloud(220, 250, 0.8),
  grass: '<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#8fd3fb"/><stop offset="1" stop-color="#e6f7ff"/></linearGradient></defs>' + bg("url(#a)") + cloud(110, 70, 0.9) + cloud(350, 95, 1.1) + '<path d="M0 250 Q120 200 250 245 T480 230 V360 H0 Z" fill="#86d37a"/><path d="M0 290 Q160 255 300 290 T480 280 V360 H0 Z" fill="#5fbb58"/>',
  space: bg("#131a3a") + dots(90, 7, 480, 360, (x, y, r) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.6 + r * 1.5).toFixed(1)}" fill="#fff" opacity="${(0.4 + r * 0.6).toFixed(2)}"/>`) + '<circle cx="400" cy="70" r="30" fill="#7c6bd6"/><ellipse cx="400" cy="70" rx="50" ry="9" fill="none" stroke="#c4b5fd" stroke-width="4" transform="rotate(-18 400 70)"/>',
  sea: '<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#4cc3ee"/><stop offset="1" stop-color="#12609c"/></linearGradient></defs>' + bg("url(#a)") + '<path d="M0 330 Q120 305 240 330 T480 325 V360 H0 Z" fill="#f2dca4"/>' + '<path d="M60 335 q-14 -30 0 -55 q14 -25 0 -50 M85 338 q-10 -25 2 -45 q10 -20 0 -40 M420 332 q14 -30 0 -55 q-14 -25 0 -45" stroke="#2f9e6b" stroke-width="9" fill="none" stroke-linecap="round"/>' + dots(16, 5, 480, 280, (x, y, r) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(3 + r * 6).toFixed(1)}" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>`),
  night: bg("#1e2450") + dots(50, 11, 480, 200, (x, y, r) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.7 + r).toFixed(1)}" fill="#fff" opacity=".8"/>`) + '<circle cx="90" cy="70" r="28" fill="#fde68a"/>' +
    [[0, 90, 150], [90, 70, 110], [160, 100, 180], [260, 80, 120], [340, 90, 160], [430, 60, 100]].map(([x, w, h]) => `<rect x="${x}" y="${360 - h}" width="${w - 6}" height="${h}" fill="#363f7d"/>` +
      Array.from({ length: Math.floor(h / 30) * 2 }, (_, i) => `<rect x="${x + 12 + (i % 2) * (w / 2 - 6)}" y="${372 - h + Math.floor(i / 2) * 30}" width="14" height="14" fill="${(i * 7 + x) % 3 ? "#fde68a" : "#4d579c"}"/>`).join("")).join(""),
  maze: maze(),
  grid: grid(),
  beach: air("#5cc0f5", "#d9f3ff") + sunAt(400, 60) + '<rect y="190" width="480" height="80" fill="#2b9fdc"/><path d="M0 250 Q60 236 120 250 T240 250 T360 250 T480 250 V360 H0 Z" fill="#f6dfa4"/><path d="M0 250 Q60 236 120 250 T240 250 T360 250 T480 250" fill="none" stroke="#fff" stroke-width="7"/>' + palm(70, 300, 1),
  forest: air("#a8e0f8", "#e9fbef") + '<rect y="250" width="480" height="110" fill="#6fbf5a"/>' + [[40, 250, 1.1], [120, 262, 0.9], [200, 248, 1.2], [290, 262, 0.95], [370, 250, 1.15], [445, 264, 0.9]].map(a => pine(...a)).join(""),
  mountain: air("#8fc9f2", "#eef8ff") + cloud(110, 70, 0.8) + '<path d="M-20 290 L130 90 L250 290 Z" fill="#7b8fb0"/><path d="M130 90 L98 133 L118 126 L132 140 L148 124 L156 133 Z" fill="#fff"/><path d="M180 290 L330 60 L500 290 Z" fill="#647a9e"/><path d="M330 60 L293 117 L317 108 L334 126 L352 106 L372 117 Z" fill="#fff"/><rect y="280" width="480" height="80" fill="#7ac25f"/>',
  snow: air("#9db8dd", "#eef4fc") + '<path d="M0 260 Q120 200 250 255 T480 235 V360 H0 Z" fill="#fff"/><path d="M0 310 Q160 270 300 305 T480 300 V360 H0 Z" fill="#e4edf8"/>' + pine(70, 262, 0.9) + pine(410, 256, 1.1) + dots(60, 5, 480, 250, (x, y, r) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(1.5 + r * 2).toFixed(1)}" fill="#fff"/>`),
  desert: air("#fbc98a", "#fff1d6") + sunAt(90, 80) + '<path d="M0 240 Q110 190 230 240 T480 225 V360 H0 Z" fill="#e9b765"/><path d="M0 300 Q150 250 290 295 T480 290 V360 H0 Z" fill="#dba14d"/><path d="M382 262 v-74 M382 232 h-22 v-24 M382 220 h22 v-20" stroke="#3f8f52" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  city: air("#9fd6f7", "#eefaff") + [[0, 80, 170, "#90a4c8"], [78, 64, 230, "#7d93bb"], [140, 90, 140, "#a3b4d3"], [228, 70, 210, "#8297bf"], [296, 84, 160, "#9aadd0"], [378, 104, 240, "#788fb8"]].map(([x, w, h, c]) => `<rect x="${x}" y="${290 - h}" width="${w}" height="${h}" fill="${c}"/>` + panes(x, 290 - h, w, h - 14)).join("") + '<rect y="290" width="480" height="70" fill="#59627a"/><path d="M10 325 H470" stroke="#fff" stroke-width="6" stroke-dasharray="36 26"/>',
  road: air("#93d3fa", "#e6f8ff") + cloud(120, 60, 0.9) + cloud(370, 84, 0.7) + '<rect y="190" width="480" height="60" fill="#86cd68"/><rect y="240" width="480" height="120" fill="#5b6478"/><path d="M0 300 H480" stroke="#fff" stroke-width="7" stroke-dasharray="44 30"/><path d="M0 242 H480" stroke="#e2e8f0" stroke-width="5"/>',
  farm: air("#8fd0f7", "#effaff") + sunAt(60, 58) + '<rect y="210" width="480" height="150" fill="#7cc55f"/><path d="M330 210 V130 L380 92 L430 130 V210 Z" fill="#d2453f"/><path d="M322 136 L380 90 L438 136" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><rect x="360" y="160" width="40" height="50" fill="#fff"/><path d="M360 160 L400 210 M400 160 L360 210" stroke="#d2453f" stroke-width="5"/>' + Array.from({ length: 12 }, (_, i) => `<rect x="${i * 42 + 4}" y="238" width="10" height="46" rx="4" fill="#fff"/>`).join("") + '<path d="M0 252 H480 M0 270 H480" stroke="#fff" stroke-width="7"/>',
  room: '<rect width="480" height="360" fill="#fdeccf"/><rect y="270" width="480" height="90" fill="#c98f58"/><rect y="262" width="480" height="10" fill="#fff"/><rect x="60" y="60" width="130" height="110" rx="6" fill="#9fdcfb" stroke="#fff" stroke-width="10"/><path d="M125 60 V170 M60 115 H190" stroke="#fff" stroke-width="7"/><rect x="300" y="90" width="130" height="172" rx="6" fill="#a8703d"/><path d="M308 145 H422 M308 200 H422" stroke="#7c4f28" stroke-width="7"/>' + [[314, 104, "#e0574f"], [330, 98, "#3f86d8"], [346, 108, "#4da65b"], [372, 100, "#f0b93a"], [320, 158, "#8a62d8"], [340, 154, "#e0574f"], [384, 160, "#3f86d8"]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="13" height="${(y < 150 ? 142 : 197) - y}" fill="${c}"/>`).join(""),
  classroom: '<rect width="480" height="360" fill="#f5efdf"/><rect y="280" width="480" height="80" fill="#cfa06a"/><rect x="70" y="50" width="340" height="150" rx="5" fill="#2f6b4f" stroke="#a8703d" stroke-width="11"/><rect x="190" y="200" width="100" height="9" fill="#a8703d"/><path d="M110 90 q20 -16 40 0 t40 0 M110 130 h110" stroke="#fff" stroke-width="4" fill="none" opacity=".75" stroke-linecap="round"/><circle cx="440" cy="60" r="22" fill="#fff" stroke="#64748b" stroke-width="5"/><path d="M440 60 V46 M440 60 h10" stroke="#26324a" stroke-width="3" stroke-linecap="round"/>' + [70, 210, 350].map(x => `<rect x="${x - 40}" y="290" width="90" height="13" rx="4" fill="#a8703d"/><path d="M${x - 30} 303 v44 M${x + 40} 303 v44" stroke="#7c8aa0" stroke-width="6"/>`).join(""),
  field: Array.from({ length: 8 }, (_, i) => `<rect x="${i * 60}" width="60" height="360" fill="${i % 2 ? "#5fb457" : "#6bc162"}"/>`).join("") + '<g fill="none" stroke="#fff" stroke-width="5"><rect x="20" y="20" width="440" height="320"/><path d="M240 20 V340"/><circle cx="240" cy="180" r="52"/><rect x="20" y="105" width="62" height="150"/><rect x="398" y="105" width="62" height="150"/></g>',
  hall: '<rect width="480" height="360" fill="#3b2466"/><path d="M120 0 L30 290 H210 Z" fill="#fff" opacity=".13"/><path d="M360 0 L270 290 H450 Z" fill="#fff" opacity=".13"/><rect y="280" width="480" height="80" fill="#b67a45"/><path d="M0 306 H480 M0 332 H480" stroke="#96602f" stroke-width="3"/>' + '<path d="M0 0 H92 Q72 150 34 280 H0 Z M480 0 H388 Q408 150 446 280 H480 Z" fill="#c92f45"/><path d="M0 0 H480 V34 Q440 60 400 34 Q360 60 320 34 Q280 60 240 34 Q200 60 160 34 Q120 60 80 34 Q40 60 0 34 Z" fill="#a92238"/>',
  sunset: air("#6b4a9e", "#ffb56b") + '<circle cx="240" cy="232" r="52" fill="#ffe08a"/><rect y="236" width="480" height="124" fill="#3b4f8f"/>' + [250, 268, 290, 318].map((y, i) => `<path d="M${200 - i * 8} ${y} H${280 + i * 8}" stroke="#ffd48a" stroke-width="5" stroke-linecap="round"/>`).join(""),
  rainbowsky: air("#8fd2fa", "#f0fbff") + ["#ef4444", "#f97316", "#fbbf24", "#22c55e", "#38bdf8", "#8b5cf6"].map((c, i) => `<circle cx="240" cy="290" r="${210 - i * 15}" fill="none" stroke="${c}" stroke-width="15"/>`).join("") + '<rect y="280" width="480" height="80" fill="#83cf6d"/>' + cloud(50, 280, 1.1) + cloud(430, 280, 1.1),
  volcano: air("#5a3550", "#e98a5c") + '<path d="M60 300 L190 110 H290 L420 300 Z" fill="#5b4a50"/><path d="M190 110 H290 L272 170 L256 138 L240 196 L222 140 L206 160 Z" fill="#ff7a2f"/><circle cx="222" cy="70" r="24" fill="#8a7a80"/><circle cx="256" cy="48" r="32" fill="#9a8b90"/><rect y="292" width="480" height="68" fill="#4b6b45"/>',
  castlehill: air("#a6c9f5", "#f5f0ff") + '<rect y="270" width="480" height="90" fill="#7cc466"/><g fill="#cdd3e4"><rect x="140" y="150" width="200" height="130"/><rect x="108" y="110" width="54" height="170"/><rect x="318" y="110" width="54" height="170"/><rect x="212" y="80" width="56" height="90"/></g><g fill="#6d5cc8"><path d="M100 112 L135 50 L170 112 Z M310 112 L345 50 L380 112 Z M204 82 L240 18 L276 82 Z"/></g><path d="M214 280 V228 a26 26 0 0 1 52 0 V280 Z" fill="#7a5230"/><path d="M200 360 L222 280 H258 L280 360 Z" fill="#e8d3a2"/><g fill="#5b6b9c"><rect x="126" y="140" width="18" height="28" rx="9"/><rect x="336" y="140" width="18" height="28" rx="9"/><rect x="231" y="104" width="18" height="28" rx="9"/></g>',
  moonland: bg("#0d1230") + dots(60, 23, 480, 220, (x, y, r) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.7 + r).toFixed(1)}" fill="#fff"/>`) + '<circle cx="380" cy="80" r="36" fill="#3f8fe0"/><path d="M356 66 q14 -14 26 -2 q10 10 -4 18 q-14 6 -22 -16 M388 92 q14 -8 22 4 q-8 14 -20 14 Z" fill="#6bc162"/><path d="M0 250 Q130 215 270 245 T480 235 V360 H0 Z" fill="#b9bfcc"/>' + [[90, 295, 34], [230, 320, 26], [350, 285, 40], [430, 335, 22]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.36}" fill="#989fb0"/>`).join(""),
};

const GROUP = { robot: "people", cat: "animal", dog: "animal", rabbit: "animal", bear: "animal", bird: "animal", fish: "sea", butterfly: "bug", ghost: "people",
  car: "ride", rocket: "ride", apple: "food", star: "nature", flower: "nature", rock: "nature" };
/** はじめから 選べる キャラクター。絵を 何枚か 持つ ものも ある */
export const CAST = [
  ["robot", ["robot1", "robot2"]], ["cat"], ["dog"], ["rabbit"], ["bear"], ["bird"], ["fish"], ["butterfly"], ["ghost"],
  ["car"], ["rocket"], ["apple"], ["star"], ["heart"], ["flower"], ["rock"], ["pencil"], ["ball"], ["paddle"], ["dot"],
].map(([id, arts]) => ({ id, group: GROUP[id] || "thing", arts: arts || [id] })).concat(MORE_CAST);
/** えらぶ 画面で 分ける 種類。並べる 順 */
export const CAST_GROUPS = ["animal", "sea", "bug", "people", "ride", "food", "nature", "thing"];

export const BACKDROP_IDS = Object.keys(BACKDROPS);

/** 絵の 名前から SVG と 大きさを 出す */
export function artOf(name) {
  if (BACKDROPS[name]) return { w: 480, h: 360, svg: wrap(480, 360, BACKDROPS[name]) };
  if (SIZED[name]) { const [w, h, body] = SIZED[name]; return { w, h, svg: wrap(w, h, body) }; }
  if (Object.hasOwn(MORE_PICTURES, name)) return { w: 90, h: 90, svg: wrap(32, 32, MORE_PICTURES[name], 90, 90) };
  return { w: 90, h: 90, svg: wrap(100, 100, PICTURES[name] || PICTURES.star, 90, 90) };
}
export const hasArt = name => !!(Object.hasOwn(BACKDROPS, name) || Object.hasOwn(SIZED, name) || Object.hasOwn(PICTURES, name) || Object.hasOwn(MORE_PICTURES, name));

function wrap(vw, vh, body, w = vw, h = vh) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${vw} ${vh}">${body}</svg>`;
}

/**
 * 音の 作りかた。1 つ = [はじめの 高さ, おわりの 高さ, いつ, 長さ, 波の 形, 大きさ]。
 * 高さが 0 なら 雑音（たいこ・ドカン・手びょうし）
 */
export const SOUNDS = {
  pop: [[420, 900, 0, 0.09, "sine", 0.5]],
  coin: [[988, 988, 0, 0.08, "square", 0.18], [1319, 1319, 0.08, 0.3, "square", 0.18]],
  jump: [[260, 780, 0, 0.22, "square", 0.18]],
  boing: [[180, 420, 0, 0.12, "sine", 0.5], [420, 140, 0.12, 0.28, "sine", 0.45]],
  laser: [[1500, 180, 0, 0.24, "sawtooth", 0.18]],
  hit: [[0, 0, 0, 0.45, "noise", 0.5], [120, 40, 0, 0.35, "sine", 0.5]],
  win: [[523, 523, 0, 0.13, "triangle", 0.4], [659, 659, 0.13, 0.13, "triangle", 0.4], [784, 784, 0.26, 0.13, "triangle", 0.4], [1047, 1047, 0.39, 0.42, "triangle", 0.4]],
  lose: [[392, 392, 0, 0.2, "triangle", 0.4], [330, 330, 0.2, 0.2, "triangle", 0.4], [262, 247, 0.4, 0.5, "triangle", 0.4]],
  drum: [[170, 50, 0, 0.26, "sine", 0.8], [0, 0, 0, 0.05, "noise", 0.2]],
  clap: [[0, 0, 0, 0.04, "noise", 0.4], [0, 0, 0.06, 0.13, "noise", 0.4]],
  bell: [[1175, 1175, 0, 0.9, "sine", 0.35], [2350, 2350, 0, 0.4, "sine", 0.12]],
  woof: [[300, 180, 0, 0.12, "sawtooth", 0.3], [320, 160, 0.2, 0.14, "sawtooth", 0.3]],
  tweet: [[2200, 3000, 0, 0.09, "sine", 0.25], [2200, 3000, 0.14, 0.09, "sine", 0.25], [2400, 3300, 0.28, 0.12, "sine", 0.25]],
  moo: [[150, 190, 0, 0.3, "sawtooth", 0.25], [190, 130, 0.3, 0.6, "sawtooth", 0.25]],
  ribbit: [[220, 320, 0, 0.08, "square", 0.2], [320, 220, 0.1, 0.1, "square", 0.2], [220, 320, 0.26, 0.08, "square", 0.2], [320, 220, 0.36, 0.1, "square", 0.2]],
  quack: [[480, 340, 0, 0.14, "sawtooth", 0.22], [480, 320, 0.2, 0.18, "sawtooth", 0.22]],
  roar: [[120, 220, 0, 0.2, "sawtooth", 0.4], [220, 70, 0.2, 0.7, "sawtooth", 0.4], [0, 0, 0.1, 0.6, "noise", 0.12]],
  buzz: [[180, 210, 0, 0.35, "sawtooth", 0.18], [210, 170, 0.35, 0.4, "sawtooth", 0.18]],
  engine: [[60, 120, 0, 0.4, "sawtooth", 0.35], [120, 180, 0.4, 0.5, "sawtooth", 0.3]],
  horn: [[440, 440, 0, 0.12, "square", 0.2], [554, 554, 0, 0.12, "square", 0.14], [440, 440, 0.2, 0.4, "square", 0.2], [554, 554, 0.2, 0.4, "square", 0.14]],
  siren: [[960, 960, 0, 0.35, "triangle", 0.3], [770, 770, 0.35, 0.35, "triangle", 0.3], [960, 960, 0.7, 0.35, "triangle", 0.3], [770, 770, 1.05, 0.35, "triangle", 0.3]],
  whistle: [[2300, 2350, 0, 0.12, "sine", 0.3], [2300, 2350, 0.18, 0.45, "sine", 0.3]],
  splash: [[0, 0, 0, 0.7, "noise", 0.4], [500, 120, 0, 0.3, "sine", 0.25]],
  drip: [[900, 1500, 0, 0.05, "sine", 0.4], [1500, 700, 0.05, 0.09, "sine", 0.3]],
  wind: [[500, 1100, 0, 0.4, "sine", 0.12], [1100, 450, 0.4, 0.7, "sine", 0.12], [0, 0, 0, 1.1, "noise", 0.08]],
  thunder: [[0, 0, 0, 0.25, "noise", 0.7], [70, 35, 0.1, 1.2, "sawtooth", 0.4], [0, 0, 0.4, 0.9, "noise", 0.25]],
  magic: [[1047, 1047, 0, 0.1, "sine", 0.25], [1319, 1319, 0.08, 0.1, "sine", 0.25], [1568, 1568, 0.16, 0.1, "sine", 0.25], [2093, 2093, 0.24, 0.1, "sine", 0.25], [2637, 2637, 0.32, 0.5, "sine", 0.25]],
  powerup: [[330, 660, 0, 0.15, "square", 0.18], [440, 880, 0.15, 0.15, "square", 0.18], [554, 1320, 0.3, 0.35, "square", 0.18]],
  down: [[1400, 140, 0, 0.8, "sine", 0.35]],
  step: [[160, 90, 0, 0.06, "sine", 0.6], [180, 100, 0.18, 0.06, "sine", 0.6]],
  door: [[260, 180, 0, 0.06, "triangle", 0.8], [260, 180, 0.18, 0.06, "triangle", 0.8]],
  camera: [[0, 0, 0, 0.03, "noise", 0.5], [0, 0, 0.08, 0.05, "noise", 0.4]],
  snare: [[0, 0, 0, 0.18, "noise", 0.5], [220, 140, 0, 0.1, "triangle", 0.5]],
  hat: [[0, 0, 0, 0.5, "noise", 0.25], [5200, 5200, 0, 0.3, "square", 0.03]],
  chord: [[523, 523, 0, 0.8, "triangle", 0.25], [659, 659, 0, 0.8, "triangle", 0.25], [784, 784, 0, 0.8, "triangle", 0.25]],
  fanfare: [[523, 523, 0, 0.12, "square", 0.16], [523, 523, 0.15, 0.12, "square", 0.16], [523, 523, 0.3, 0.12, "square", 0.16], [698, 698, 0.45, 0.35, "square", 0.16], [587, 587, 0.82, 0.15, "square", 0.16], [698, 698, 1, 0.6, "square", 0.16]],
  question: [[880, 880, 0, 0.25, "sine", 0.4], [698, 698, 0.25, 0.5, "sine", 0.4]],
  wrong: [[150, 150, 0, 0.16, "square", 0.25], [150, 150, 0.22, 0.45, "square", 0.25]],
  chime: [[659, 659, 0, 0.45, "sine", 0.35], [523, 523, 0.45, 0.45, "sine", 0.35], [587, 587, 0.9, 0.45, "sine", 0.35], [392, 392, 1.35, 0.8, "sine", 0.35]],
  meow: [[520, 880, 0, 0.16, "sawtooth", 0.14], [880, 480, 0.16, 0.36, "sawtooth", 0.14]],
};
export const soundLength = id => Math.max(...(SOUNDS[id] || SOUNDS.pop).map(n => n[2] + n[3]));
