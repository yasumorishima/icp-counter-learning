/**
 * チェスの 画面（#/chess）。きまりは chess-rules、相手の 考えは chess-ai。
 * 将棋と 同じ 使い方・同じ 見た目に そろえる（押す → 光った ますを 押す・ヒント・待った・続きから）。
 * 対局の 途中は 端末の 中だけに のこす。
 */
import * as C from "./chess-rules.mjs";
import { chooseMove, LEVELS } from "./chess-ai.mjs";
import { pieceSvg } from "./chess-view";
import { confetti, sounds } from "./effects";
import { markSvg } from "./faces";
import { t, th, tm } from "./i18n";
import { plain, setRuby } from "./ruby";

const SAVE = "chess.game.v1", STATS = "chess.stats.v1", SETUP = "chess.setup.v1";
const $ = id => document.getElementById(id);
const nameOf = p => tm("ch_pc" + C.typeOf(p));
const howOf = p => tm("ch_how" + C.typeOf(p));

const read = key => {
  try { return JSON.parse(localStorage.getItem(key)); } catch (error) { return null; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* 保存できない 端末でも 遊べる */ }
};

const OVER = { win: "sg_overWin", lose: "sg_overLose", draw: "sg_overDraw" };

let game = null; // { st, level, me, moves, texts, keys, taken, flipped, over, said }
let legal = [], picked = -1, peek = -1, hint = null, asking = null, thinking = false;
let setup = { level: 2, side: C.WHITE };
// 対局を 作り直したら 進める。前の 対局の 考えごとが あとから 来ても 混ざらない
let round = 0;

// --- 対局 -----------------------------------------------------------------------

function fresh(level, me, moves = [], flipped = false) {
  round++;
  thinking = false;
  const st = C.initialState();
  game = { st, level, me, moves: [], texts: [], keys: [C.positionKey(st)], taken: [], flipped, over: null, said: null };
  legal = C.legalMoves(st);
  rest();
  return moves.every(m => !game.over && legal.includes(m) && (apply(m, true), true));
}

function rest() {
  picked = peek = -1;
  hint = asking = null;
}

const store = () => write(SAVE, { level: game.level, me: game.me, moves: game.moves, flipped: game.flipped, over: game.over });

function apply(m, silent) {
  const { st } = game, mover = st.turn, from = C.moveFrom(m), to = C.moveTo(m), piece = st.board[from];
  const taken = C.isEnPassant(m) ? -mover * C.P : st.board[to];
  game.texts.push(C.moveText(st, m, legal));
  C.doMove(st, m);
  game.moves.push(m);
  game.keys.push(C.positionKey(st));
  game.taken.push(taken);
  game.said = mover === game.me ? null : C.isCastle(m) ? ["ch_theyCastled"] : taken ? ["ch_theyTook", piece, taken] : ["ch_theyMoved", piece, C.squareName(to)];
  legal = C.legalMoves(st);
  rest();
  const why = C.ending(st, game.keys, legal);
  if (why) {
    const result = why !== "mate" ? "draw" : mover === game.me ? "win" : "lose";
    finish(result, why === "mate" ? (result === "win" ? "ch_mateWin" : "ch_mateLose") : "ch_" + why, silent);
  } else if (!silent) {
    if (taken) (mover === game.me ? sounds.right : sounds.wrong)();
    else sounds.tick();
  }
  if (!silent) store();
}

const record = () => ({ win: 0, lose: 0, draw: 0, ...read(STATS) });

function finish(result, note, silent) {
  game.over = { result, note };
  if (silent) return;
  const stats = record();
  stats[result]++;
  write(STATS, stats);
  // ほかの 画面に いる 間に 決まったら、もどった ときに 見せる（音も 鳴らさない）
  if (!$("chess-play")?.getClientRects().length) { store(); return; }
  ({ win: sounds.levelUp, lose: sounds.wrong, draw: sounds.finish })[result]();
  store();
  showOver();
}

function showOver() {
  const { result, note } = game.over, stats = record();
  $("chess-over-face").innerHTML = markSvg({ win: "party", lose: "sprout", draw: "draw" }[result]);
  setRuby($("chess-over-title"), tm(OVER[result]));
  setRuby($("chess-over-note"), tm("sg_noteRecord", tm(note), stats.win, stats.lose, stats.draw));
  $("chess-over").classList.remove("is-hidden");
  $("chess-over").querySelector(".cta").focus();
  if (result === "win") confetti($("chess-confetti"), 80);
}

/** 相手（か ヒント）に 考えさせる。その 間に 対局が 変わって いたら 0 */
async function think(level, budget) {
  const mine = round;
  thinking = true;
  paint();
  // すぐ 指すと 見えないので 少し 待つ
  await new Promise(resolve => setTimeout(resolve, 260));
  if (mine !== round) return 0;
  const m = await chooseMove(C.cloneState(game.st), level, { keys: game.keys, budget });
  if (mine !== round) return 0;
  thinking = false;
  return m;
}

async function answer() {
  if (game.over || game.st.turn === game.me) return;
  const m = await think(game.level);
  if (!m || game.over) return;
  apply(m);
  paint();
}

async function askHint() {
  const m = await think(3, 600);
  if (!m || game.over) return;
  rest();
  hint = m;
  paint();
}

function mine(m) {
  apply(m);
  paint();
  answer();
}

/** 待った。自分の 番に もどるまで 手を もどす */
function undo() {
  const moves = game.moves.slice(0, -1);
  while (moves.length && (moves.length % 2 === 0) !== (game.me === C.WHITE)) moves.pop();
  const { level, me, flipped, over } = game;
  // 終わった あとの 待ったは、その 勝ち負けを 取り消す（1 局を 2 回 数えない）
  if (over) {
    const stats = record();
    stats[over.result] = Math.max(0, stats[over.result] - 1);
    write(STATS, stats);
  }
  fresh(level, me, moves, flipped);
  store();
  paint();
  answer();
}

// --- 盤 -------------------------------------------------------------------------

const ACROSS = window.matchMedia("(min-width: 900px) and (orientation: landscape)");

/** ますの 大きさを 整数に そろえる。横向きは 左に 盤、右に ボタン */
function size() {
  const board = $("chess-board");
  if (!board || !board.getClientRects().length) return;
  const across = ACROSS.matches, wide = $("chess-play").clientWidth - 8;
  const room = across
    ? Math.min(wide - 320, 648, innerHeight - (board.getBoundingClientRect().top + scrollY) - 16)
    : Math.min(wide, Math.max(430, Math.min(648, innerHeight - 520)));
  board.style.setProperty("--cell", Math.max(28, Math.floor(room / 8)) + "px");
}

const whiteBelow = () => (game.me === C.WHITE) !== game.flipped;
const canPlay = () => game && !game.over && !thinking && game.st.turn === game.me;

/** 選んだ 駒の 手。ok は 指せる、no は 動きは 合うが キングが 取られる */
function reach() {
  if (picked < 0) return { ok: [], no: [] };
  const ok = legal.filter(m => C.moveFrom(m) === picked).map(C.moveTo);
  return { ok, no: C.pseudoMoves(game.st).filter(m => C.moveFrom(m) === picked).map(C.moveTo).filter(to => !ok.includes(to)) };
}

function paintBoard() {
  const { st, moves } = game, { ok, no } = reach(), last = moves[moves.length - 1];
  const checked = C.inCheck(st, st.turn) ? C.kingOf(st, st.turn) : -1;
  [...$("chess-board").children].forEach((cell, i) => {
    const sq = whiteBelow() ? i : 63 - i, p = st.board[sq];
    const on = {
      "is-sel": sq === picked || sq === peek,
      "is-go": ok.includes(sq) && !p, "is-take": ok.includes(sq) && !!p, "is-no": no.includes(sq),
      "is-last": last !== undefined && (sq === C.moveFrom(last) || sq === C.moveTo(last)),
      "is-hint": !!hint && (sq === C.moveFrom(hint) || sq === C.moveTo(hint)),
      "is-check": sq === checked,
    };
    Object.entries(on).forEach(([name, yes]) => cell.classList.toggle(name, yes));
    cell.dataset.sq = sq;
    cell.setAttribute("aria-label", C.squareName(sq) + " " + plain(p ? tm(C.colorOf(p) === game.me ? "ch_mine" : "ch_theirs", nameOf(p)) : tm("ch_empty"))
      + (sq === picked ? t("ch_isPicked") : ok.includes(sq) ? t(p ? "ch_isTake" : "ch_isGo") : ""));
    // 駒が 変わった ますだけ 書き直す
    const want = `${p}|${i > 55 ? C.squareName(sq)[0] : ""}|${i % 8 ? "" : C.squareName(sq)[1]}`;
    if (cell.dataset.has === want) return;
    cell.dataset.has = want;
    const [, file, rank] = want.split("|");
    cell.innerHTML = (rank && `<i class="ch-rank">${rank}</i>`) + (file && `<i class="ch-file">${file}</i>`) + (p ? pieceSvg(p) : "");
  });
}

function helpText() {
  const { st } = game;
  if (hint) return tm("ch_hint", nameOf(st.board[C.moveFrom(hint)]), C.squareName(C.moveTo(hint)));
  if (peek >= 0) return tm("ch_theirHow", nameOf(st.board[peek]), howOf(st.board[peek]));
  if (picked < 0) {
    if (game.over) return tm(game.over.note);
    const twice = game.keys.filter(key => key === game.keys[game.keys.length - 1]).length === 2;
    const said = twice ? tm("ch_rep2") : game.said && tm(game.said[0], game.said[1] && nameOf(game.said[1]), typeof game.said[2] === "number" ? nameOf(game.said[2]) : game.said[2]);
    return canPlay() ? (said ? tm("sg_join", said, tm("sg_pickPiece")) : tm("sg_pickPiece")) : said || "";
  }
  const p = st.board[picked], king = C.typeOf(p) === C.K, { ok, no } = reach();
  const from = legal.filter(m => C.moveFrom(m) === picked);
  const why = no.length ? tm(king ? "ch_whyKing" : "ch_whyOther") : "";
  if (!ok.length) {
    if (king) return tm("ch_surrounded");
    if (C.inCheck(st, game.me)) return tm("ch_otherPiece");
    return no.length ? tm("sg_join", tm("sg_cantMoveNow", nameOf(p)), why) : tm("sg_noSquares", nameOf(p));
  }
  const more = from.some(C.isCastle) ? tm("ch_canCastle") : why;
  if (from.some(C.isEnPassant)) return tm("sg_howLine", nameOf(p), tm("ch_canPassant"));
  return more ? tm("ch_howMore", nameOf(p), howOf(p), more) : tm("sg_howLine", nameOf(p), howOf(p));
}

/** いまの ようすを 1 行で。2 行に なると 下の ボタンが 動くので、長い ことは helpText に 出す */
function statusText() {
  const { st, over, me } = game, my = st.turn === me;
  if (over) return tm(OVER[over.result]); // わけは 長いので 下の 説明に 出す
  if (thinking) return tm(my ? "sg_hintThinking" : "sg_thinking");
  const { ok } = reach();
  if (ok.length) { // 駒を 選んだら、次に 押す 所を 言う
    const take = ok.filter(sq => st.board[sq]).length;
    return tm(!take ? "ch_tapGo" : take < ok.length ? "ch_tapBoth" : "ch_tapTake");
  }
  return C.inCheck(st, st.turn) ? tm(my ? "ch_check" : "ch_gaveCheck") : tm(my ? "sg_yourTurn" : "sg_theirTurn");
}

/** 取った 駒。強い ものから ならべる。スマホでは 種類ごとに 1 つと 数だけ 見せる（段が ふえて 盤が 下がらない ように） */
function paintTaken(id, color, label) {
  const list = game.taken.filter(p => p && C.colorOf(p) === -color).sort((a, b) => Math.abs(b) - Math.abs(a)), kinds = [...new Set(list)];
  $(id).innerHTML = `<span class="hand-owner">${th(label)}</span>` + (list.length ? `<span class="ch-taken" role="img" aria-label="${list.map(p => plain(nameOf(p))).join(" ")}">${kinds.map(p => `<span class="ch-kind">${list.filter(q => q === p).map(pieceSvg).join("")}<b>×${list.filter(q => q === p).length}</b></span>`).join("")}</span>` : `<span class="hand-none">${th("sg_handNone")}</span>`);
}

let away = ""; // 押せなく なって フォーカスが 消えた ボタン

function paint() {
  if (!game || !$("chess-play")) return;
  const at = document.activeElement?.id;
  paintBoard();
  paintTaken("chess-theirs", -game.me, "ch_theirTaken");
  paintTaken("chess-mine", game.me, "ch_myTaken");
  const status = $("chess-status");
  setRuby(status, statusText());
  status.className = "shogi-status" + (game.over ? " is-over" : C.inCheck(game.st, game.st.turn) ? " is-check" : "");
  setRuby($("chess-help"), helpText());
  $("chess-moves").innerHTML = game.texts.map((text, i) => `<li><span>${i + 1}</span>${text}</li>`).join("");
  $("chess-undo").disabled = thinking || !game.moves.some((m, i) => (i % 2 === 0) === (game.me === C.WHITE));
  $("chess-hint").disabled = !canPlay();
  $("chess-resign").classList.toggle("is-hidden", !!game.over);
  $("chess-next").classList.toggle("is-hidden", !game.over);
  // キーボードで 押した ボタンは、また 押せる ように なったら そこへ もどす
  if (at && $(at)?.disabled) away = at;
  if (away && !$(away)?.disabled) {
    if (document.activeElement === document.body || document.activeElement?.id === away) $(away)?.focus();
    away = "";
  }
  $("chess-promote").classList.toggle("is-hidden", !asking);
  size();
}

// --- 画面の 骨組み ------------------------------------------------------------------

const ghost = (id, key, act) => `<button type="button" id="chess-${id}" class="btn-ghost" data-act="${act || id}">${th(key)}</button>`;
const seg = (kind, value, on, key) => `<button type="button" class="shogi-seg-btn${on ? " is-on" : ""}" aria-pressed="${on}" data-${kind}="${value}">${key}</button>`;

function drawSetup() {
  const stats = read(STATS) && record(), saved = read(SAVE);
  const again = saved && Array.isArray(saved.moves) && saved.moves.length && !saved.over;
  const open = $("chess-body").querySelector(".shogi-guide")?.open ?? !stats; // はじめての ときは 駒の 動きを 開いて おく
  $("chess-body").innerHTML = `<div id="chess-setup" class="panel panel-center">
    <nav class="game-tabs"><a href="#/shogi">${th("c_shogiTitle")}</a><a href="#/chess" aria-current="page">${th("ch_title")}</a></nav>
    <p class="lede">${th("ch_lede")}</p>
    <p class="shogi-field-label">${th("c_shogiStrength")}</p>
    <div class="shogi-seg">${[1, 2, 3].map(n => seg("level", n, setup.level === n, th("sg_lv" + n))).join("")}</div>
    <p class="shogi-field-label">${th("ch_side")}</p>
    <div class="shogi-seg">${[[C.WHITE, "ch_white"], [C.BLACK, "ch_black"]].map(([side, key]) => seg("side", side, setup.side === side, pieceSvg(side * C.K) + `<span>${th(key)}</span>`)).join("")}</div>
    <button type="button" id="chess-start" class="cta" data-act="start"><span class="cta-label">${th("c_shogiStart")}</span></button>
    ${again ? `<p class="shogi-resume">${ghost("resume", "c_shogiResume")}</p>` : ""}
    ${stats ? `<p class="shogi-record">${th("sg_record", stats.win, stats.lose, stats.draw)}</p>` : ""}
    <details class="shogi-guide"${open ? " open" : ""}><summary>${th("c_shogiHowTo")}</summary><div class="shogi-guide-body">
      <p><b>${th("ch_pieces")}</b></p>
      <ul class="ch-list">${[1, 2, 3, 4, 5, 6].map(n => `<li>${pieceSvg(n)}<span><b>${th("ch_pc" + n)}</b><br>${th("ch_how" + n)}</span></li>`).join("")}</ul>
      ${[1, 2, 3, 4, 5, 6].map(n => `<p><b>${th(`ch_g${n}Head`)}</b>　<span>${th("ch_g" + n)}</span></p>`).join("")}
      <p><b>${th("c_shogiHow8Head")}</b>　<span>${th("c_shogiHow8")}</span></p>
    </div></details>
    <p><a class="btn-ghost" href="#/">${th("c_back")}</a></p>
  </div>`;
}

function drawGame() {
  $("chess-body").innerHTML = `<div id="chess-play">
    <div class="shogi-bar">${ghost("quit", "c_shogiQuit")}<span class="shogi-chip">${th("ch_chip", tm("sg_lv" + game.level), tm(game.me === C.WHITE ? "ch_whiteShort" : "ch_blackShort"))}</span>${ghost("flip", "c_shogiFlip")}</div>
    <div id="chess-theirs" class="hand-row"></div>
    <div class="board-wrap"><div id="chess-board" class="chess-board" role="group" aria-label="${t("ch_boardName")}">${'<button type="button" class="csq"></button>'.repeat(64)}</div></div>
    <div id="chess-mine" class="hand-row"></div>
    <p id="chess-status" class="shogi-status" role="status"></p>
    <p id="chess-help" class="shogi-help" role="status"></p>
    <div class="shogi-actions">${ghost("hint", "c_shogiHint")}${ghost("undo", "c_shogiUndo")}${ghost("resign", "c_shogiResign")}${ghost("next", "c_shogiAgain", "again")}</div>
    <details class="shogi-kifu"><summary>${th("c_shogiMoves")}</summary><ol id="chess-moves" class="kifu-list"></ol></details>
  </div>
  <div id="chess-promote" class="shogi-modal is-hidden" role="dialog" aria-modal="true" aria-label="${t("ch_promoteAsk")}"><div class="shogi-modal-box">
    <h3 class="panel-title">${th("ch_promoteAsk")}</h3><p class="lede">${th("ch_promoteNote")}</p>
    <div class="ch-promote">${[C.Q, C.R, C.B, C.N].map(type => `<button type="button" data-promo="${type}">${pieceSvg(type * game.me)}<span>${th("ch_pc" + type)}</span></button>`).join("")}</div>
  </div></div>
  <div id="chess-over" class="shogi-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="chess-over-title"><div class="shogi-modal-box">
    <canvas id="chess-confetti" class="result-confetti" aria-hidden="true"></canvas>
    <div id="chess-over-face" class="result-face"></div><h3 id="chess-over-title" class="panel-title"></h3><p id="chess-over-note" class="lede"></p>
    <div class="shogi-modal-actions"><button type="button" class="cta" data-act="again"><span class="cta-label">${th("c_shogiAgain")}</span></button>${ghost("see", "c_shogiSeeBoard")}</div>
  </div></div>`;
  scrollTo(0, 0); // 用意の 画面を 下まで 見て いても、盤は 上から 見せる
  paint();
}

// --- 押した とき ------------------------------------------------------------------

function onSquare(sq) {
  if (!canPlay()) return;
  const moves = picked < 0 ? [] : legal.filter(m => C.moveFrom(m) === picked && C.moveTo(m) === sq);
  if (moves.length === 1) { mine(moves[0]); return; }
  if (moves.length) {
    asking = moves;
    paint();
    $("chess-promote").querySelector("button").focus();
    return;
  }
  const p = game.st.board[sq], own = p && C.colorOf(p) === game.me, again = sq === picked || sq === peek;
  rest();
  if (p && !again) { if (own) picked = sq; else peek = sq; }
  paint();
}

function cancelAsk() {
  rest();
  paint();
  setRuby($("chess-help"), tm("sg_promoteCancel"));
}

const begin = (level, me) => {
  fresh(level, me);
  store();
  drawGame();
  answer();
};

const ACTS = {
  start: () => begin(setup.level, setup.side),
  again: () => begin(game.level, game.me),
  resume() {
    const saved = read(SAVE);
    // こわれた 保存で 止まらない ように、形を 見て から 読む
    const good = saved && LEVELS[saved.level] && [C.WHITE, C.BLACK].includes(saved.me) && Array.isArray(saved.moves) && fresh(saved.level, saved.me, saved.moves, !!saved.flipped);
    if (!good) {
      game = null;
      try { localStorage.removeItem(SAVE); } catch (error) { /* 消せなくても 続けられる */ }
      drawSetup();
      return;
    }
    drawGame();
    if (game.over) showOver(); else answer();
  },
  quit() { round++; thinking = false; game = null; drawSetup(); scrollTo(0, 0); },
  flip() { game.flipped = !game.flipped; store(); paint(); },
  hint: askHint,
  undo,
  resign() { round++; thinking = false; rest(); finish("lose", "sg_resigned"); paint(); },
  see() { if (game.over) game.over.seen = true; $("chess-over").classList.add("is-hidden"); },
};

function listen() {
  const body = $("chess-body");
  body.dataset.on = "1";
  const saved = read(SETUP);
  if (saved && LEVELS[saved.level]) setup = { level: saved.level, side: saved.side === C.BLACK ? C.BLACK : C.WHITE };
  body.addEventListener("click", event => {
    const el = event.target.closest("button");
    if (!el) { if (event.target.id === "chess-promote") cancelAsk(); return; }
    const { sq, act, level, side, promo } = el.dataset;
    if (sq) onSquare(Number(sq));
    else if (act) ACTS[act]();
    else if (promo && asking) mine(asking.find(m => C.movePromo(m) === Number(promo)));
    else if (level || side) {
      if (level) setup.level = Number(level); else setup.side = Number(side);
      write(SETUP, setup);
      drawSetup();
      body.querySelector(level ? `[data-level="${level}"]` : `[data-side="${side}"]`).focus();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !game) return;
    if (asking) cancelAsk(); else ACTS.see();
  });
  window.addEventListener("resize", size);
}

/** 画面に 出す とき。対局が のこって いれば その 続き、なければ 用意の 画面 */
export function renderChess() {
  if (!$("chess-body").dataset.on) listen();
  if (game) drawGame();
  else drawSetup();
  if (game?.over && !game.over.seen) showOver();
}
