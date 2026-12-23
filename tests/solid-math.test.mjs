/**
 * 立体の 計算の 検算。
 *   1. 組み立てると すきまが 無い（どの 辺も ちょうど 2 つの 面が 分け合う）
 *   2. 面・辺・頂点の 数と、体積・表面積が 公式と 合う
 *   3. ひらくと 平らで、面どうしが 重ならない
 *   4. 描く 順番が 正しい。いろいろな 向きと ひらき具合で 点を 打ち、
 *      **最後に 塗った 面が いちばん 手前か** を 直接 くらべる
 */
import {
  SOLIDS, cubeFaces, foldNet, frameEdges, makeView, nearness, normalOf, outlineCurve, project, sortFaces,
} from "../src/todo_app_frontend/src/solid-math.mjs";

let bad = 0;
const check = (name, ok, more = "") => {
  console.log((ok ? "ok    " : "FAIL  ") + name + (ok ? "" : "  " + more));
  if (!ok) bad += 1;
};
const near = (a, b) => Math.abs(a - b) < 1e-6;
const key = p => p.map(v => (Math.round(v * 1e5) / 1e5 + 0).toFixed(4)).join(",");
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function areaVector(pts) {
  let n = [0, 0, 0];
  pts.forEach((p, i) => { n = cross(p, pts[(i + 1) % pts.length]).map((v, k) => v + n[k]); });
  return n.map(v => v / 2);
}
const area = pts => Math.hypot(...areaVector(pts));
const volume = faces => Math.abs(faces.reduce((s, f) => s + dot(f.pts[0], areaVector(f.pts)) / 3, 0));

// 円柱は 36 角形で 描く。辺の 長さから 出した 正 36 角形の 面積で くらべる
const N = 36, edge = (2 * Math.PI * 1.5) / N;
const polygon = (N * edge * edge) / (4 * Math.tan(Math.PI / N));
const triangle = (Math.sqrt(3) / 4) * 9;
const WANT = {
  cube: { f: 6, e: 12, v: 8, vol: 27, area: 54 },
  cuboid: { f: 6, e: 12, v: 8, vol: 24, area: 52 },
  prism: { f: 5, e: 9, v: 6, vol: triangle * 4, area: triangle * 2 + 36 },
  cylinder: { f: N + 2, e: N * 3, v: N * 2, vol: polygon * 4, area: polygon * 2 + N * edge * 4 },
};

for (const [name, want] of Object.entries(WANT)) {
  const closed = foldNet(SOLIDS[name], 0);
  const edges = new Map(), verts = new Set();
  for (const f of closed) {
    f.pts.forEach((p, i) => {
      verts.add(key(p));
      const k = [key(p), key(f.pts[(i + 1) % f.pts.length])].sort().join(" / ");
      edges.set(k, (edges.get(k) || 0) + 1);
    });
  }
  check(`${name}: 面・辺・頂点の 数`, closed.length === want.f && edges.size === want.e && verts.size === want.v,
    `${closed.length} ${edges.size} ${verts.size}`);
  check(`${name}: すきまが 無い`, [...edges.values()].every(n => n === 2));
  check(`${name}: 体積`, near(volume(closed), want.vol), `${volume(closed)} ${want.vol}`);

  const open = foldNet(SOLIDS[name], 1);
  check(`${name}: ひらくと 平ら`, open.every(f => f.pts.every(p => near(p[2], 0))));
  check(`${name}: 展開図の 面積 = 表面積`, near(open.reduce((s, f) => s + area(f.pts), 0), want.area));
  // 面の 中の 点（まんなかへ 少し 寄せた 頂点）が ほかの 面に 入って いない
  const top = makeView(0, 90);
  const clash = open.some((f, i) => {
    const mid = [0, 1, 2].map(k => f.pts.reduce((s, p) => s + p[k], 0) / f.pts.length);
    return [mid, ...f.pts.map(p => p.map((v, k) => v + (mid[k] - v) * 0.01))]
      .some(p => open.some((g, j) => i !== j && inside(g.pts.map(q => project(top, q)), project(top, p))));
  });
  check(`${name}: 展開図の 面が 重ならない`, !clash);
}

function inside(poly, [x, y], margin = 0) {
  let sign = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const s = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / len;
    if (Math.abs(s) <= margin) return false;
    if (sign && Math.sign(s) !== sign) return false;
    sign = Math.sign(s);
  }
  return true;
}

/** 点 (x, y) での 面の 手前さ。真横から 見た 面は null */
function depthAt(face, view, x, y) {
  const n = normalOf(face.pts);
  const slope = nearness(view, n);
  if (Math.abs(slope) < 1e-3) return null;
  const [nx, ny] = project(view, n);
  const p = face.pts[0], [px, py] = project(view, p);
  return nearness(view, p) - (nx * (x - px) + ny * (y - py)) / slope;
}

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** 塗る 順 sorted の 最後の 面が、全部の 面 all の 中で いちばん 手前か */
function wrongPixels(sorted, all, view, tries) {
  const flat = sorted.map(f => f.pts.map(p => project(view, p)));
  const flatAll = all.map(f => f.pts.map(p => project(view, p)));
  const xs = flatAll.flat().map(p => p[0]), ys = flatAll.flat().map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let hit = 0, wrong = 0;
  for (let i = 0; i < tries; i += 1) {
    const at = [x0 + (x1 - x0) * rnd(), y0 + (y1 - y0) * rnd()];
    let last = -1;
    flat.forEach((poly, k) => { if (inside(poly, at, 1e-4)) last = k; });
    if (last < 0) continue;
    const shown = depthAt(sorted[last], view, ...at);
    const best = Math.max(...all.map((f, k) => {
      const d = inside(flatAll[k], at, 1e-4) ? depthAt(f, view, ...at) : null;
      return d === null ? -Infinity : d;
    }));
    if (shown === null || best === -Infinity) continue;
    hit += 1;
    if (best - shown > 1e-3) wrong += 1;
  }
  return { hit, wrong };
}

for (const name of Object.keys(WANT)) {
  let hit = 0, wrong = 0;
  for (let i = 0; i < 120; i += 1) {
    const view = makeView(rnd() * 360 - 180, rnd() * 178 - 89);
    const faces = foldNet(SOLIDS[name], i % 6 === 0 ? 0 : rnd());
    const r = wrongPixels(sortFaces(faces, view), faces, view, 60);
    hit += r.hit; wrong += r.wrong;
  }
  check(`${name}: 手前の 面が 上に 塗られる（${hit} 点）`, hit > 1000 && wrong === 0, `${wrong} 点 ちがう`);
}

{
  let hit = 0, wrong = 0, counted = true;
  for (let i = 0; i < 80; i += 1) {
    const [w, d, h] = [1, 2, 3].map(() => 1 + Math.floor(rnd() * 6));
    const n = Math.floor(rnd() * (w * d * h + 1));
    const view = makeView(rnd() * 360 - 180, rnd() * 178 - 89);
    // くらべる 相手は、置いた 積み木の 6 面 ぜんぶ（見えない 面も 省かない）
    const all = [];
    for (let k = 0; k < n; k += 1) {
      const at = [k % w, Math.floor(k / w) % d, Math.floor(k / (w * d))];
      for (const v of [makeView(30, 30), makeView(210, -30)]) {
        cubeFaces(1, 1, 1, 1, v).forEach(f => all.push({ pts: f.pts.map(p => p.map((c, j) => c + at[j])) }));
      }
    }
    if (all.length !== n * 6) counted = false;
    if (!n) continue;
    const r = wrongPixels(cubeFaces(w, d, h, n, view), all, view, 60);
    hit += r.hit; wrong += r.wrong;
  }
  check("積み木: 1 個に 6 面", counted);
  check(`積み木: 手前の 面が 上に 塗られる（${hit} 点）`, hit > 1000 && wrong === 0, `${wrong} 点 ちがう`);
  const e = frameEdges(4, 3, 2, makeView(-28, 26));
  check("箱の わく: 外がわの 辺は 横・たて・高さ が 2 本ずつ",
    [0, 1, 2].every(k => e.filter(x => x.outline && x.axis === k).length === 2));
  check("箱の わく: 12 本の うち 見えるのは 9 本", e.length === 12 && e.filter(x => x.front).length === 9);
}

{
  // 横から 見た 円柱の 左右の 線は、まんなかから 半径ぶん はなれた ところに 1 本ずつ
  const view = makeView(-28, 26);
  const plain = foldNet(SOLIDS.cylinder, 0), drawn = outlineCurve(SOLIDS.cylinder, plain, view);
  const mid = plain.flatMap(f => f.pts).reduce((s, p) => s + project(view, p)[0], 0) / plain.flatMap(f => f.pts).length;
  const added = new Set();
  drawn.forEach((f, i) => [1, 3].forEach(k => {
    if (f.lines[k] && !plain[i].lines[k] && f.group === 1) added.add((project(view, f.pts[k])[0] - mid).toFixed(2));
  }));
  const xs = [...added].map(Number).sort((a, b) => a - b);
  check("円柱: 左右の りんかくが 引かれる", xs.length === 2 && Math.abs(xs[0] + 1.5) < 0.03 && Math.abs(xs[1] - 1.5) < 0.03, xs.join(" "));
}

console.log(bad ? `\n${bad} 件 おかしい` : "\nぜんぶ 合って いる");
process.exit(bad ? 1 : 0);
