/**
 * ブロックの プログラムを 動かす 土台（掃除ロボット・野球ロボットで 共通）。画面なしで 動く。
 *
 * プログラムは ブロックの 並び。上から 順に 1 つずつ 実行する。
 *   { id, t: 動き }                       … 動き 1 つ（何が あるかは 遊びごと）
 *   { id, t: "repeat", n, a: [...] }      … a を n 回
 *   { id, t: "forever", a: [...] }        … a を ずっと
 *   { id, t: "if", c: 調べる もの, a: [...], b: [...] } … センサーが「はい」なら a、「いいえ」なら b
 *
 * くじ引きは 1 つも 無い。同じ プログラムと 同じ 場面なら、いつも 同じ 動きに なる。
 * 終わりまで 先に 計算し、画面は その 手順を 1 つずつ 見せるだけ（だから 止めても 進めても 結果は 変わらない）。
 */
export const REPEAT = [2, 9];
export const MAX_BLOCKS = 40;
/** 動く 命令が 無い まま、これだけ 調べ続けたら 止める */
const IDLE = 60;

export const count = list => list.reduce((n, b) => n + 1 + count(b.a || []) + count(b.b || []), 0);

export function find(list, id) {
  for (const b of list) {
    if (b.id === id) return b;
    const got = find(b.a || [], id) || find(b.b || [], id);
    if (got) return got;
  }
  return null;
}

/**
 * world = 1 つの 場面。
 *   act(動き) … 動かして { kind, …見せる こと, why: 終わる わけ } を 返す
 *   ask(調べる もの) … true / false、pose() … いまの 様子、same() … 様子を 1 つの 文字に した もの（同じなら 先も 同じ）
 */
function runOne(prog, world, no, steps) {
  const loops = [];
  let idle = 0, moves = 0, said = null;
  const push = (b, kind, more) => steps.push({ room: no, id: b.id, kind, ...world.pose(), loops: loops.map(l => ({ ...l })), ...more });
  /** 終わる わけを 返す。続く ときは null */
  function walk(list) {
    for (const b of list) {
      if (b.t === "repeat" || b.t === "forever") {
        const loop = { id: b.id, i: 0, n: b.t === "repeat" ? b.n : 0 }, seen = new Set();
        loops.push(loop);
        for (let i = 1; !loop.n || i <= loop.n; i += 1) {
          loop.i = i;
          if (!b.a.length && (idle += 1) > IDLE) return { why: "idle", id: b.id };
          const was = moves;
          const end = walk(b.a);
          if (end) return end;
          if (loop.n) continue;
          // 「ずっと」は、1 回りして 何も 変わって いなければ、この 先も 永遠に 同じ。待たせずに ここで 終わる
          if (moves === was) return { why: "idle", id: said?.id || b.id, said };
          const now = world.same();
          if (seen.has(now)) return { why: "round", id: 0 };
          seen.add(now);
        }
        loops.pop();
        continue;
      }
      if (b.t === "if") {
        const yes = world.ask(b.c);
        push(b, "check", { yes, c: b.c });
        if (!(yes ? b.a : b.b).length) said = { id: b.id, yes };
        if ((idle += 1) > IDLE) return { why: "idle", id: b.id };
        const end = walk(yes ? b.a : b.b);
        if (end) return end;
        continue;
      }
      idle = 0;
      moves += 1;
      said = null;
      const { kind = b.t, why, ...more } = world.act(b.t);
      push(b, kind, more);
      if (why) return { why, id: b.id };
    }
    return null;
  }
  return { ...(walk(prog) || { why: "left", id: 0 }), ...world.rest(), room: no };
}

/** 場面を 順に 全部。1 つでも できなかったら そこで 終わる */
export function runAll(prog, sets, open) {
  const steps = [];
  if (!prog.length) return { steps, end: { why: "empty", id: 0, room: 0, left: 0 } };
  let end = null;
  for (let i = 0; i < sets.length; i += 1) {
    end = runOne(prog, open(sets[i]), i, steps);
    if (end.why !== "clean") break;
  }
  return { steps, end };
}

/** お手本の 短い 書き方を ブロックに する。["fwd", ["repeat", 4, [...]], ["forever", [...]], ["if", "wall", [...], [...]]] */
export function build(short, next = { id: 1 }) {
  return short.map(s => {
    const id = next.id++;
    if (typeof s === "string") return { id, t: s };
    if (s[0] === "repeat") return { id, t: "repeat", n: s[1], a: build(s[2], next) };
    if (s[0] === "forever") return { id, t: "forever", a: build(s[1], next) };
    return { id, t: "if", c: s[1], a: build(s[2], next), b: build(s[3], next) };
  });
}

/**
 * はじめて 出る ブロックの 場面で、つぎに 押す 所を 光らせる ため。
 * お手本と くらべて { at: { p, k, i }, key }（ここに これを 入れる）か { num: id, n }（この 数に する）か
 * "done"（できた）か null（ちがう 組み方を して いる。口を はさまない）を 返す
 */
export function lead(prog, want, p = 0, k = "a") {
  for (let i = 0; i < Math.max(prog.length, want.length); i += 1) {
    const a = prog[i], b = want[i];
    if (!b) return null;
    if (!a) return { at: { p, k, i }, key: keyOf(b) };
    if (keyOf(a) !== keyOf(b)) return null;
    if (b.n && a.n !== b.n) return { num: a.id, n: b.n, up: a.n < b.n };
    for (const side of ["a", "b"]) {
      if (!b[side]) continue;
      const got = lead(a[side], b[side], a.id, side);
      if (got !== "done") return got;
    }
  }
  return "done";
}

/** 棚の ブロックの 名前。「もし」は 調べる ものごとに 分ける */
export const keyOf = b => (b.t === "if" ? "if-" + b.c : b.t);

/** 端末に のこした ものを 読み直す。おかしな ものが 1 つでも あれば 捨てる。keys = その 遊びに ある ブロック */
export function safe(list, keys, next = { id: 1 }, depth = 0) {
  if (!Array.isArray(list) || depth > 12) return null;
  const out = [];
  for (const b of list) {
    if (!b || !keys.includes(keyOf(b)) || next.id > MAX_BLOCKS) return null;
    const one = { id: next.id++, t: b.t };
    if (b.t === "repeat") {
      if (!Number.isInteger(b.n) || b.n < REPEAT[0] || b.n > REPEAT[1]) return null;
      one.n = b.n;
    }
    if (b.t === "if") one.c = b.c;
    if (["repeat", "forever", "if"].includes(b.t) && !(one.a = safe(b.a, keys, next, depth + 1))) return null;
    if (b.t === "if" && !(one.b = safe(b.b, keys, next, depth + 1))) return null;
    out.push(one);
  }
  return out;
}
