/**
 * 掃除ロボットの 画面。ブロックを 並べて、部屋の ごみを 全部 取らせる。
 *
 * - 計算は clean-engine（先に 終わりまで 計算し、ここは 手順を 1 つずつ 見せる）、部屋は clean-rooms、絵は clean-view
 * - ブロックは 押すと「次は ここに 入る」の 所に 入る。引っぱらなくて いい（タブレットと 読み上げの ため）
 * - 「スタート」か「1つずつ」を 押すまで、何も 動かない。組む 時間に 限りは 無い
 * - 開いた ときだけ 読み込む（index.js の import()）。記録は この 端末の 中だけに のこる
 */
import { currentLang, t, th, tm } from "./i18n";
import { rubyHtml } from "./ruby";
import { sounds } from "./effects";
import { MAX_BLOCKS, REPEAT, ROOMS, build, count, find, keyOf, lead, readRoom, run, safe } from "./clean-engine.mjs";
import { drawRoom, place } from "./clean-view";

const KEY = "clean-robot.v1";
const SPEEDS = [1, 2, 4, 8];
const MS = { fwd: 480, right: 480, left: 480, check: 380, bump: 480 };
const GROUPS = ["order", "loop", "sensor"];
const ICON = {
  fwd: '<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500"/>',
  right: '<path d="M6 20v-7a5 5 0 0 1 5-5h8M14.500 3.500L19 8l-4.500 4.500"/>',
  left: '<path d="M18 20v-7a5 5 0 0 0-5-5H5M9.500 3.500L5 8l4.500 4.500"/>',
  repeat: '<path d="M5 11a7 7 0 0 1 12-4l2 2M19 4v5h-5M19 13a7 7 0 0 1-12 4l-2-2M5 20v-5h5"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  del: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M6 9l6 6 6-6"/>',
};
/** 同じ 中身なら 書き直さない。作り直すと、ちょうど 押して いた ボタンが 消えて、押した ことに ならない */
const drawn = new WeakMap();
const fill = (el, html) => { if (drawn.get(el) !== html) { el.innerHTML = html; drawn.set(el, html); } };

const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
const iconOf = key => svg(key.startsWith("if-") ? "eye" : key === "forever" ? "repeat" : key);
const nameOf = b => tm("cl_b_" + keyOf(b));

let root = null, active = false;
const save = load();
/** 組んで いる プログラム・次に 入る 所・選んで いる ブロック・1 つ 前まで */
let prog, at, picked = 0, past = [], nextId = 1;
/** mode: edit（始める 前）/ run / pause / end。step は 見せ終わった 手順の 数 */
let mode = "edit", plan = null, step = 0, timer = 0, turn = 0, shown = -1;
let hint = 0, sheet = false, note = "";

function load() {
  let got = {};
  try { got = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (error) { /* こわれて いたら はじめから */ }
  const out = { at: Number.isInteger(got.at) && ROOMS[got.at] ? got.at : 0, speed: SPEEDS.includes(got.speed) ? got.speed : 1, best: {}, prog: {}, seen: {} };
  for (const s of ROOMS) {
    if ([1, 2].includes(got.best?.[s.id])) out.best[s.id] = got.best[s.id];
    if (got.seen?.[s.id] === true) out.seen[s.id] = true;
    const p = safe(got.prog?.[s.id]);
    if (p?.length) out.prog[s.id] = p;
  }
  return out;
}

function store() {
  save.prog[stage().id] = prog;
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (error) { /* のこせなくても 遊べる */ }
}

const stage = () => ROOMS[save.at];
const q = sel => root.querySelector(sel);
const listAt = c => (c.p ? find(prog, c.p)?.[c.k] : prog);

function openRoom(i) {
  save.at = i;
  prog = safe(save.prog[stage().id] || []) || [];
  nextId = 1 + Math.max(0, ...ids(prog));
  at = tail();
  picked = 0; past = []; hint = 0; sheet = false; note = "";
  rewind();
  store();
}

/** 次に 入る 所の はじめ。「ずっと」の 後ろに 置いても 動かないので、その 中の 終わりに する */
function tail() {
  let c = { p: 0, k: "a", i: prog.length };
  for (let b = prog.at(-1); b?.t === "forever"; b = b.a.at(-1)) c = { p: b.id, k: "a", i: b.a.length };
  return c;
}

const ids = list => list.flatMap(b => [b.id, ...ids(b.a || []), ...ids(b.b || [])]);

/** ロボットと ごみを はじめに もどす */
function rewind() {
  clearTimeout(timer);
  mode = "edit"; plan = null; step = 0; shown = -1;
}

// --- 組む --------------------------------------------------------------------

/** プログラムを 変える 前に 呼ぶ。動かした 後なら 部屋も はじめに もどす */
function edit() {
  past.push(JSON.stringify([prog, at]));
  if (past.length > 60) past.shift();
  note = "";
  delete save.seen[stage().id];
  rewind();
}

function add(key) {
  if (count(prog) >= MAX_BLOCKS) { note = "cl_full"; return; }
  edit();
  const [type, c] = key.split("-"), b = { id: nextId++, t: type };
  if (type === "repeat") b.n = REPEAT[0];
  if (c) b.c = c;
  if (type === "repeat" || type === "forever" || c) b.a = [];
  if (c) b.b = [];
  listAt(at).splice(at.i, 0, b);
  // 入れものの ブロックを 置いたら、次は その 中へ
  at = b.a ? { p: b.id, k: "a", i: 0 } : { ...at, i: at.i + 1 };
  picked = 0;
  sounds.tick();
}

/** ブロックの ある 所 { p, k, i } */
function whereIs(id, list = prog, p = 0, k = "a") {
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].id === id) return { p, k, i };
    const got = whereIs(id, list[i].a || [], list[i].id, "a") || whereIs(id, list[i].b || [], list[i].id, "b");
    if (got) return got;
  }
  return null;
}

function remove(id) {
  edit();
  at = whereIs(id);
  listAt(at).splice(at.i, 1);
  picked = 0;
}

function undo() {
  if (!past.length) return;
  [prog, at] = JSON.parse(past.pop());
  picked = 0; note = "";
  rewind();
}

// --- 動かす ------------------------------------------------------------------

function begin() {
  if (plan) return true;
  plan = run(prog, stage().rooms);
  step = 0;
  if (plan.end.why !== "empty") return true;
  plan = null; note = "cl_e_empty";
  return false;
}

/** 手順を 1 つ 見せる。終わったら false */
function forward() {
  if (step >= plan.steps.length) return finish();
  step += 1;
  const p = plan.steps[step - 1];
  if (p.kind === "bump") sounds.wrong();
  else if (p.ate) sounds.tick();
  if (step >= plan.steps.length) return finish();
  return true;
}

function finish() {
  mode = "end";
  if (plan.end.why === "clean" && !save.seen[stage().id]) {
    const got = count(prog) <= stage().par ? 2 : 1;
    save.best[stage().id] = Math.max(got, save.best[stage().id] || 0);
  }
  if (plan.end.why === "clean") sounds.finish();
  store();
  return false;
}

function tick() {
  clearTimeout(timer);
  if (mode !== "run") return;
  const go = forward();
  paint();
  if (go) timer = setTimeout(tick, MS[plan.steps[step - 1].kind] / save.speed + 60 / save.speed);
}

const act = {
  start() { picked = 0; hint = 0; if (begin()) { mode = "run"; note = ""; paint(); timer = setTimeout(tick, 260); return; } },
  step() { picked = 0; hint = 0; if (begin()) { mode = "pause"; note = ""; forward(); } },
  pause() { clearTimeout(timer); mode = "pause"; },
  go() { mode = "run"; paint(); timer = setTimeout(tick, 120); },
  back() { rewind(); },
  again() { rewind(); act.start(); },
  speed() { save.speed = SPEEDS[(SPEEDS.indexOf(save.speed) + 1) % SPEEDS.length]; store(); },
  prev() { openRoom(save.at - 1); },
  next() { openRoom(save.at + 1); },
  rooms() { sheet = true; },
  close() { sheet = false; },
  hint() { hint = 1; note = ""; },
  answer() { edit(); prog = build(stage().best); nextId = 1 + Math.max(...ids(prog)); at = tail(); save.seen[stage().id] = true; picked = 0; hint = 0; },
  undo, clear() { edit(); prog = []; at = { p: 0, k: "a", i: 0 }; picked = 0; },
};

// --- 描く --------------------------------------------------------------------

/** 次に 押す 所を 光らせる（新しい ブロックが はじめて 出る 部屋だけ） */
function leading() {
  if (!stage().lead || mode !== "edit" || save.best[stage().id]) return null;
  const go = lead(prog, build(stage().best));
  if (!go) return null;
  if (go === "done") return { what: "start", text: th("cl_leadGo") };
  if (go.num) return { what: go.up ? "more" : "less", id: go.num, text: th(go.up ? "cl_leadNum" : "cl_leadLess", go.n) };
  const same = go.at.p === at.p && go.at.k === at.k && go.at.i === at.i;
  return same ? { what: "add", key: go.key, text: th("cl_lead") } : { what: "slot", at: go.at, text: th("cl_leadSlot") };
}

const glow = on => (on ? " is-hint" : "");

function blockHtml(b, go, now) {
  const key = keyOf(b), loop = now?.loops.find(l => l.id === b.id), red = mode === "end" && ["bump", "idle"].includes(plan.end.why) && plan.end.id === b.id;
  const lit = !red && now?.id === b.id, name = `<span class="cl-word">${rubyHtml(nameOf(b))}</span>`;
  const num = b.n ? `<span class="cl-num"><button type="button" data-num="-1" data-id="${b.id}" class="${glow(go?.what === "less" && go.id === b.id)}" aria-label="${t("cl_less")}"${b.n <= REPEAT[0] ? " disabled" : ""}>−</button><b>${b.n}</b><button type="button" data-num="1" data-id="${b.id}" class="${glow(go?.what === "more" && go.id === b.id)}" aria-label="${t("cl_more")}"${b.n >= REPEAT[1] ? " disabled" : ""}>＋</button><span class="cl-times">${th("cl_b_times")}</span></span>` : "";
  const says = loop ? `<i class="cl-say">${th("cl_turnNo", loop.i)}</i>` : lit && now.kind === "check" ? `<i class="cl-say${now.yes ? "" : " is-no"}">${th(now.yes ? "cl_yes" : "cl_no")}</i>` : "";
  const head = `<div class="cl-head">${num}<button type="button" class="cl-main" data-pick="${b.id}" aria-pressed="${picked === b.id}">${iconOf(key)}${name}</button>${says}${picked === b.id ? `<button type="button" class="cl-del" data-del="${b.id}">${svg("del")}<span>${th("cl_del")}</span></button>` : ""}</div>`;
  const cls = `cl-block is-${b.t}${lit ? " is-on" : ""}${red ? " is-bad" : ""}${picked === b.id ? " is-picked" : ""}`;
  const mid = b.b ? `<div class="cl-else">${th("cl_b_else")}</div>${listHtml(b.b, b.id, "b", go, now, nameOf({ t: "else" }))}` : "";
  return `<li class="${cls}" data-block="${b.id}">${head}${b.a ? listHtml(b.a, b.id, "a", go, now, nameOf(b)) + mid : ""}</li>`;
}

function listHtml(list, p, k, go, now, inside) {
  const rows = [];
  // 動いて いる 間は「ここに 入れる」を たたんで、プログラムだけを 見せる
  const open = mode === "edit" || !list.length;
  const slot = i => {
    if (!open) return "";
    const on = at.p === p && at.k === k && at.i === i, label = p ? t("cl_putIn", tm(k === "b" ? "cl_b_else" : "cl_b_" + keyOf(find(prog, p)))) : t("cl_putEnd");
    return `<li class="cl-gap"><button type="button" class="cl-slot${on ? " is-here" : ""}${glow(go?.what === "slot" && go.at.p === p && go.at.k === k && go.at.i === i)}" data-slot="${p},${k},${i}" aria-label="${on ? t("cl_here") : label}">${on ? th("cl_here") : "＋"}</button></li>`;
  };
  list.forEach((b, i) => {
    // 選んだ ブロックの 前にも 入れられる
    if (at.p === p && at.k === k && at.i === i || b.id === picked) rows.push(slot(i));
    rows.push(blockHtml(b, go, now));
  });
  // 「ずっと」の 後ろには 何も 来ない（終わらないから）
  if (list.at(-1)?.t !== "forever") rows.push(slot(list.length));
  return `<ol class="cl-list">${rows.join("")}</ol>`;
}

const starHtml = n => `<span class="cl-stars" aria-hidden="true">${[1, 2].map(i => (n >= i ? "★" : "☆")).join("")}</span>`;

function guideHtml(now, go) {
  if (hint && (mode === "edit" || mode === "end")) return th("cl_h_" + stage().id);
  if (note) return th(note);
  if (mode === "end") {
    const e = plan.end, where = stage().rooms.length > 1 && e.why !== "clean" ? th("cl_e_room", e.room + 1) : "";
    if (e.why === "clean" && save.seen[stage().id]) return th("cl_e_shown");
    if (e.why === "idle" && e.said) return where + th(e.said.yes ? "cl_e_idleYes" : "cl_e_idleNo");
    if (e.why === "clean") return count(prog) <= stage().par ? th(count(prog) > 1 && stage().group !== "order" ? "cl_e_clean2" : "cl_e_clean") : th("cl_e_cleanLong", count(prog), stage().par);
    return where + th("cl_e_" + e.why, e.left);
  }
  if (now) {
    if (now.kind === "check") return `${th("cl_s_" + (now.c === "wall" ? "wall" : "s" + now.c))} → <b>${th(now.yes ? "cl_yes" : "cl_no")}</b>`;
    return th("cl_s_" + (now.ate ? "ate" : now.kind));
  }
  const goal = prog.length && go ? "" : `<b class="cl-ask"><i>1</i>${th("cl_ask")}</b> ${th("cl_g_" + stage().id)} `;
  return goal + (go ? `<b class="cl-lead">${go.text}</b>` : "");
}

const button = (what, key, more = "", no = "") => `<button type="button" class="cl-btn ${more}" data-act="${what}">${no && `<i>${no}</i>`}${th(key)}</button>`;

function controls(go) {
  const speed = `<button type="button" class="cl-btn is-speed" data-act="speed" aria-label="${t("cl_speed", save.speed)}">×${save.speed}</button>`;
  if (mode === "run") return button("pause", "cl_pause", "is-main") + speed;
  if (mode === "pause") return button("go", "cl_go", "is-main") + button("step", "cl_step") + button("back", "cl_back");
  if (mode === "end") return plan.end.why === "clean"
    ? (ROOMS[save.at + 1] ? button("next", "cl_nextRoom", "is-main") : "") + button("again", "cl_again")
    : button("back", "cl_fix", "is-main") + button("again", "cl_again");
  return button("start", "cl_start", "is-main" + glow(go?.what === "start"), "3") + button("step", "cl_step") + speed;
}

function sheetHtml() {
  return `<div class="cl-sheet" role="dialog" aria-label="${t("cl_rooms")}"><header><b>${th("cl_rooms")}</b><button type="button" class="cl-btn" data-act="close">${th("cl_close")}</button></header>
    ${GROUPS.map(g => `<h3>${th("cl_" + g)}</h3><div class="cl-rooms">${ROOMS.map((s, i) => (s.group === g ? `<button type="button" data-room="${i}" aria-current="${i === save.at}"><b>${i + 1}</b><span>${th("cl_r_" + s.id)}</span>${starHtml(save.best[s.id] || 0)}<span class="sr-only">${t(["cl_starNone", "cl_star1", "cl_star2"][save.best[s.id] || 0])}</span></button>` : "")).join("")}</div>`).join("")}<a class="cl-btn cl-free" href="#/program/free">${th("cl_free")}</a></div>`;
}

function paint() {
  if (!active) return;
  const s = stage(), now = plan && step ? plan.steps[step - 1] : null, go = leading(), held = keep();
  const roomNo = now ? now.room : 0, room = readRoom(s.rooms[roomNo]), size = count(prog);
  root.dataset.mode = mode;
  if (!root.childElementCount) root.innerHTML = `<div class="cl-top"></div><div class="cl-stage"><div class="cl-pic"></div><div class="cl-info"></div></div>
    <p class="cl-guide" id="cl-guide" role="status"></p><div class="cl-ctl"></div><div class="cl-shelf"></div><div class="cl-prog"></div><div class="cl-over"></div>`;
  fill(q(".cl-top"), `<button type="button" class="cl-btn is-ico" data-act="prev" aria-label="${t("cl_prev")}"${save.at ? "" : " disabled"}>${svg("prev")}</button>
    <button type="button" class="cl-btn cl-name" data-act="rooms" aria-haspopup="dialog"><b>${save.at + 1}</b><span>${th("cl_r_" + s.id)}</span>${starHtml(save.best[s.id] || 0)}${svg("down")}</button>
    <button type="button" class="cl-btn is-ico" data-act="next" aria-label="${t("cl_next")}"${ROOMS[save.at + 1] ? "" : " disabled"}>${svg("next")}</button>
    <a class="cl-btn cl-free" href="#/program/free">${th("cl_free")}</a>`);
  const pic = q(".cl-pic"), key = save.at + ":" + roomNo;
  if (pic.dataset.key !== key) { pic.innerHTML = drawRoom(s.rooms[roomNo]); pic.dataset.key = key; shown = -1; }
  const inRoom = plan ? plan.steps.slice(0, step).filter(p => p.room === roomNo) : [];
  const jump = shown !== step - 1 || !step;
  // 270 度 → 0 度で ぐるっと 逆に 回らない ように、向きは 足し引きで 数える
  turn = room.start.d * 90 + inRoom.reduce((n, p) => n + (p.kind === "right" ? 90 : p.kind === "left" ? -90 : 0), 0);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  place(pic.querySelector("svg"), room, now, new Set(inRoom.map(p => p.ate).filter(Boolean)), new Set([room.start.x + "," + room.start.y, ...inRoom.map(p => p.x + "," + p.y)]), turn, jump && !inRoom.length || calm ? 0 : 380 / save.speed);
  shown = step;
  const here = now || { ...room.start, left: room.dirt.length, battery: null };
  pic.querySelector("svg").setAttribute("aria-label", t("cl_stage", here.x + 1, here.y + 1, tm("cl_d" + here.d), here.left));
  q(".cl-info").innerHTML = `${s.rooms.length > 1 ? `<span>${th("cl_roomOf", roomNo + 1, s.rooms.length)}</span>` : ""}<span>${th("cl_dirt", here.left)}</span>${here.battery === null ? "" : `<span>${th("cl_battery", here.battery)}</span>`}`;
  const guide = q(".cl-guide");
  // 走って いる 間は 1 マスごとに 読み上げない（1つずつ・終わりは 読む）
  guide.setAttribute("aria-live", mode === "run" ? "off" : "polite");
  guide.className = "cl-guide" + (mode === "end" ? (plan.end.why === "clean" ? " is-good" : " is-poor") : "");
  const words = `<span>${guideHtml(now, go)}</span>${mode === "edit" || (mode === "end" && plan.end.why !== "clean") ? `<button type="button" class="cl-btn cl-hint" data-act="${hint ? "answer" : "hint"}">${th(hint ? "cl_answer" : "cl_hint")}</button>` : ""}`;
  if (guide.dataset.was !== words) { guide.innerHTML = words; guide.dataset.was = words; }
  fill(q(".cl-ctl"), controls(go));
  fill(q(".cl-shelf"), `<h3><i>2</i>${th("cl_shelf")}</h3><div>${s.use.map(k => `<button type="button" class="cl-add is-${k.split("-")[0]}${glow(go?.what === "add" && go.key === k)}" data-add="${k}"${mode === "run" ? " disabled" : ""}>${iconOf(k)}<span>${th("cl_b_" + k)}</span></button>`).join("")}</div>`);
  const view = q(".cl-prog"), top = view.scrollTop;
  view.innerHTML = `<header><h3>${th("cl_prog")}</h3><span class="cl-size">${th("cl_count", size, s.par)}</span>
    <span class="cl-tidy"><button type="button" class="cl-btn" data-act="undo"${past.length && mode !== "run" ? "" : " disabled"}>${th("cl_undo")}</button><button type="button" class="cl-btn" data-act="clear"${size && mode !== "run" ? "" : " disabled"}>${th("cl_clear")}</button></span></header>
    <div${mode === "run" ? " inert" : ""}>${listHtml(prog, 0, "a", go, now)}</div>${mode === "edit" && size > 1 && !go ? `<p class="cl-tip">${th("cl_tip")}</p>` : ""}`;
  view.scrollTop = top;
  const eye = view.querySelector(mode === "end" ? ".is-bad > .cl-head" : now ? ".is-on > .cl-head" : ".cl-slot.is-here");
  if (eye) show(view, eye);
  fill(q(".cl-over"), sheet ? sheetHtml() : "");
  focusBack(held);
}

/** 欄の 中だけを 動かして 見える 所へ（ページは 動かさない） */
function show(view, el) {
  const v = view.getBoundingClientRect(), r = el.getBoundingClientRect(), head = 52;
  if (r.bottom > v.bottom - 8) view.scrollTop += r.bottom - v.bottom + 16;
  else if (r.top < v.top + head) view.scrollTop += r.top - v.top - head;
}

/** 描き直すと 消える 目じるし（キーボードの 位置）を おぼえて、同じ 役目の ボタンへ もどす */
function keep() {
  const el = document.activeElement;
  return root.contains(el) ? { ...el.dataset } : null;
}
function focusBack(d) {
  if (!d) return;
  const same = Object.entries(d).filter(([k]) => k !== "was").map(([k, v]) => `[data-${k}="${v}"]`).join("");
  const to = (same && root.querySelector(same + ":not(:disabled)")) || (sheet ? q(".cl-sheet button") : d.act === "close" || d.room ? q(".cl-name") : d.act ? q(".cl-ctl .is-main") : q(".cl-slot.is-here"));
  to?.focus({ preventScroll: true });
}

function onClick(event) {
  const b = event.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.act) act[d.act]();
  else if (d.add) add(d.add);
  else if (d.room) openRoom(Number(d.room));
  else if (d.del) remove(Number(d.del));
  else if (d.num) { edit(); find(prog, Number(d.id)).n += Number(d.num); }
  else if (d.slot) { const [p, k, i] = d.slot.split(","); if (mode !== "edit") rewind(); at = { p: Number(p), k, i: Number(i) }; picked = 0; }
  else if (d.pick) {
    const id = Number(d.pick);
    if (mode !== "edit") rewind();
    picked = picked === id ? 0 : id;
    // 選んだ ブロックの すぐ 後ろに、次の ブロックが 入る
    if (picked) { const w = whereIs(id), b = find(prog, id); at = b.t === "forever" ? { p: id, k: "a", i: b.a.length } : { ...w, i: w.i + 1 }; }
  } else return;
  if (mode !== "run") store();
  paint();
  // スマホで 下の ほうを 見て いても、動かす ときは 部屋が 見える 所へ もどす
  if (["start", "step", "go", "again", "next", "prev", "rooms"].includes(d.act) || d.room) window.scrollTo(0, 0);
  // スマホで ブロックを 入れたら、入った 所が 下の ボタンに かくれない 所まで 動かす
  else if (mode === "edit" && (d.add || d.slot || d.pick)) {
    const spot = q(".cl-slot.is-here"), low = spot ? spot.getBoundingClientRect().bottom + 14 - q(".cl-ctl").getBoundingClientRect().top : 0;
    if (low > 0) window.scrollBy(0, low);
  }
}

function sizeUp() {
  if (!active) return;
  root.style.setProperty("--cl-top", Math.round(root.getBoundingClientRect().top + scrollY) + "px");
}

export function renderClean() {
  root = document.getElementById("clean-body");
  if (!active) {
    active = true;
    if (!prog) openRoom(save.at);
    if (!root.dataset.on) {
      root.dataset.on = "1";
      root.addEventListener("click", onClick);
      root.addEventListener("keydown", event => { if (event.key === "Escape" && sheet) { sheet = false; paint(); q(".cl-name").focus(); } });
      window.addEventListener("resize", sizeUp);
      document.addEventListener("visibilitychange", () => { if (document.hidden && active && mode === "run") { act.pause(); paint(); } });
    }
  }
  root.lang = currentLang();
  sizeUp();
  paint();
}

/** ほかの 画面へ 移ったら 止める。もどると 同じ 所で 止まって 待つ */
export function stopClean() {
  if (!active) return;
  if (mode === "run") act.pause();
  active = false;
}
