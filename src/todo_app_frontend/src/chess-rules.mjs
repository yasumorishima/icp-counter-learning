/**
 * チェスの きまり。画面を もたないので、node だけで 検算できる（tests/chess-rules.test.mjs）。
 *
 * ます目: 0 = a8 … 7 = h8、56 = a1 … 63 = h1（白から 見て 左上から 右下へ）。
 * 駒: 正の 数が 白、負の 数が 黒。0 は 空き。
 * 手: from | to << 6 | 成る 駒 << 12 | 特別な 手 << 15 の 1 つの 数。
 */
export const WHITE = 1;
export const BLACK = -1;
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;

/** 特別な 手: アンパッサン・キャスリング・ポーンの 2 マス */
const EP = 1, CASTLE = 2, DOUBLE = 3;

const LETTERS = " PNBRQK";
const FILES = "abcdefgh";

export const moveFrom = m => m & 63;
export const moveTo = m => (m >> 6) & 63;
export const movePromo = m => (m >> 12) & 7;
export const isCastle = m => m >> 15 === CASTLE;
export const isEnPassant = m => m >> 15 === EP;
export const typeOf = p => Math.abs(p);
export const colorOf = p => Math.sign(p);
export const squareName = sq => FILES[sq & 7] + (8 - (sq >> 3));

// --- 行き先の 表（はじめに 1 回だけ 作る） -----------------------------------------

const ROOK_WAYS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_WAYS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ALL_WAYS = [...ROOK_WAYS, ...BISHOP_WAYS];
const KNIGHT_WAYS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];

const walk = (sq, [dr, dc], far) => {
  const out = [];
  for (let r = (sq >> 3) + dr, c = (sq & 7) + dc, n = 0; r >= 0 && r < 8 && c >= 0 && c < 8 && n < far; r += dr, c += dc, n++) out.push(r * 8 + c);
  return out;
};
const table = (ways, far) => Array.from({ length: 64 }, (_, sq) => ways.map(way => walk(sq, way, far)).filter(line => line.length));
const ROOK_RAYS = table(ROOK_WAYS, 8);
const BISHOP_RAYS = table(BISHOP_WAYS, 8);
const QUEEN_RAYS = table(ALL_WAYS, 8);
const KING_STEPS = table(ALL_WAYS, 1).map(lines => lines.flat());
const KNIGHT_STEPS = table(KNIGHT_WAYS, 1).map(lines => lines.flat());

// キャスリングが できる しるし: 1 = 白の 短い ほう・2 = 白の 長い ほう・4 = 黒の 短い ほう・8 = 黒の 長い ほう
// その ますから 動くか、その ますで 取られると、しるしが 消える
const KEEP = new Uint8Array(64).fill(15);
KEEP[60] = 15 & ~3; KEEP[63] = 15 & ~1; KEEP[56] = 15 & ~2;
KEEP[4] = 15 & ~12; KEEP[7] = 15 & ~4; KEEP[0] = 15 & ~8;

// --- 局面 ------------------------------------------------------------------

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function fromFen(fen) {
  const [rows, turn, castle, ep, half, full] = fen.split(" ");
  const st = { board: new Int8Array(64), turn: turn === "b" ? BLACK : WHITE, castle: 0, ep: -1, half: Number(half) || 0, full: Number(full) || 1, whiteKing: -1, blackKing: -1, past: [] };
  rows.split("/").forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { c += Number(ch); continue; }
      const type = LETTERS.indexOf(ch.toUpperCase());
      const white = ch === ch.toUpperCase();
      st.board[r * 8 + c] = white ? type : -type;
      if (type === K) st[white ? "whiteKing" : "blackKing"] = r * 8 + c;
      c++;
    }
  });
  [..."KQkq"].forEach((ch, i) => { if (castle.includes(ch)) st.castle |= 1 << i; });
  if (ep && ep !== "-") st.ep = (8 - Number(ep[1])) * 8 + FILES.indexOf(ep[0]);
  return st;
}

export const initialState = () => fromFen(START);

export const cloneState = st => ({ ...st, board: st.board.slice(), past: [] });

export const kingOf = (st, color) => (color === WHITE ? st.whiteKing : st.blackKing);

/** sq が color の 駒に ねらわれて いるか */
export function attacked(st, sq, color) {
  const b = st.board;
  // 白の ポーンは 上へ 進むので、ねらって いる 白の ポーンは 1 つ 下の 段に いる
  const row = (sq >> 3) + color, col = sq & 7;
  if (row >= 0 && row < 8) {
    if (col > 0 && b[row * 8 + col - 1] === color * P) return true;
    if (col < 7 && b[row * 8 + col + 1] === color * P) return true;
  }
  for (const to of KNIGHT_STEPS[sq]) if (b[to] === color * N) return true;
  for (const to of KING_STEPS[sq]) if (b[to] === color * K) return true;
  for (const [rays, type] of [[ROOK_RAYS, R], [BISHOP_RAYS, B]]) {
    for (const ray of rays[sq]) {
      for (const to of ray) {
        const p = b[to];
        if (!p) continue;
        if (p === color * type || p === color * Q) return true;
        break;
      }
    }
  }
  return false;
}

export const inCheck = (st, color) => attacked(st, kingOf(st, color), -color);

/** 駒の 動きとして 行ける 手。自分の キングが 取られる 手も まざる。takes なら 取る 手と 成る 手だけ */
export function pseudoMoves(st, takes = false) {
  const { board: b, turn } = st;
  const out = [];
  const add = (from, to, extra = 0) => out.push(from | (to << 6) | extra);
  const pawn = (from, to, flag = 0) => {
    if (to < 8 || to > 55) for (const type of [Q, N, R, B]) add(from, to, type << 12);
    else add(from, to, flag << 15);
  };
  for (let from = 0; from < 64; from++) {
    const p = b[from];
    if (!p || colorOf(p) !== turn) continue;
    const type = typeOf(p);
    if (type === P) {
      const ahead = from - turn * 8, col = from & 7;
      if (!b[ahead] && (!takes || ahead < 8 || ahead > 55)) {
        pawn(from, ahead);
        const two = ahead - turn * 8;
        if (!takes && from >> 3 === (turn === WHITE ? 6 : 1) && !b[two]) pawn(from, two, DOUBLE);
      }
      for (const side of [-1, 1]) {
        if (col + side < 0 || col + side > 7) continue;
        const to = ahead + side;
        if (b[to] && colorOf(b[to]) !== turn) pawn(from, to);
        else if (to === st.ep) pawn(from, to, EP);
      }
    } else if (type === N || type === K) {
      for (const to of (type === N ? KNIGHT_STEPS : KING_STEPS)[from]) {
        if (b[to] ? colorOf(b[to]) !== turn : !takes) add(from, to);
      }
      if (type === K && !takes) castles(st, from, add);
    } else {
      for (const ray of (type === R ? ROOK_RAYS : type === B ? BISHOP_RAYS : QUEEN_RAYS)[from]) {
        for (const to of ray) {
          if (!b[to]) { if (!takes) add(from, to); continue; }
          if (colorOf(b[to]) !== turn) add(from, to);
          break;
        }
      }
    }
  }
  return out;
}

/** キャスリング: 間が 空いて いて、いまも 通り道も ねらわれて いない とき（行き先は ほかの 手と 同じに あとで 見る） */
function castles(st, from, add) {
  const { board: b, turn } = st;
  const short = turn === WHITE ? 1 : 4, long = short * 2;
  if (!(st.castle & (short | long)) || attacked(st, from, -turn)) return;
  if (st.castle & short && !b[from + 1] && !b[from + 2] && !attacked(st, from + 1, -turn)) add(from, from + 2, CASTLE << 15);
  if (st.castle & long && !b[from - 1] && !b[from - 2] && !b[from - 3] && !attacked(st, from - 1, -turn)) add(from, from - 2, CASTLE << 15);
}

export function doMove(st, m) {
  const b = st.board, from = moveFrom(m), to = moveTo(m), promo = movePromo(m), flag = m >> 15;
  const p = b[from], color = st.turn;
  const spot = flag === EP ? to + color * 8 : to; // アンパッサンで 取る ポーンは 行き先の 1 つ 手前に いる
  st.past.push({ m, taken: b[spot], castle: st.castle, ep: st.ep, half: st.half });
  st.half = b[spot] || typeOf(p) === P ? 0 : st.half + 1;
  b[spot] = 0;
  b[from] = 0;
  b[to] = promo ? color * promo : p;
  if (typeOf(p) === K) {
    if (color === WHITE) st.whiteKing = to; else st.blackKing = to;
    if (flag === CASTLE) {
      const [corner, next] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
      b[next] = b[corner];
      b[corner] = 0;
    }
  }
  st.castle &= KEEP[from] & KEEP[to];
  st.ep = flag === DOUBLE ? to + color * 8 : -1;
  if (color === BLACK) st.full++;
  st.turn = -color;
}

export function undoMove(st) {
  const { m, taken, castle, ep, half } = st.past.pop();
  const b = st.board, from = moveFrom(m), to = moveTo(m), flag = m >> 15;
  const color = -st.turn;
  const p = movePromo(m) ? color * P : b[to];
  b[to] = 0;
  b[from] = p;
  b[flag === EP ? to + color * 8 : to] = taken;
  if (typeOf(p) === K) {
    if (color === WHITE) st.whiteKing = from; else st.blackKing = from;
    if (flag === CASTLE) {
      const [corner, next] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
      b[corner] = b[next];
      b[next] = 0;
    }
  }
  st.castle = castle;
  st.ep = ep;
  st.half = half;
  if (color === BLACK) st.full--;
  st.turn = color;
}

/** 指せる 手 */
export function legalMoves(st) {
  const me = st.turn;
  return pseudoMoves(st).filter(m => {
    doMove(st, m);
    const ok = !inCheck(st, me);
    undoMove(st);
    return ok;
  });
}

/** 数え上げ。depth 手 先までの 道すじの 数（答えが 公開されて いるので、きまりの 検算に 使える） */
export function perft(st, depth) {
  const moves = legalMoves(st);
  if (depth <= 1) return depth ? moves.length : 1;
  let n = 0;
  for (const m of moves) {
    doMove(st, m);
    n += perft(st, depth - 1);
    undoMove(st);
  }
  return n;
}

// --- 終わりかた ---------------------------------------------------------------

/** 同じ 局面かを 見る かぎ。アンパッサンは、ほんとうに 取れる ときだけ 数える（きまりの とおり） */
export function positionKey(st) {
  const ep = st.ep >= 0 && legalMoves(st).some(isEnPassant) ? st.ep : -1;
  return st.board.join("") + "|" + st.turn + "|" + st.castle + "|" + ep;
}

/** どう やっても チェックメイトに できない 駒しか のこって いない */
export function deadPosition(st) {
  let knights = 0;
  const shades = new Set();
  for (let sq = 0; sq < 64; sq++) {
    const type = typeOf(st.board[sq]);
    if (!type || type === K) continue;
    if (type === N) knights++;
    else if (type === B) shades.add(((sq >> 3) + sq) & 1);
    else return false;
  }
  // ナイト 1 つだけ、または ビショップが 全部 同じ 色の ます
  return knights ? knights === 1 && !shades.size : shades.size < 2;
}

/**
 * 終わって いれば わけを 返す。mate / stalemate / dead / fifty / repeat。まだなら null。
 * keys は はじめから いままでの positionKey（いまの 局面が 最後）。
 */
export function ending(st, keys, legal = legalMoves(st)) {
  if (!legal.length) return inCheck(st, st.turn) ? "mate" : "stalemate";
  if (deadPosition(st)) return "dead";
  if (st.half >= 100) return "fifty";
  const now = keys[keys.length - 1];
  return keys.filter(key => key === now).length >= 3 ? "repeat" : null;
}

// --- 書きかた ----------------------------------------------------------------

/** 世界で 使う 書きかた（Nf3・exd5・O-O・e8=Q#）。指す 前の 局面と、その ときの 指せる 手から 作る */
export function moveText(st, m, legal = legalMoves(st)) {
  const from = moveFrom(m), to = moveTo(m), type = typeOf(st.board[from]);
  let text;
  if (isCastle(m)) {
    text = to > from ? "O-O" : "O-O-O";
  } else {
    const takes = st.board[to] || isEnPassant(m) ? "x" : "";
    const name = squareName(from);
    let who = type === P ? (takes ? name[0] : "") : LETTERS[type];
    if (type !== P) {
      const twins = legal.filter(o => moveTo(o) === to && moveFrom(o) !== from && st.board[moveFrom(o)] === st.board[from]).map(moveFrom);
      if (twins.length) who += twins.every(sq => (sq & 7) !== (from & 7)) ? name[0] : twins.every(sq => sq >> 3 !== from >> 3) ? name[1] : name;
    }
    text = who + takes + squareName(to) + (movePromo(m) ? "=" + LETTERS[movePromo(m)] : "");
  }
  doMove(st, m);
  const check = inCheck(st, st.turn);
  const stuck = check && !legalMoves(st).length;
  undoMove(st);
  return text + (stuck ? "#" : check ? "+" : "");
}
