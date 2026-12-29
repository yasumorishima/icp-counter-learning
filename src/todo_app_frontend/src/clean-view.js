/**
 * 掃除ロボットの 部屋の 絵（SVG・すべて 自前）。1 マス = 100。上から 見た 部屋で、ロボットの 前には 目と 矢印が ある。
 * drawRoom() が 部屋を 1 回 描き、place() が ロボットと ごみだけを 動かす。
 */
import { readRoom } from "./clean-engine.mjs";

const WALL = 26;

/** となりどうしの 同じ 字（T・S）を 1 つの 大きい 家具に まとめる */
function pieces(things) {
  const left = new Set(things.map(o => o.c + o.x + "," + o.y)), out = [];
  for (const o of things) {
    if (!left.has(o.c + o.x + "," + o.y)) continue;
    let w = 1, h = 1;
    if ("TS".includes(o.c)) {
      while (left.has(o.c + (o.x + w) + "," + o.y)) w += 1;
      while (Array.from({ length: w }, (_, i) => left.has(o.c + (o.x + i) + "," + (o.y + h))).every(Boolean)) h += 1;
    }
    for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) left.delete(o.c + (o.x + i) + "," + (o.y + j));
    out.push({ ...o, w, h });
  }
  return out;
}

const DRAW = {
  T: (w, h) => `<rect x="8" y="8" width="${w * 100 - 16}" height="${h * 100 - 16}" rx="18" fill="#b9783f"/><rect x="16" y="13" width="${w * 100 - 32}" height="${h * 100 - 34}" rx="13" fill="#d99a5b"/>
    <path d="M30 ${h * 50 - 14}h${w * 100 - 60}M30 ${h * 50 + 10}h${w * 100 - 60}" stroke="#c98848" stroke-width="4" stroke-linecap="round"/>
    <circle cx="${w * 50}" cy="${h * 50 - 4}" r="21" fill="#fff"/><circle cx="${w * 50}" cy="${h * 50 - 4}" r="13" fill="#e8f1ff"/><circle cx="${w * 50 - 4}" cy="${h * 50 - 6}" r="7" fill="#ff7b6b"/><circle cx="${w * 50 + 6}" cy="${h * 50 - 1}" r="6" fill="#ffc24d"/>`,
  S: (w, h) => `<rect x="6" y="8" width="${w * 100 - 12}" height="${h * 100 - 16}" rx="24" fill="#3f6fb5"/><rect x="24" y="34" width="${w * 100 - 48}" height="${h * 100 - 52}" rx="14" fill="#6c9be0"/>
    ${Array.from({ length: w - 1 }, (_, i) => `<path d="M${(i + 1) * 100} 38V${h * 100 - 22}" stroke="#4f80c6" stroke-width="5"/>`).join("")}<rect x="32" y="40" width="36" height="32" rx="8" fill="#ffd36b" transform="rotate(-10 50 56)"/>`,
  B: () => `<rect x="14" y="16" width="72" height="70" rx="9" fill="#c98a52"/><rect x="14" y="16" width="72" height="56" rx="9" fill="#e6ae74"/><path d="M50 16v56M14 44h72" stroke="#c98a52" stroke-width="5"/><rect x="38" y="34" width="24" height="20" rx="3" fill="#f7e3c6"/>`,
  P: () => `<circle cx="50" cy="54" r="29" fill="#b65f3c"/><circle cx="50" cy="51" r="23" fill="#7b4a2e"/>${[0, 60, 120, 180, 240, 300].map((a, i) => `<ellipse cx="50" cy="28" rx="13" ry="25" fill="${i % 2 ? "#3fa66a" : "#57c283"}" transform="rotate(${a} 50 50)"/>`).join("")}<circle cx="50" cy="50" r="8" fill="#2f8a55"/>`,
  C: () => `<circle cx="50" cy="53" r="37" fill="#b9557d"/><circle cx="50" cy="49" r="35" fill="#f08db1"/><path d="M50 18v62M19 49h62" stroke="#d9729a" stroke-width="4"/><circle cx="50" cy="49" r="7" fill="#fff"/>`,
};

const DUST = [
  `<ellipse cx="50" cy="53" rx="19" ry="14" fill="#8d8798"/><circle cx="38" cy="47" r="11" fill="#a49eb0"/><circle cx="56" cy="43" r="13" fill="#b4aec0"/><circle cx="64" cy="54" r="10" fill="#9a94a6"/>`,
  `<circle cx="38" cy="44" r="8" fill="#a5672f"/><circle cx="58" cy="40" r="6" fill="#8f5726"/><circle cx="50" cy="58" r="9" fill="#b97a3e"/><circle cx="66" cy="57" r="5" fill="#a5672f"/><circle cx="33" cy="60" r="4.500" fill="#8f5726"/>`,
  `<path d="M34 38l14-6 8 12-14 7z" fill="#7a8fb0"/><path d="M52 52l15-4 4 13-13 5z" fill="#94a8c8"/><path d="M34 58l11-3 3 10-10 3z" fill="#6a7fa0"/>`,
];

const ROBOT = `<ellipse cx="0" cy="6" rx="42" ry="40" fill="#1b1836" opacity="0.22"/>
  <circle r="40" fill="#2d3350"/><path d="M-39 -8A40 40 0 0 1 39 -8L31 -8A31 31 0 0 0 -31 -8Z" fill="#48c6ff"/>
  <circle r="32" fill="#f7f9ff"/><circle r="32" fill="none" stroke="#d3daee" stroke-width="3"/>
  <path d="M0 -4l15 17H6v13H-6V13h-9z" fill="#ff8a1f"/>
  <circle cx="-13" cy="-15" r="7.500" fill="#1f2440"/><circle cx="13" cy="-15" r="7.500" fill="#1f2440"/><circle cx="-11" cy="-18" r="2.600" fill="#fff"/><circle cx="15" cy="-18" r="2.600" fill="#fff"/>`;

export function drawRoom(rows) {
  const room = readRoom(rows), W = room.w * 100, H = room.h * 100;
  const tiles = [];
  for (let y = 0; y < room.h; y += 1) for (let x = 0; x < room.w; x += 1) {
    if (!room.blocked(x, y)) tiles.push(`<rect data-t="${x},${y}" class="cl-tile" x="${x * 100 + 3}" y="${y * 100 + 3}" width="94" height="94" rx="10"/>`);
  }
  return `<svg viewBox="${-WALL} ${-WALL} ${W + WALL * 2} ${H + WALL * 2}" class="cl-room" role="img">
    <rect x="${-WALL}" y="${-WALL}" width="${W + WALL * 2}" height="${H + WALL * 2}" rx="26" class="cl-wall"/>
    <rect width="${W}" height="${H}" rx="6" class="cl-floor"/>
    ${tiles.join("")}
    ${pieces(room.things).map(o => `<g transform="translate(${o.x * 100} ${o.y * 100})">${DRAW[o.c](o.w, o.h)}</g>`).join("")}
    ${room.dirt.map((k, i) => { const [x, y] = k.split(",").map(Number); return `<g transform="translate(${x * 100} ${y * 100})"><g class="cl-dust" data-d="${k}">${DUST[i % DUST.length]}</g></g>`; }).join("")}
    <g class="cl-bot"><g class="cl-turn"><g class="cl-see" hidden></g>${ROBOT}</g></g>
    <g class="cl-hit" hidden><path d="M0 -30l8 19 20-6-12 17 17 12-21 1-1 21-12-17-17 12 6-20-19-8 20-5z" fill="#ffcf33" stroke="#e0402f" stroke-width="5" stroke-linejoin="round"/></g>
  </svg>`;
}

const SEE = { wall: 0, dirt: 0, right: 90, left: -90 };

/** p = 今の 手順（無ければ 始まり）、steps = この 部屋で ここまでの 手順、ms = 動く 時間（0 = すぐ） */
export function place(svg, rows, p, steps, ms) {
  const room = readRoom(rows), ate = new Set(steps.map(x => x.ate).filter(Boolean));
  const trail = new Set([room.start.x + "," + room.start.y, ...steps.map(x => x.x + "," + x.y)]);
  // 270 度 → 0 度で ぐるっと 逆に 回らない ように、向きは 足し引きで 数える
  const turn = room.start.d * 90 + steps.reduce((n, x) => n + (x.kind === "right" ? 90 : x.kind === "left" ? -90 : 0), 0);
  const at = p || room.start, bot = svg.querySelector(".cl-bot"), spin = svg.querySelector(".cl-turn");
  for (const g of [bot, spin]) g.style.transitionDuration = ms + "ms";
  bot.style.transform = `translate(${at.x * 100 + 50}px, ${at.y * 100 + 50}px)`;
  spin.style.transform = `rotate(${turn}deg)`;
  svg.querySelectorAll(".cl-dust").forEach(g => g.classList.toggle("is-gone", ate.has(g.dataset.d)));
  svg.querySelectorAll(".cl-tile").forEach(r => r.classList.toggle("is-done", trail.has(r.dataset.t)));
  const see = svg.querySelector(".cl-see"), check = p?.kind === "check";
  see.toggleAttribute("hidden", !check);
  if (check) {
    // センサーが 見て いる 向きの 光。壁なら 赤、空いて いれば 青、ごみが あれば 黄色
    const blocked = p.c === "wall" ? p.yes : !p.yes;
    see.innerHTML = `<path d="M-14 -36L-38 -112H38L14 -36Z" fill="${p.c === "dirt" ? (p.yes ? "#ffb300" : "#8d99b5") : blocked ? "#ff5a4a" : "#35b6ff"}" opacity="0.6" transform="rotate(${SEE[p.c]})"/>`;
  }
  const hit = svg.querySelector(".cl-hit"), bump = p?.kind === "bump";
  hit.toggleAttribute("hidden", !bump);
  if (bump) hit.setAttribute("transform", `translate(${at.x * 100 + 50 + [0, 46, 0, -46][p.d]} ${at.y * 100 + 50 + [-46, 0, 46, 0][p.d]})`);
}

/** 部屋を 作る ときの 道具の 絵。部屋の 中と 同じ 形に する */
export const toolIcon = id => `<svg viewBox="${id === "bot" ? "-46 -46 92 92" : "0 0 100 100"}" class="cl-pick" aria-hidden="true">${id === "bot" ? ROBOT : id === "." ? DUST[0] : id === " " ? '<rect x="8" y="8" width="84" height="84" rx="12" fill="#ecd0a8" stroke="#a98455" stroke-width="5" stroke-dasharray="14 9"/>' : DRAW[id](1, 1)}</svg>`;
