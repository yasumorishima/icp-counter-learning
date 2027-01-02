/**
 * チェスの 相手。きまりは chess-rules に まかせて、ここは 手の えらびかただけ。
 * 画面が 止まらない ように、いちばん 上の 手を 1 つ 調べる たびに 画面へ 制御を 返す。
 */
import {
  legalMoves, pseudoMoves, doMove, undoMove, inCheck, kingOf, typeOf, moveTo, moveFrom, movePromo,
  isEnPassant, deadPosition, positionKey, WHITE, P, N, B, R, Q,
} from "./chess-rules.mjs";

export const MATE = 100000;
const VALUE = [0, 100, 320, 330, 500, 900, 0];

// まん中に 近い ほど 大きい（0〜6）
const CENTER = Array.from({ length: 64 }, (_, sq) => 7 - Math.abs(2 * (sq >> 3) - 7) / 2 - Math.abs(2 * (sq & 7) - 7) / 2);

/** その ますに いる 駒の 点。own は 自分から 見た 場所（0 段目が いちばん 奥） */
function place(type, own, sq, late) {
  const row = own >> 3, col = sq & 7;
  if (type === P) return (6 - row) * (late ? 14 : 5) + (col > 1 && col < 6 ? CENTER[sq] * 3 : 0);
  if (type === N) return CENTER[sq] * 8 - 28 - (row === 7 ? 12 : 0);
  if (type === B) return CENTER[sq] * 5 - 14 - (row === 7 ? 12 : 0);
  if (type === R) return (row === 1 ? 20 : 0) + (row === 7 && col > 2 && col < 5 ? 8 : 0);
  if (type === Q) return CENTER[sq] * 2;
  // キング: はじめは すみに かくれ、駒が へったら まん中へ 出る
  return late ? CENTER[sq] * 8 : (row === 7 ? (col < 3 || col > 5 ? 28 : 0) : (row - 7) * 18);
}

/** 手番から 見た 点。大きいほど 手番が よい */
export function evaluate(st) {
  const b = st.board;
  let score = 0, white = 0, black = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p > P) white += VALUE[p];
    else if (p < -P) black += VALUE[-p];
  }
  const late = white + black < 2600;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p) continue;
    if (p > 0) score += VALUE[p] + place(p, sq, sq, late);
    else score -= VALUE[-p] + place(-p, sq ^ 56, sq, late);
  }
  // 駒が へって 勝って いる ときは、相手の キングを はしへ 追い、自分の キングを 近づける（そうしないと 詰ませられない）
  if (late && Math.abs(score) > 300) {
    const strong = Math.sign(score), mine = kingOf(st, strong), his = kingOf(st, -strong);
    const gap = Math.max(Math.abs((mine >> 3) - (his >> 3)), Math.abs((mine & 7) - (his & 7)));
    score += strong * ((6 - CENTER[his]) * 12 + (7 - gap) * 8);
  }
  return st.turn === WHITE ? score : -score;
}

/** 取る 手・成る 手を 先に 見る（その ほうが 早く 読み切れる） */
function order(st, moves) {
  const b = st.board;
  const points = moves.map(m => {
    const taken = isEnPassant(m) ? P : typeOf(b[moveTo(m)]);
    return (taken ? 1000 + VALUE[taken] * 10 - VALUE[typeOf(b[moveFrom(m)])] : 0) + VALUE[movePromo(m)] * 9 + CENTER[moveTo(m)] - CENTER[moveFrom(m)];
  });
  return moves.map((m, i) => i).sort((x, y) => points[y] - points[x]).map(i => moves[i]);
}

/** 時間が 来たか */
const over = ctx => {
  if ((++ctx.nodes & 1023) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
  return ctx.stop;
};

/** 取り合いが おさまるまで 読む */
function quiet(st, alpha, beta, ctx, ply, depth) {
  if (over(ctx)) return 0;
  const me = st.turn, checked = inCheck(st, me);
  if (!checked) {
    const stand = evaluate(st);
    if (stand >= beta || depth > 7) return stand;
    alpha = Math.max(alpha, stand);
  } else if (depth > 7) return evaluate(st);
  let any = false;
  for (const m of order(st, pseudoMoves(st, !checked))) {
    doMove(st, m);
    if (inCheck(st, me)) { undoMove(st); continue; }
    any = true;
    const score = -quiet(st, -beta, -alpha, ctx, ply + 1, depth + 1);
    undoMove(st);
    if (ctx.stop) return 0;
    if (score >= beta) return score;
    alpha = Math.max(alpha, score);
  }
  return checked && !any ? ply - MATE : alpha;
}

function search(st, depth, alpha, beta, ctx, ply) {
  if (over(ctx)) return 0;
  if (st.half >= 100 || deadPosition(st)) return 0;
  const me = st.turn, checked = inCheck(st, me);
  if (depth <= 0 && !checked) return quiet(st, alpha, beta, ctx, ply, 0);
  let best = -MATE * 2;
  for (const m of order(st, pseudoMoves(st))) {
    doMove(st, m);
    if (inCheck(st, me)) { undoMove(st); continue; }
    // チェックを 受けて いる ときは 1 手 深く 読む（ずっと 続かない ように、深さに 限りを 付ける）
    const score = -search(st, depth - 1 + (checked && ply < 8 ? 1 : 0), -beta, -alpha, ctx, ply + 1);
    undoMove(st);
    if (ctx.stop) return 0;
    best = Math.max(best, score);
    alpha = Math.max(alpha, score);
    if (alpha >= beta) break;
  }
  // 1 つも 動けない: チェックされて いれば 負け、いなければ 引き分け
  return best === -MATE * 2 ? (checked ? ply - MATE : 0) : best;
}

/** 強さ。弱い ほど 浅く 読み、ときどき わざと 良くない 手を えらぶ */
export const LEVELS = {
  1: { depth: 1, budget: 200, jitter: 90, blunder: 0.35 },
  2: { depth: 2, budget: 700, jitter: 20, blunder: 0.04 },
  3: { depth: 8, budget: 1600, jitter: 0, blunder: 0 },
};

const breathe = () => new Promise(resolve => setTimeout(resolve, 0));

/**
 * 手を 1 つ えらぶ。時間が 来たら、そこまでの いちばん よい 手を 返す。
 * keys は いままでの 局面の かぎ（同じ 局面に もどる 手を 引き分けと 数える）。random は 検査で 決まった 数を わたす。
 */
export async function chooseMove(st, level, { keys = [], random = Math.random, budget } = {}) {
  const cfg = LEVELS[level] || LEVELS[2];
  const root = legalMoves(st);
  if (root.length < 2) return root[0] || 0;
  if (cfg.blunder && random() < cfg.blunder) return root[Math.floor(random() * root.length)];

  const seen = new Set(keys);
  // その 手で 引き分けに なるか、前と 同じ 局面に もどる なら 0
  const fixed = new Map(root.map(m => {
    doMove(st, m);
    const same = seen.has(positionKey(st)) || (!inCheck(st, st.turn) && !legalMoves(st).length);
    undoMove(st);
    return [m, same];
  }));
  const ctx = { nodes: 0, stop: false, deadline: Date.now() + (budget || cfg.budget) };
  let moves = order(st, root), best = moves[0], breath = Date.now();
  for (let depth = 1; depth <= cfg.depth; depth++) {
    const scores = [];
    let alpha = -MATE * 2, top = -MATE * 2;
    for (const m of moves) {
      let score = 0;
      if (!fixed.get(m)) {
        doMove(st, m);
        // ゆらぎを 足す 強さでは、どの 手も ほんとうの 点を 出して から くらべる
        score = -search(st, depth - 1, -MATE * 2, cfg.jitter ? MATE * 2 : -alpha, ctx, 1);
        undoMove(st);
        if (ctx.stop) break;
        if (cfg.jitter && Math.abs(score) < MATE - 100) score += Math.floor((random() * 2 - 1) * cfg.jitter);
      }
      scores.push({ m, score });
      if (score > top) { top = score; best = m; }
      alpha = Math.max(alpha, score);
      if (Date.now() - breath > 12) { await breathe(); breath = Date.now(); }
    }
    // 途中で 時間が 来た ときも、前の 深さで いちばん よかった 手を 先頭から 見て いるので、best は 悪く ならない
    if (ctx.stop || top > MATE - 100) break;
    scores.sort((x, y) => y.score - x.score);
    moves = scores.map(x => x.m);
    await breathe();
  }
  return best;
}
