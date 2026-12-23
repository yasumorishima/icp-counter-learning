/**
 * 立体の 計算。画面も ことばも 持たない（tests/solid-math.test.mjs が node だけで 検算する）。
 *
 * 展開図の 折りかた:
 *   面は 平らな 展開図（z = 0）の 座標で 持ち、親の 面との 折り目（hinge）を 1 本 覚える。
 *   親の 面は 折り目を 左まわり（反時計）に たどるので、子は いつも 右がわに ある。
 *   折り目の まわりに 子を 起こすと +z がわ（なかみの がわ）へ 立つ。
 *   ひらき具合 open は 0 = 組み立てた 形、1 = 平らな 展開図。
 *
 * 描く 順番:
 *   面の まんなかの 遠さで 並べると、ひらく 途中で 前後が 入れかわる。
 *   BSP（面で 空間を 2 つに 分けて いく）で 並べると どの 向きでも 正しい。
 */

const RAD = Math.PI / 180;
const EPS = 1e-7;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const unit = a => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** 点 p を、a から b への 軸の まわりに deg 度 まわす */
function spin(p, a, b, deg) {
  const k = unit(sub(b, a));
  const v = sub(p, a);
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  const kv = cross(k, v), kd = dot(k, v) * (1 - c);
  return [0, 1, 2].map(i => a[i] + v[i] * c + kv[i] * s + k[i] * kd);
}

const flat = points => points.map(([x, y]) => [x, y, 0]);
const rect = (x0, y0, x1, y1) => flat([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

/** 直方体。底の 面から 4 方へ 立て、ふたは 奥の 面に つなぐ */
function boxNet(w, d, h) {
  return [
    { pts: rect(0, 0, w, d), group: 0, parent: -1 },
    { pts: rect(0, -h, w, 0), group: 1, parent: 0, hinge: flat([[0, 0], [w, 0]]), fold: 90 },
    { pts: rect(w, 0, w + h, d), group: 2, parent: 0, hinge: flat([[w, 0], [w, d]]), fold: 90 },
    { pts: rect(0, d, w, d + h), group: 1, parent: 0, hinge: flat([[w, d], [0, d]]), fold: 90 },
    { pts: rect(-h, 0, 0, d), group: 2, parent: 0, hinge: flat([[0, d], [0, 0]]), fold: 90 },
    { pts: rect(0, d + h, w, 2 * d + h), group: 0, parent: 3, hinge: flat([[w, d + h], [0, d + h]]), fold: 90 },
  ];
}

/** 正多角形の 底を 持つ 柱。側面を 横に ならべ、底は まんなかの 側面の 上下に つなぐ */
function prismNet(sides, edge, height, round) {
  const mid = Math.floor(sides / 2);
  const turn = 360 / sides;
  const faces = [{ pts: rect(0, 0, edge, height), group: 1, parent: -1 }];
  let left = 0, right = 0;
  for (let i = 1; i <= mid; i += 1) {
    faces.push({ pts: rect(-i * edge, 0, (1 - i) * edge, height), group: 1, parent: left,
      hinge: flat([[(1 - i) * edge, height], [(1 - i) * edge, 0]]), fold: turn });
    left = faces.length - 1;
    if (i >= sides - mid) continue;
    faces.push({ pts: rect(i * edge, 0, (i + 1) * edge, height), group: 1, parent: right,
      hinge: flat([[i * edge, 0], [i * edge, height]]), fold: turn });
    right = faces.length - 1;
  }
  // 円柱の 側面は 1 まいの 曲がった 面なので、中の 折り目に 線を 引かない
  if (round) {
    faces.forEach((face, i) => { face.lines = [true, i === right, true, i === left]; });
  }
  // 底の 多角形。1 つめの 辺が 側面の 上の 辺・下の 辺に ぴったり 重なる
  const base = (sx, sy, dir) => {
    const out = [];
    let x = sx, y = sy, a = dir;
    for (let i = 0; i < sides; i += 1) {
      out.push([x, y]);
      x += edge * Math.cos(a * RAD);
      y += edge * Math.sin(a * RAD);
      a += turn;
    }
    return flat(out);
  };
  faces.push({ pts: base(0, height, 0), group: 0, parent: 0, hinge: flat([[edge, height], [0, height]]), fold: 90 });
  faces.push({ pts: base(edge, 0, 180), group: 0, parent: 0, hinge: flat([[0, 0], [edge, 0]]), fold: 90 });
  return faces;
}

const ROUND = 36;

/** stand: 組み立てた ときに 立てて 見せる（側面から 作る 形は、そのままだと 寝て いる） */
export const SOLIDS = {
  cube: { net: boxNet(3, 3, 3), stand: false },
  cuboid: { net: boxNet(4, 3, 2), stand: false },
  prism: { net: prismNet(3, 3, 4, false), stand: true },
  cylinder: { net: prismNet(ROUND, (2 * Math.PI * 1.5) / ROUND, 4, true), stand: true },
};

/** ひらき具合 open（0〜1）の ときの 面。{ pts, group, lines } を 展開図と 同じ 順で 返す */
export function foldNet(solid, open) {
  const close = 1 - open;
  const { net, stand } = solid;
  return net.map(face => {
    let pts = face.pts;
    // 自分の 折り目 → 親の 折り目 → … の 順に まわす
    for (let f = face; f.parent >= 0; f = net[f.parent]) {
      const [a, b] = f.hinge;
      const deg = -f.fold * close;
      pts = pts.map(p => spin(p, a, b, deg));
    }
    if (stand) pts = pts.map(p => spin(p, [0, 0, 0], [1, 0, 0], 90 * close));
    return { pts, group: face.group, lines: face.lines || face.pts.map(() => true) };
  });
}

/** 見る 向き。right・up・toward は 画面の 右・上・手前を 指す 長さ 1 の 矢印 */
export function makeView(yaw, pitch) {
  const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD);
  const cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
  return {
    right: [cy, -sy, 0],
    up: [sy * sp, cy * sp, cp],
    toward: [-sy * cp, -cy * cp, sp],
  };
}

/** 平行投影（見取図と 同じで、平行な 辺は 平行の まま）。y は 上が プラス */
export const project = (view, p) => [dot(view.right, p), dot(view.up, p)];
export const nearness = (view, p) => dot(view.toward, p);

/** 面の 表がわの 矢印 */
export function normalOf(pts) {
  let n = [0, 0, 0];
  for (let i = 0; i < pts.length; i += 1) {
    const c = cross(pts[i], pts[(i + 1) % pts.length]);
    n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]];
  }
  return unit(n);
}

/** 面を 平面で 2 つに 切る。切り口には 線を 引かない */
function split(face, sides, front, back) {
  const f = { ...face, pts: [], lines: [] }, b = { ...face, pts: [], lines: [] };
  const n = face.pts.length;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const p = face.pts[i], q = face.pts[j], sp = sides[i], sq = sides[j], line = face.lines[i];
    if (sp >= -EPS) { f.pts.push(p); f.lines.push(sq < -EPS && sp <= EPS ? false : line); }
    if (sp <= EPS) { b.pts.push(p); b.lines.push(sq > EPS && sp >= -EPS ? false : line); }
    if ((sp > EPS && sq < -EPS) || (sp < -EPS && sq > EPS)) {
      const r = sp / (sp - sq);
      const m = [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * r);
      f.pts.push(m); f.lines.push(sp > 0 ? false : line);
      b.pts.push(m); b.lines.push(sp > 0 ? line : false);
    }
  }
  if (f.pts.length > 2) front.push(f);
  if (b.pts.length > 2) back.push(b);
}

/** 遠い ものから 順に ならべる。必要な ときは 面を 切る */
export function sortFaces(faces, view) {
  if (faces.length < 2) return faces.slice();
  const pivot = faces[0];
  const n = normalOf(pivot.pts);
  const at = dot(n, pivot.pts[0]);
  const front = [], back = [], same = [pivot];
  for (const face of faces.slice(1)) {
    const sides = face.pts.map(p => dot(n, p) - at);
    const hi = Math.max(...sides), lo = Math.min(...sides);
    if (hi <= EPS && lo >= -EPS) same.push(face);
    else if (lo >= -EPS) front.push(face);
    else if (hi <= EPS) back.push(face);
    else split(face, sides, front, back);
  }
  const f = sortFaces(front, view), b = sortFaces(back, view);
  return dot(n, view.toward) > 0 ? [...b, ...same, ...f] : [...f, ...same, ...b];
}

/** 1cm の 立方体の 6 面（外から 見て 左まわり） */
const CUBE_FACES = [
  { n: [1, 0, 0], q: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], q: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], q: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], q: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], q: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], q: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

/**
 * 横 w × たて d × 高さ h の 箱に、1cm の 積み木を count 個 置いた ときの 見える 面。
 * 横 → たて → 上の段 の 順に 置く。遠い 積み木から 順に ならんで いる。
 */
export function cubeFaces(w, d, h, count, view) {
  const has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < d && z < h
    && x + y * w + z * w * d < count;
  const order = (n, dir) => Array.from({ length: n }, (_, i) => (dir > 0 ? i : n - 1 - i));
  const seen = CUBE_FACES.filter(f => dot(f.n, view.toward) > EPS);
  const out = [];
  for (const z of order(h, view.toward[2])) {
    for (const y of order(d, view.toward[1])) {
      for (const x of order(w, view.toward[0])) {
        if (!has(x, y, z)) continue;
        for (const f of seen) {
          if (has(x + f.n[0], y + f.n[1], z + f.n[2])) continue;
          out.push({ pts: f.q.map(p => [p[0] + x, p[1] + y, p[2] + z]), group: z % 2, lines: [true, true, true, true] });
        }
      }
    }
  }
  return out;
}

/**
 * 円柱の 左右の りんかく。曲がった 面には 折り目の 線を 引かない ので、
 * 見える がわと 見えない がわの 境目に だけ 線を 足す（見取図と 同じ）。
 */
export function outlineCurve(solid, faces, view) {
  const { net } = solid;
  if (!net[0].lines) return faces;
  const facing = faces.map(f => nearness(view, normalOf(f.pts)) > 0);
  const out = faces.map(f => ({ ...f, lines: f.lines.slice() }));
  net.forEach((face, i) => {
    const p = face.parent;
    if (p < 0 || face.group !== net[p].group || facing[i] === facing[p]) return;
    const onLeft = face.pts[0][0] < net[p].pts[0][0];
    out[i].lines[onLeft ? 1 : 3] = true;
    out[p].lines[onLeft ? 3 : 1] = true;
  });
  return out;
}

/**
 * 箱の わくの 12 本。front = 手前に 見える 面の 辺（積み木の 上から 引く）。
 * outline = 見える 面と 見えない 面の 境目＝いちばん 外がわの 辺（長さを 書く ところ）。
 * axis = 0 横・1 たて・2 高さ
 */
export function frameEdges(w, d, h, view) {
  const edges = new Map();
  for (const f of CUBE_FACES) {
    const facing = dot(f.n, view.toward) > EPS;
    f.q.forEach((p, i) => {
      const q = f.q[(i + 1) % 4];
      const key = [p.join(""), q.join("")].sort().join("-");
      const old = edges.get(key);
      const scale = v => [v[0] * w, v[1] * d, v[2] * h];
      edges.set(key, {
        a: scale(p), b: scale(q), axis: [0, 1, 2].find(k => p[k] !== q[k]),
        front: facing || !!(old && old.front), outline: !!old && facing !== old.front,
      });
    });
  }
  return [...edges.values()];
}
