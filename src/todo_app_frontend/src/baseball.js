/**
 * ブロック野球の 画面。選手を ボタンでは なく ブロックで 動かし、弱い 順に 5 チームの ロボットと 戦う。
 *
 * 試合の 計算は baseball-engine、見せ方は baseball-director、絵は baseball-view。
 * ここは ブロックを 組む 所と、試合の 前後の 画面を 受け持つ。
 * 開いた ときだけ 読み込む（index.js の import()）。記録は この 端末の 中だけに のこる。
 */
import { currentLang, t, th, tm } from "./i18n";
import { rubyHtml } from "./ruby";
import { soundOn } from "./effects";
import { PROGRAMS, START, together, wordKey } from "./baseball-blocks.mjs";
import { HOME, TEAMS } from "./baseball-teams.mjs";
import { advice } from "./baseball-advice.mjs";
import { makeCamera } from "./baseball-camera";
import { createDirector } from "./baseball-director";
import { createSound } from "./baseball-sound";
import { render } from "./baseball-view";

const KEY = "baseball.v1";
/** ブロックを 組む 所が これより 広ければ、攻撃と 守りを 並べて 出す（タブレット・パソコン） */
const WIDE = 540;
const copy = v => JSON.parse(JSON.stringify(v));
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  x: svg('<path d="M5 5l14 14M19 5L5 19"/>'),
  more: svg('<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="4.4"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),
  go: svg('<path d="M7 4l12 8-12 8z" fill="currentColor"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
};

// --- 端末に のこす もの ---------------------------------------------------------

/** wins = 勝った チームの 数、prog = 勝ち抜きの ブロック、openProg = 全部 出した ときの ブロック */
const save = { wins: 0, open: false, prog: START(), openProg: START(), speed: 1 };

function valid(k, rows) {
  const P = PROGRAMS[k], has = (list, id) => P[list].some(b => b.id === id);
  return Array.isArray(rows) && rows.length > 0 && rows.length <= P.rows[4] && rows.every((r, i) => r && has("acts", r.do)
    && (!P.places || has("places", r.to))
    && (i === rows.length - 1 ? !r.if : Array.isArray(r.if) && r.if.length > 0 && r.if.length <= 2 && r.if.every(c => has("conds", c))));
}

try {
  const old = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  if (Number.isInteger(old.wins)) save.wins = Math.max(0, Math.min(5, old.wins));
  save.open = old.open === true;
  if ([1, 2, 4].includes(old.speed)) save.speed = old.speed;
  for (const name of ["prog", "openProg"]) for (const k in PROGRAMS) if (valid(k, old[name]?.[k])) save[name][k] = old[name][k];
} catch (error) { /* はじめから */ }

function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (error) { /* この 場では 遊べる */ }
}

const level = () => (save.open ? 4 : Math.min(4, save.wins));
const mine = () => (save.open ? save.openProg : save.prog);

// --- 画面の 状態 ---------------------------------------------------------------

let root = null, cv = null, ctx = null, W = 390, H = 300, ratio = 1, slow = 0;
let foe = level(), tab = "atk", wide = false, phase = "intro", paused = false;
let editing = null, fresh = "", undo = null, builtFor = "", result = null;
let raf = 0, last = 0, glow = 0, active = false, touched = -1e9;
const team = {};
const sync = () => Object.assign(team, HOME, mine());
sync();
const sound = createSound();
const game = createDirector({ sound, onTrace, onTurn, onOver, onSay });
game.cam = makeCamera();
game.speed = save.speed;
const q = s => root.querySelector(s);
const word = (k, list, id) => th(wordKey(k, list, id));

function build() {
  const look = [currentLang(), document.documentElement.dataset.ruby].join();
  if (builtFor === look) return;
  builtFor = look;
  root.innerHTML = `
    <section class="bb-stage" aria-label="${t("bb_field")}">
      <canvas id="bb-canvas" role="img" aria-label="${t("bb_field")}"></canvas>
      <div class="bb-over" id="bb-over"></div>
    </section>
    <section class="bb-desk" aria-label="${t("bb_desk")}">
      <div class="bb-bar" id="bb-bar">
        <button type="button" class="bb-tab" data-tab="atk"></button>
        <button type="button" class="bb-tab" data-tab="def">${th("bb_def")}</button>
        <button type="button" class="bb-tab" data-tab="foe"></button>
        <button type="button" class="bb-ico" id="bb-speed"></button>
        <button type="button" class="bb-ico" id="bb-pause"></button>
      </div>
      <div class="bb-progs" id="bb-progs"></div>
      <div class="bb-sheet" id="bb-sheet" role="dialog" aria-labelledby="bb-sheet-title" hidden></div>
    </section>
    <p class="sr-only" id="bb-said" role="status"></p>`;
  cv = q("#bb-canvas");
  ctx = cv.getContext("2d");
  editing = null;
  game.paused = paused;
  q("#bb-bar").addEventListener("click", onBar);
  q("#bb-progs").addEventListener("click", onBlocks);
  ["pointerdown", "touchmove", "wheel"].forEach(name => q("#bb-progs").addEventListener(name, () => { touched = performance.now(); }, { passive: true }));
  q("#bb-sheet").addEventListener("click", onSheet);
  q("#bb-over").addEventListener("click", onOverlay);
  cv.addEventListener("click", () => { sound.wake(); if (phase === "play" && !editing) setPaused(!paused); });
  watch.disconnect();
  watch.observe(q(".bb-stage"));
  watch.observe(q(".bb-desk"));
}

// --- 大きさと 毎コマの 描き直し ---------------------------------------------------

const watch = new ResizeObserver(() => { if (active) measure(); });

function measure() {
  const r = q(".bb-stage").getBoundingClientRect();
  W = Math.max(200, r.width);
  H = Math.max(160, r.height);
  cv.width = Math.round(W * ratio);
  cv.height = Math.round(H * ratio);
  const now = q(".bb-desk").clientWidth >= WIDE;
  if (now === wide) return;
  wide = now;
  if (wide && tab === "def") tab = "atk";
  draw();
}

/** 舞台と ブロックを 1 画面に おさめる。見出しまで 入れると せまい ときは、見出しを 画面の 外へ 送る */
function sizeUp() {
  if (!active) return;
  const top = root.getBoundingClientRect().top + scrollY, whole = innerHeight - top - 10;
  root.style.height = Math.max(whole >= 520 ? whole : innerHeight - 12, 300) + "px";
  short = whole < 520;
}
let short = false;
const settle = () => { if (short) root.scrollIntoView({ block: "start" }); else scrollTo(0, 0); };

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = (now - last) / 1000;
  last = now;
  sound.set(soundOn());
  game.update(Math.min(dt, 0.05));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  render(ctx, game.cam, game.S, W, H, game.time);
  // 遅い 端末では、細かさを 落として なめらかさを 守る
  slow = slow * 0.97 + (dt > 0.03 && dt < 0.5 ? 0.03 : 0);
  if (slow > 0.6 && ratio > 1) { ratio = Math.max(1, ratio - 0.5); slow = 0; measure(); }
}

// --- ブロックを 並べる ------------------------------------------------------------

const slot = (cls, k, list, id, data, ro) => (ro
  ? `<span class="bb-slot ${cls}">${word(k, list, id)}</span>`
  : `<button type="button" class="bb-slot ${cls}" ${data}>${word(k, list, id)}</button>`);

function rowHtml(k, r, i, ro, n) {
  const d = (what, j = 0) => `data-k="${k}" data-i="${i}" data-what="${what}" data-j="${j}"`;
  const place = PROGRAMS[k].places;
  const left = r.if
    ? `<span class="bb-w">${th("bb_if")}</span><span class="bb-cs">${r.if.map((c, j) => slot("is-cond", k, "conds", c, d("cond", j), ro)).join(`<span class="bb-and">${th("bb_and")}</span>`)}</span><span class="bb-w">${th("bb_then")}</span>`
    : `<span class="bb-w">${th(n > 1 ? "bb_else" : "bb_always")}</span>`;
  const more = !ro && r.if ? `<button type="button" class="bb-more" ${d("more")} aria-label="${t("bb_more")}">${ICON.more}</button>` : "";
  return `<div class="bb-row${place ? " is-pitch" : ""}${r.if ? "" : " is-last"}" data-row="${k}-${i}">${left}${slot("is-act", k, "acts", r.do, d("act"), ro)}${place ? slot("is-act", k, "places", r.to, d("place"), ro) : ""}${more}</div>`;
}

function progHtml(k, rows, ro) {
  const max = PROGRAMS[k].rows[level()];
  return `<div class="bb-prog is-${k}"><h3>${th("bb_n_" + k)}${ro ? "" : `<small>${rows.length}/${max}</small>`}</h3>${rows.map((r, i) => rowHtml(k, r, i, ro, rows.length)).join("")}${!ro && rows.length < max ? `<button type="button" class="bb-add" data-k="${k}" data-what="add">＋ ${th("bb_add")}</button>` : ""}</div>`;
}

const GROUP = { atk: ["bat", "run"], def: ["pitch", "field"] };

function draw() {
  const ro = tab === "foe", src = ro ? TEAMS[foe] : mine(), box = q("#bb-progs");
  // 相手の ブロックは、いま 向き合って いる ほうを 先に
  const foeBats = phase === "play" && game.game && game.game.half === 1;
  const groups = ro ? (foeBats ? ["atk", "def"] : ["def", "atk"]) : wide ? ["atk", "def"] : [tab];
  const old = document.activeElement, at = old && box.contains(old) ? { ...old.dataset } : null;
  const foot = `<div class="bb-foot"><button type="button" data-what="${undo ? "undo" : "reset"}">${th(undo ? "bb_undo" : "bb_reset")}</button>`
    + (phase === "play" ? `<button type="button" data-what="quit">${th("bb_quit")}</button>` : `<button type="button" data-what="open">${th(save.open ? "bb_climb" : "bb_all")}</button>`) + "</div>";
  box.classList.toggle("is-wide", wide);
  box.innerHTML = (ro ? `<p class="bb-note">${th("bb_foeNote", tm("bb_t_" + TEAMS[foe].id))}</p>` : phase === "intro" ? `<p class="bb-note">${th("bb_about")} ${th("bb_rules")}</p><p class="bb-note bb-truth"><b>${th("bb_truth")}</b> ${th("bb_truthWhy")}</p>` : "")
    + groups.map(g => `<div class="bb-col">${GROUP[g].map(k => progHtml(k, src[k], ro)).join("")}</div>`).join("")
    + (ro ? "" : foot);
  q('[data-tab="atk"]').innerHTML = th(wide ? "bb_mine" : "bb_atk");
  q('[data-tab="foe"]').innerHTML = th(wide ? "bb_foeWide" : "bb_foe");
  q("#bb-bar").classList.toggle("is-wide", wide);
  root.querySelectorAll(".bb-tab").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
  if (at) focusOn(at);
  if (fresh) { q(`[data-row="${fresh}"]`)?.classList.add("is-new"); fresh = ""; }
  bar();
  root.classList.toggle("is-card", phase !== "play");
}

/** 描き直すと 消える 目じるし（キーボードの 位置）を、同じ 所へ もどす */
function focusOn({ k, i, what, j }) {
  const same = [...root.querySelectorAll("#bb-progs button")];
  (same.find(b => b.dataset.k === k && b.dataset.i === i && b.dataset.what === what && b.dataset.j === j)
    || same.find(b => b.dataset.k === k && b.dataset.i === i) || same.find(b => b.dataset.k === k))?.focus({ preventScroll: true });
}

function bar() {
  q("#bb-speed").textContent = `×${save.speed}`;
  q("#bb-speed").setAttribute("aria-label", t("bb_speed", save.speed));
  q("#bb-pause").innerHTML = paused ? ICON.go : ICON.pause;
  q("#bb-pause").setAttribute("aria-label", t(paused ? "bb_go" : "bb_pause"));
  q("#bb-pause").disabled = phase !== "play";
}

function setPaused(on) {
  paused = on;
  game.paused = paused || !!editing;
  bar();
}

function onBar(event) {
  const b = event.target.closest("button");
  if (!b) return;
  sound.wake();
  sound.tap();
  if (b.dataset.tab) {
    close();
    tab = b.dataset.tab;
    draw();
    q("#bb-progs").scrollTop = 0;
  } else if (b.id === "bb-speed") {
    save.speed = save.speed >= 4 ? 1 : save.speed * 2;
    game.speed = save.speed;
    keep();
    bar();
  } else setPaused(!paused);
}

/** 試合で 使われた 行を 光らせる */
function onTrace({ prog, mine: own, row, trace }) {
  if (!root || editing || own === (tab === "foe")) return;
  const box = q(`.bb-prog.is-${prog}`);
  if (!box) return;
  const rows = box.querySelectorAll(".bb-row");
  if (!rows[row] || rows.length < trace.length) return;
  trace.forEach((x, i) => {
    rows[i].classList.remove("is-yes", "is-no");
    if (x !== "skip") rows[i].classList.add("is-" + x);
  });
  const view = q("#bb-progs"), r = rows[row].getBoundingClientRect(), v = view.getBoundingClientRect();
  // 読んだり 押そうと したり して いる 間は、下から 動かさない
  if (performance.now() - touched < 8000) { /* そのまま */ }
  else if (r.bottom > v.bottom) view.scrollTop += r.bottom - v.bottom + 10;
  else if (r.top < v.top) view.scrollTop += r.top - v.top - 34;
  const id = String(++glow);
  box.dataset.glow = id;
  setTimeout(() => { if (box.dataset.glow === id) rows.forEach(e => e.classList.remove("is-yes", "is-no")); }, 1500 / Math.max(1, save.speed * 0.8));
}

function onTurn(half) {
  if (tab !== "foe" && !wide) tab = half ? "def" : "atk";
  if (editing) return;
  draw();
  if (!wide) q("#bb-progs").scrollTop = 0;
}

/** 1 球ごとの 声は 多すぎるので、打席の 結果と 回の 変わり目だけ 読み上げに わたす */
const QUIET = ["bb_ball", "bb_strike", "bb_miss", "bb_foul"];
function onSay(key, args) {
  if (root && !QUIET.includes(key)) q("#bb-said").textContent = t(key, ...args);
}

function changed() {
  sync();
  keep();
}

function onBlocks(event) {
  const b = event.target.closest("button");
  if (!b) return;
  sound.wake();
  sound.tap();
  const { k, what } = b.dataset;
  if (what === "reset") {
    undo = copy(mine());
    Object.assign(mine(), START());
    changed();
    draw();
  } else if (what === "undo") {
    Object.assign(mine(), undo);
    undo = null;
    changed();
    draw();
  } else if (what === "quit") intro();
  else if (what === "open") {
    // 勝ち抜きの ブロックは そのまま とって おく
    save.open = !save.open;
    undo = null;
    foe = Math.min(foe, level());
    changed();
    intro();
  } else if (what === "add") {
    const P = PROGRAMS[k], rows = mine()[k], back = copy(rows), ok = c => c.lv <= level();
    rows.splice(rows.length - 1, 0, {
      if: [(P.conds.find(c => ok(c) && !rows.some(r => r.if?.includes(c.id))) || P.conds[0]).id],
      do: P.acts.find(a => ok(a) && a.id !== rows.at(-1).do)?.id || P.acts[0].id,
      ...(P.places ? { to: "out" } : {}),
    });
    undo = null;
    changed();
    draw();
    fresh = `${k}-${rows.length - 2}`;
    open(k, rows.length - 2, "cond", 0, back);
  } else open(k, Number(b.dataset.i), what, Number(b.dataset.j));
}

// --- えらぶ 紙 ------------------------------------------------------------------

/** いちばん 下の 行（いつも・ちがうなら）では 使えない もの。投げる 前や 打つ 前に 決める ため */
const NOT_LAST = ["steal", "fin", "fback"];

/** back = 足した ばかりの とき、選ばずに 閉じたら もどす 前の 形 */
function open(k, i, what, j, back = null) {
  editing = { k, i, what, j, back };
  game.paused = true;
  const P = PROGRAMS[k], rows = mine()[k], r = rows[i], lv = level(), sheet = q("#bb-sheet");
  const title = { cond: "bb_when", act: k === "pitch" ? "bb_which" : "bb_what", place: "bb_where", more: "bb_this" }[what];
  const wideBtn = (m, key, head = "") => `<button type="button" class="bb-long" data-m="${m}">${head}${th(key)}</button>`;
  let body;
  if (what === "more") {
    body = `<div class="bb-pick">${i > 0 ? wideBtn("up", "bb_up") : ""}${i < rows.length - 2 ? wideBtn("down", "bb_down") : ""}${wideBtn("del", "bb_del")}</div>`;
  } else {
    const list = what + "s", now = what === "cond" ? r.if[j] : what === "act" ? r.do : r.to;
    const can = P[list].filter(b => b.lv <= lv && !(what === "act" && !r.if && NOT_LAST.includes(b.id)) && !(what === "cond" && r.if.some((c, x) => x !== j && !together(k, c, b.id))));
    const next = P[list].filter(b => b.lv === lv + 1).length, later = P[list].filter(b => b.lv > lv).length;
    const about = id => `<small>${th(what === "act" ? "bb_s_" + k + "_" + id : what === "place" ? "bb_dp_" + id : "bb_d_" + (k === "bat" || k === "pitch" ? "" : k + "_") + id)}</small>`;
    body = `<div class="bb-pick${what === "cond" ? " is-cond" : ""}"><div class="bb-choices">${can.map(b => `<button type="button" data-v="${b.id}" aria-pressed="${b.id === now}">${word(k, list, b.id)}${about(b.id)}</button>`).join("")}</div>`
      + (what === "cond" && lv >= 2 ? (r.if.length < 2 ? wideBtn("and", "bb_with", "＋ ") : wideBtn("one", "bb_without")) : "")
      + (later ? `<p class="bb-locked">${next ? th("bb_locked", next) : th("bb_later", later)}</p>` : "") + "</div>";
  }
  sheet.innerHTML = `<header><h3 id="bb-sheet-title">${th(title)}</h3><button type="button" class="bb-x" data-m="close" aria-label="${t("bb_close")}">${ICON.x}</button></header>${body}`;
  sheet.hidden = false;
  q("#bb-bar").inert = q("#bb-progs").inert = true;
  (sheet.querySelector('[aria-pressed="true"]') || sheet.querySelector(".bb-long") || sheet.querySelector("button")).focus({ preventScroll: true });
}

function close(chosen = false) {
  if (!editing) return;
  const at = editing;
  if (at.back && !chosen) { mine()[at.k] = at.back; fresh = ""; changed(); }
  editing = null;
  q("#bb-sheet").hidden = true;
  q("#bb-bar").inert = q("#bb-progs").inert = false;
  game.paused = paused;
  draw();
  focusOn({ k: at.k, i: String(at.i), what: at.what, j: String(at.j) });
}

function onSheet(event) {
  const b = event.target.closest("button");
  if (!b || !editing) return;
  const { k, i, what, j, back } = editing, rows = mine()[k], r = rows[i], { m, v } = b.dataset;
  sound.wake();
  sound.put();
  if (m === "close") { close(); return; }
  if (m === "and") {
    const old = back || copy(rows);
    r.if.push(PROGRAMS[k].conds.find(c => c.lv <= level() && together(k, r.if[0], c.id)).id);
    changed();
    open(k, i, "cond", 1, old);
    return;
  }
  undo = null;
  if (m === "one") r.if.splice(j, 1);
  else if (m === "up" || m === "down") {
    const to = i + (m === "up" ? -1 : 1);
    [rows[to], rows[i]] = [rows[i], rows[to]];
    fresh = `${k}-${to}`;
  } else if (m === "del") rows.splice(i, 1);
  else if (v) {
    if (what === "cond") r.if[j] = v;
    else if (what === "act") r.do = v;
    else r.to = v;
    fresh = `${k}-${i}`;
  }
  changed();
  close(true);
}

document.addEventListener("keydown", event => { if (active && event.key === "Escape") close(); });

// --- 試合の 前と 後 ---------------------------------------------------------------

function intro() {
  close();
  phase = "intro";
  paused = game.paused = false;
  game.intro(TEAMS[foe], team);
  if (tab === "def") tab = "atk";
  introCard();
  draw();
}

function introCard() {
  const now = TEAMS[foe], name = id => t("bb_t_" + id);
  q("#bb-over").innerHTML = `<div class="bb-teams">${TEAMS.map((x, i) => {
    const shut = i > level();
    return `<button type="button" data-t="${i}" style="--c:${x.color}" aria-pressed="${i === foe}" ${shut ? "disabled" : ""} aria-label="${shut ? t("bb_notYet", name(x.id)) : name(x.id)}">${shut ? ICON.lock : i + 1}</button>`;
  }).join("")}</div>
    <div class="bb-vs"><h3>${th("bb_t_" + now.id)}<span class="bb-stars" role="img" aria-label="${t("bb_stars", now.stars)}">${"★".repeat(now.stars)}${"☆".repeat(5 - now.stars)}</span></h3>
    <p>${th("bb_says_" + now.id)}</p><p class="bb-luck">${th("bb_luck")}</p><button type="button" class="bb-go" data-go="1">${th("bb_start")}</button></div>`;
}

function onOverlay(event) {
  const b = event.target.closest("button");
  if (!b) return;
  sound.wake();
  if (b.dataset.t) { sound.tap(); foe = Number(b.dataset.t); intro(); q(`[data-t="${foe}"]`).focus({ preventScroll: true }); }
  else if (b.dataset.go) play();
  else {
    if (b.dataset.next) foe = Math.min(4, foe + 1);
    intro();
    q(".bb-go").focus({ preventScroll: true });
  }
}

function play() {
  close();
  phase = "play";
  if (tab === "foe") tab = "atk";
  q("#bb-over").innerHTML = "";
  paused = game.paused = false;
  sync();
  draw();
  settle();
  game.start(TEAMS[foe], team, (Math.random() * 2 ** 31) | 0);
}

function onOver(g) {
  close();
  phase = "over";
  const win = g.winner === 0, before = level();
  if (win && !save.open) save.wins = Math.max(save.wins, foe + 1);
  keep();
  if (win) sound.win();
  else sound.lose();
  const got = level() > before
    ? ["acts", "conds"].flatMap(list => Object.entries(PROGRAMS).flatMap(([k, P]) => P[list].filter(b => b.lv === level()).map(b => [k, list, b.id])))
    : [];
  if (got.length) sound.unlock();
  result = { win, champ: win && foe === 4, draw: g.winner < 0, score: g.score.slice(), got, called: !!g.called, tip: win ? null : advice(g, mine(), level()) };
  overCard();
  q("#bb-said").textContent = t("bb_score", t(endKey()), ...result.score);
  draw();
}

const endKey = () => (result.champ ? "bb_champ" : result.win ? "bb_win" : result.draw ? "bb_draw" : "bb_lose");

function overCard() {
  const { win, champ, score, got, tip, called } = result, more = got.length - 6;
  const line = tip && tm(tip[0], ...tip.slice(1).map(x => (x.key ? tm(x.key) : x)));
  const go = (data, key, sub) => `<button type="button" class="bb-go${sub ? " is-sub" : ""}" data-${data}="1">${th(key)}</button>`;
  q("#bb-over").innerHTML = `<div class="bb-res"><h3>${th(endKey())}<span class="bb-sc">${score[0]} − ${score[1]}</span></h3>${called ? `<p>${th("bb_called")}</p>` : ""}${got.length
    ? `<p>${th("bb_new")}</p><div class="bb-got">${got.slice(0, 6).map(([k, list, id]) => `<span class="is-${k}">${th("bb_n_" + k)}：${word(k, list, id)}</span>`).join("")}${more > 0 ? `<span>${th("bb_rest", more)}</span>` : ""}</div>`
    : line ? `<p>${rubyHtml(line)}</p>` : ""}<div class="bb-btns">${win && !champ ? go("next", "bb_next") + go("go", "bb_again", true) : go("go", "bb_again") + go("pick", "bb_choose", true)}</div></div>`;
}

// --- 出入り --------------------------------------------------------------------

export function renderBaseball() {
  root = document.getElementById("yakyu-body");
  const first = !builtFor, look = builtFor;
  active = true;
  game.S.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!raf) ratio = Math.min(2, window.devicePixelRatio || 1);
  sizeUp();
  build();
  measure();
  // ことばを 変えた ときは、試合を 続けた まま 文だけ 書き直す
  if (!first && phase === "play") settle();
  if (first) intro();
  else if (look !== builtFor) {
    if (phase === "intro") introCard();
    else if (phase === "over") overCard();
    draw();
  }
  sound.back();
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

/** ほかの 画面へ 移ったら 止める。もどると 同じ 所から 続く */
export function stopBaseball() {
  if (!active) return;
  active = false;
  cancelAnimationFrame(raf);
  raf = 0;
  sound.rest();
}

window.addEventListener("resize", () => { sizeUp(); if (active && phase === "play") settle(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) sound.rest(); else if (active) sound.back(); });
