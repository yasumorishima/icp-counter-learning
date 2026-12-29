/**
 * 野球ロボットの 絵（SVG・すべて 自前）。
 * 守備は 上から 見た グラウンド（1 マス = 100、下が ホーム、右が 一塁）。バッティングは 横から 見た ところで、球の 通り道と 打てる 所が 見える。
 */
import { BASE, FIELD } from "./ball-engine.mjs";

const mid = ([x, y]) => [x * 100 + 50, y * 100 + 50];
const move = (el, x, y, ms) => { el.style.transitionDuration = ms + "ms"; el.style.transform = `translate(${x}px, ${y}px)`; };

/** 正面を 向いた ロボット。c = 体の 色、cap = ぼうしの 色 */
const robot = (c, cap, more = "") => `<ellipse cx="0" cy="38" rx="28" ry="8" fill="#17351f" opacity="0.28"/>
  <path d="M-10 18v18M10 18v18" stroke="#2d3350" stroke-width="9" stroke-linecap="round"/>
  <rect x="-20" y="-6" width="40" height="30" rx="10" fill="${c}"/>
  <rect x="-25" y="-42" width="50" height="37" rx="15" fill="#f7f9ff" stroke="#2d3350" stroke-width="3.500"/>
  <rect x="-18" y="-32" width="36" height="18" rx="9" fill="#2d3350"/><circle cx="-8" cy="-23" r="4.500" fill="#6fe0ff"/><circle cx="8" cy="-23" r="4.500" fill="#6fe0ff"/>
  <path d="M-25 -36Q0 -62 25 -36z" fill="${cap}"/><path d="M-30 -36H22" stroke="${cap}" stroke-width="6" stroke-linecap="round"/>${more}`;
const GLOVE = '<path d="M24 0q16-10 21 4t-8 18q-14 2-16-9z" fill="#a8622c" stroke="#6e3c14" stroke-width="3"/>';
const BALL = '<circle r="11" fill="#fff" stroke="#38344f" stroke-width="2.500"/><path d="M-7 -7q5 7 0 14M7 -7q-5 7 0 14" fill="none" stroke="#e0402f" stroke-width="2"/>';

/** 投げた 球を 受ける 人の 立つ 所 */
const CATCHER = { 1: "612 350", 2: "408 84", 3: "88 350", H: "288 556" };

function drawField(set) {
  const W = FIELD.w * 100, H = FIELD.h * 100, pts = ["H", 1, 2, 3].map(k => mid(BASE[k])), [bx, by] = mid(set.ball), [hx, hy] = mid(BASE.H);
  const cells = Array.from({ length: FIELD.w * FIELD.h }, (_, i) => `<rect x="${(i % FIELD.w) * 100 + 4}" y="${Math.floor(i / FIELD.w) * 100 + 4}" width="92" height="92" rx="12"/>`).join("");
  const to = mid(BASE[set.two ? 2 : set.to]), first = mid(BASE[1]);
  return `<svg viewBox="-10 -10 ${W + 20} ${H + 20}" class="cl-room ba-field" role="img">
    <rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" rx="28" fill="#4aa862"/>
    <polygon points="${[[350, 625], [635, 350], [350, 65], [65, 350]].map(p => p.join()).join(" ")}" fill="#d9a869"/>
    <polygon points="${[[350, 480], [480, 350], [350, 220], [220, 350]].map(p => p.join()).join(" ")}" fill="#5bbb73"/>
    <g fill="#fff" fill-opacity="0.13" stroke="#fff" stroke-opacity="0.35" stroke-width="2">${cells}</g>
    <path d="M${hx} ${hy}L640 260M${hx} ${hy}L60 260" stroke="#fff" stroke-width="5"/>
    <circle cx="${to[0]}" cy="${to[1]}" r="45" fill="none" stroke="#ffcf33" stroke-width="7" stroke-dasharray="14 9"/>${set.two ? `<circle cx="${first[0]}" cy="${first[1]}" r="38" fill="none" stroke="#ffcf33" stroke-width="5" stroke-dasharray="6 9"/>` : ""}
    ${pts.map(([x, y], i) => (i ? `<rect x="${x - 17}" y="${y - 17}" width="34" height="34" rx="4" fill="#fff" stroke="#b9b4c9" stroke-width="3" transform="rotate(45 ${x} ${y})"/>` : `<path d="M${x - 19} ${y - 14}h38v18l-19 17-19-17z" fill="#fff" stroke="#b9b4c9" stroke-width="3"/>`)).join("")}
    <path d="M${hx} ${hy}L${bx} ${by}" stroke="#fff" stroke-width="5" stroke-dasharray="3 15" stroke-linecap="round"/>
    <circle cx="${bx}" cy="${by}" r="30" fill="#fff" fill-opacity="0.35"/>
    <g transform="translate(${CATCHER[set.two ? 1 : set.to]}) scale(0.72)">${robot("#8a93b8", "#2f5fb0", GLOVE)}</g>
    <g class="ba-move" data-w="run"><g transform="scale(0.8)">${robot("#ef6a4c", "#c0271c")}</g></g>
    ${set.two ? `<g class="ba-move" data-w="run2"><g transform="scale(0.8)">${robot("#ef6a4c", "#c0271c")}</g></g>` : ""}
    <g class="ba-move" data-w="me"><circle r="47" fill="#48c6ff" opacity="0.35"/>${robot("#2f7fe0", "#1b4a9c", GLOVE)}</g>
    <g class="ba-move" data-w="ball">${BALL}</g>
  </svg>`;
}

/** ランナーの 通り道。1 つ 手前の ベースから、ねらう ベースへ */
const FROM = { 1: "H", 2: 1, 3: 2, H: 3 }, SIDE = { 1: [34, 0], 2: [34, -20], 3: [-34, -20], H: [-34, 0] };
const lane = set => { const to = set.two ? 2 : set.to; return [mid(BASE[FROM[to]]), mid(BASE[to]), SIDE[to]]; };

function placeField(svg, set, p, steps, ms) {
  const at = p || { x: set.at[0], y: set.at[1], held: false, time: 0 }, [x, y] = mid([at.x, at.y]), g = k => svg.querySelector(`[data-w="${k}"]`);
  move(g("me"), x, y, ms);
  const [a, b, [sx, sy]] = lane(set), far = Math.min(1, at.time / (set.time + 1));
  move(g("run"), a[0] + (b[0] - a[0]) * far + sx, a[1] + (b[1] - a[1]) * far + sy, ms);
  // ダブルプレー: もう 1 人は ホームから 一塁へ。二塁を ふんだら、二塁の ランナーは アウト（うすく して 止める）
  if (set.two) {
    const [h, f] = [mid(BASE.H), mid(BASE[1])], out = steps.find(q => q.on);
    move(g("run2"), h[0] + (f[0] - h[0]) * far + 34, h[1] + (f[1] - h[1]) * far, ms);
    g("run").style.opacity = out ? 0.3 : 1;
    if (out) { const stop = Math.min(1, out.time / (set.time + 1)); move(g("run"), a[0] + (b[0] - a[0]) * stop + sx, a[1] + (b[1] - a[1]) * stop + sy, ms); }
  }
  const thrown = p?.to && at.held ? mid(BASE[p.to]) : null, ball = thrown || (at.held ? [x + 34, y + 4] : mid(set.ball));
  move(g("ball"), ...ball, ms);
}

// --- バッティング ---
const HIT = 268, GAP = 60, levelY = h => 275 + h * 55;
const LOOK = ["#b9c3dd", "#ffcf33"];

/** 上から 見た 小さな 図。黄色い 所には 守る 人が いない */
const ZONE = { L: [-45, -15], C: [-15, 15], R: [15, 45] }, spot = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, -Math.cos(deg * Math.PI / 180) * r];
function drawMap(gap) {
  const zone = k => { const [a, b] = ZONE[k], [x, y] = spot(a, 172), [X, Y] = spot(b, 172), [mx, my] = spot((a + b) / 2, 118); return `<path d="M0 0L${x} ${y}A172 172 0 0 1 ${X} ${Y}Z" fill="${k === gap ? "#ffcf33" : "#4aa862"}" stroke="#fff" stroke-width="4"/>${k === gap ? "" : `<g transform="translate(${mx} ${my + 6}) scale(0.62)">${robot("#8a93b8", "#c0271c")}</g>`}`; };
  return `<g transform="translate(150 196)"><path d="M-136 14H136V-186H-136Z" fill="#2f7a46" opacity="0.9"/>${["L", "C", "R"].map(zone).join("")}<path d="M0 0L-24 -24 0 -48 24 -24Z" fill="#d9a869"/><g class="ba-move" data-w="map"><circle r="13" fill="#fff" stroke="#e0402f" stroke-width="4"/></g></g>`;
}

function drawBat({ pitch, gap }) {
  const last = pitch.length - 1, X = i => HIT + (last - i) * GAP, W = 820;
  const path = [...pitch].map((h, i) => [X(i), levelY(Number(h))]);
  return `<svg viewBox="0 0 ${W} 560" class="cl-room ba-bat" role="img">
    <path d="M-2000 -2000H4000V420H-2000z" fill="#a9dcf7"/><path d="M-2000 420H4000V3000H-2000z" fill="#5bbb73"/><ellipse cx="180" cy="502" rx="160" ry="36" fill="#d9a869"/><ellipse cx="752" cy="498" rx="62" ry="28" fill="#d9a869"/>
    ${gap ? drawMap(gap) : ""}
    <rect x="${HIT - 36}" y="${levelY(1) - 28}" width="72" height="166" rx="12" fill="#fff6d2" stroke="#d99a00" stroke-width="5" stroke-dasharray="12 7"/>
    <path d="M${path.map(p => p.join(" ")).join("L")}" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="2 13" stroke-linecap="round"/>
    ${path.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="17" fill="${LOOK[+(i === last)]}" fill-opacity="0.75" stroke="#38344f" stroke-width="2.500"/>`).join("")}
    <g class="ba-move" data-w="level"><path d="M${HIT - 30} 0H${HIT + 30}" stroke="#ff8a1f" stroke-width="9" stroke-linecap="round" opacity="0.6"/></g>
    <g transform="translate(756 446) scale(1.25)">${robot("#8a93b8", "#c0271c")}</g>
    <g transform="translate(96 394) scale(2.6)">${robot("#2f7fe0", "#1b4a9c")}</g>
    <g class="ba-move" data-w="bat"><path d="M-46 0H0" stroke="#2f7fe0" stroke-width="17" stroke-linecap="round"/><g class="ba-swing" data-w="swing"><rect x="0" y="-8" width="122" height="16" rx="8" fill="#c98a45" stroke="#7a4a1c" stroke-width="3"/><circle r="13" fill="#2f7fe0" stroke="#1b4a9c" stroke-width="3"/></g></g>
    <g class="ba-move" data-w="ball"><g transform="scale(1.45)">${BALL}</g></g>
  </svg>`;
}

function placeBat(svg, { pitch }, p, steps, ms) {
  const last = pitch.length - 1, at = p || { t: 0, bat: 2, h: Number(pitch[0]) }, g = k => svg.querySelector(`[data-w="${k}"]`), swung = ["hit", "miss", "caught"].includes(p?.kind), away = p?.kind === "hit" || p?.kind === "caught";
  move(g("bat"), 172, levelY(at.bat), ms);
  move(g("level"), 0, levelY(at.bat), ms);
  const swing = g("swing");
  swing.style.transitionDuration = Math.min(ms, 160) + "ms";
  swing.style.transform = `rotate(${swung ? 0 : -72}deg)`;
  const gone = p?.kind === "look" || p?.kind === "take";
  const map = g("map");
  if (map) move(map, ...(away ? spot({ L: -30, C: 0, R: 30 }[p.aim], 150) : [0, 0]), away ? ms * 1.8 : 0);
  const ball = away ? [770, 60] : gone ? [30, levelY(at.h)] : [HIT + (last - at.t) * GAP, levelY(at.h)];
  move(g("ball"), ...ball, away ? ms * 1.8 : ms);
}

export const draw = set => (set.pitch ? drawBat(set) : drawField(set));
export const place = (svg, set, p, steps, ms) => (set.pitch ? placeBat : placeField)(svg, set, p, steps, ms);

/** 作る ときに 押す 所（バッティングは 列ごとに 5 つの 高さ） */
export const batSpot = ({ pitch }, i, h) => [HIT + (pitch.length - 1 - i) * GAP, levelY(h)];
export function batCell({ pitch }, x, y) {
  const i = pitch.length - 1 - Math.round((x - HIT) / GAP), h = Math.round((y - 275) / 55);
  return i >= 0 && i < pitch.length && h >= -1 && h <= 5 ? [i, Math.max(0, Math.min(4, h))] : null;
}

/** 場面を 作る ときの 道具の 絵 */
export const toolIcon = id => (id === "me" ? `<svg viewBox="-46 -62 92 108" class="cl-pick" aria-hidden="true">${robot("#2f7fe0", "#1b4a9c", GLOVE)}</svg>` : `<svg viewBox="-15 -15 30 30" class="cl-pick" aria-hidden="true">${BALL}</svg>`);
