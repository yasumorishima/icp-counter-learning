/**
 * チェスの きまりの 検算。
 *   1. 数え上げ（perft）: 世界で 公開されて いる 答えと くらべる
 *   2. 外の OSS（chess.js・BSD-2-Clause）と、指せる 手・書きかた・終わりかたを 局面ごとに 全部 くらべる
 * 自分の 実装を 自分で 採点しない ため。chess.js は 開発用の 依存で、配る ものには 入らない。
 */
import { Chess } from "chess.js";
import * as C from "../src/todo_app_frontend/src/chess-rules.mjs";

let total = 0, failed = 0;
const check = (name, ok, detail = "") => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

// 答えは chessprogramming.org の Perft Results。キャスリング・アンパッサン・成り・ピンが 全部 出る 6 つの 局面
for (const [name, fen, depth, want] of [
  ["はじめ", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 4, 197281],
  ["キャスリングと ピン", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862],
  ["アンパッサンの ピン", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 5, 674624],
  ["成り", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 4, 422333],
  ["成りと チェック", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 3, 62379],
  ["中盤", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", 3, 89890],
]) {
  const st = C.fromFen(fen), before = JSON.stringify([...st.board, st.castle, st.ep, st.half, st.whiteKing, st.blackKing]);
  const got = C.perft(st, depth);
  check(`数え上げ: ${name}（${depth} 手）`, got === want, `${got}`);
  check(`もどすと 元の まま: ${name}`, before === JSON.stringify([...st.board, st.castle, st.ep, st.half, st.whiteKing, st.blackKing]));
}

// でたらめに 指した 対局を 終わりまで。毎手、指せる 手の 書きかたと 終わりかたを くらべる
let x = 7;
const random = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
let positions = 0;
const wrong = [], ends = {};
const starts = [undefined, "4k3/P6p/8/8/8/8/p6P/4K3 w - - 0 1", "4k3/8/8/8/8/8/8/4KBN1 w - - 0 1", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 90 60", "2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1", "4k3/8/8/8/8/8/5q2/7K b - - 0 1"];
for (let game = 0; game < 90; game++) {
  const fen = starts[game % starts.length];
  const oss = fen ? new Chess(fen) : new Chess(), st = fen ? C.fromFen(fen) : C.initialState();
  const keys = [C.positionKey(st)];
  for (let ply = 0; ply < 400; ply++) {
    const legal = C.legalMoves(st);
    const mine = legal.map(m => C.moveText(st, m, legal)), theirs = oss.moves();
    positions++;
    if (mine.slice().sort().join() !== theirs.slice().sort().join()) { wrong.push(oss.fen() + "\n  " + mine.filter(t => !theirs.includes(t)) + " / " + theirs.filter(t => !mine.includes(t))); break; }
    const why = C.ending(st, keys, legal);
    const want = oss.isCheckmate() ? "mate" : oss.isStalemate() ? "stalemate" : oss.isInsufficientMaterial() ? "dead" : oss.isDrawByFiftyMoves() ? "fifty" : oss.isThreefoldRepetition() ? "repeat" : null;
    if (why !== want) { wrong.push(`${oss.fen()} 終わり ${why} / ${want}`); break; }
    if (why) { ends[why] = (ends[why] || 0) + 1; break; }
    const i = Math.floor(random() * legal.length);
    oss.move(mine[i]);
    C.doMove(st, legal[i]);
    keys.push(C.positionKey(st));
  }
}
check("外の OSS と 指せる 手・書きかた・終わりかたが 全部 同じ", wrong.length === 0, `${positions} 局面 ${wrong.slice(0, 3).join("\n")}`);
check("5 つの 終わりかたが 全部 出た", ["mate", "stalemate", "dead", "fifty", "repeat"].every(k => ends[k]), JSON.stringify(ends));

console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
