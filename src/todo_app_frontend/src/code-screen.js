/**
 * ブロックを 並べて ロボットを 動かす 画面（掃除ロボット・野球ロボットで 共通）。
 *
 * - 計算は code-engine（先に 終わりまで 計算し、ここは 手順を 1 つずつ 見せる）
 * - ブロックは 押すと「次は ここに 入る」の 所に 入る。引っぱらなくて いい（タブレットと 読み上げの ため）
 * - 「スタート」か「1つずつ」を 押すまで、何も 動かない。組む 時間に 限りは 無い
 * - 記録は この 端末の 中だけに のこる
 *
 * 遊びごとの ちがいは createCode に わたす game で 決める:
 *   p / body / key … ことばの 頭（cl・ba）・描く 所の id・端末に のこす 名前
 *   stages … 場面。{ id, group, lead, use, par, best } と、sets(stage) が 返す 1 つずつの 場面
 *   run(prog, sets) … 計算、icon … ブロックの 絵、sets / draw / place / info / label … 場面・絵・絵の 下の 数・読み上げの 説明
 *   think … ヒントを 2 段に するか（1 つめは 考え方だけ）、stages の start … はじめから 入れて おく 形
 *   facing / turned … 矢印を 動く 向きに 回す 遊び（掃除ロボット）で、組んだ ブロックの 向きと、いま 見せた 手順の 動く 前の 向き
 *   maker … 自分で 作る（make-sets）。kinds / blank / tools / paint / cell / options … 作る 画面の 中身。作った ものは リンクの 中だけに 入れ、サーバーへは 送らない
 *   groups … 場面の 分け方、tabs … 分け方を ボタンで 出すか、link … となりの 画面への リンク
 */
import { currentLang, t, th, tm } from "./i18n";
import { rubyHtml } from "./ruby";
import { sounds } from "./effects";
import qrcode from "qrcode-generator";
import { HOLDS, MAX_BLOCKS, REPEAT, build, count, find, keyOf, lead, safe } from "./code-engine.mjs";
import { MAX_SETS, pack, ready, unpack, useFor } from "./make-sets.mjs";

const SPEEDS = [1, 2, 4, 8];
const MS = { act: 480, check: 380, set: 900 };
const ICON = {
  repeat: '<path d="M5 11a7 7 0 0 1 12-4l2 2M19 4v5h-5M19 13a7 7 0 0 1-12 4l-2-2M5 20v-5h5"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  del: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  until: '<path d="M4 12a7 7 0 0 1 12-5l2 2M18.500 4v5h-5"/><path d="M13 21v-8l7 2.500-7 2.500"/>',
  make: '<rect x="3" y="3" width="18" height="18" rx="5" stroke-dasharray="4 3.500"/><path d="M8.500 17L12 7l3.500 10M9.800 13.500h4.400"/>',
  call: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8.500 17L12 7l3.500 10M9.800 13.500h4.400"/>',
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M6 9l6 6 6-6"/>',
};
const line = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
/** 同じ 中身なら 書き直さない。作り直すと、ちょうど 押して いた ボタンが 消えて、押した ことに ならない */
const drawn = new WeakMap();
const fill = (el, html) => { if (drawn.get(el) !== html) { el.innerHTML = html; drawn.set(el, html); } };

const svg = name => line(ICON[name]);
const COMMON = { repeat: "repeat", forever: "repeat", else: "repeat", make: "make", call: "call" };
/** 遊びが ちがっても 同じ ことば */
const SAME = { e_nomake: "cl_e_nomake", s_call: "cl_s_call" };
/** 自分で 作って のこせる 数・友だちから もらって のこせる 数 */
const KEEP = 12;
/** 動かして いる 間の プログラムの、いちばん 小さい 大きさ（%） */
const FIT_MIN = 55;
/** 8 インチの タブレットを 横に した ときなど、低い 横長の 画面（style.css の 同じ 条件と そろえる） */
const LOW = matchMedia("(min-width: 760px) and (max-height: 560px) and (orientation: landscape)");
/** ブロックの 色わけ */
const lookOf = key => /^(if|repeat|forever|until|make|call)/.exec(key)?.[0] || "act";

export function createCode(game) {
  const ROOMS = game.stages, KEYS = [...new Set([...ROOMS.flatMap(s => s.use), ...game.maker.keys])];
  /** 前・次で 進む 順。守備と バッティングは それぞれ 続けて 並べる */
  const ORDER = game.groups.flatMap(g => ROOMS.flatMap((s, i) => (s.group === g ? [i] : [])));
  const beside = n => (save.now ? undefined : ORDER[ORDER.indexOf(save.at) + n]);
  /** 場面の 番号。守備・バッティングの ように 分けて いる ときは、それぞれ 1 から */
  const noOf = i => (game.tabs ? ROOMS.slice(0, i + 1).filter(s => s.group === ROOMS[i].group).length : i + 1);
  /** ことばの キー。くり返す などは どの 遊びも 同じ */
  const w = k => SAME[k] || `${game.p}_${k}`;
  const wordKey = key => (COMMON[key] ? "cl_b_" + key : w("b_" + key));
  const iconOf = key => (key.startsWith("if-") ? svg("eye") : key.startsWith("until-") ? svg("until") : COMMON[key] ? svg(COMMON[key]) : line(game.icon[key]));
  /** 矢印を、ほんとうに 動く 向きに 回した 絵。向きが 決まらない ときは plain の 絵（うその 向きを 見せない） */
  const arrow = (key, d) => (!game.facing || !game.icon[key] ? iconOf(key)
    : d === null || d === undefined ? line(game.plain[key])
      : iconOf(key).replace("<svg", `<svg data-dir="${d}" style="transform:rotate(${d * 90}deg)"`));
  const nameOf = b => tm(wordKey(keyOf(b)));

  let root = null, active = false;
  const save = load();
  /** 組んで いる プログラム・次に 入る 所・選んで いる ブロック・1 つ 前まで */
  let prog, at, picked = 0, past = [], nextId = 1;
  /** mode: edit（始める 前）/ run / pause / end。step は 見せ終わった 手順の 数 */
  let mode = "edit", plan = null, step = 0, timer = 0, tall = 0, lit = "", shown = -1;
  let hint = 0, sheet = "", note = "";
  /** 作って いる ところ { i: 自分の 何番目, kind, sets, cur: いま 描いて いる 部屋, tool, spot: キーボードの 位置, sure } */
  let making = null, stroke = null, copied = false;
  /** 組んで いる 間に 見て いる 部屋・球（1 つの プログラムで いくつも 解く とき、はじめに くらべられる ように） */
  let peek = 0;

  function load() {
    let got = {};
    try { got = JSON.parse(localStorage.getItem(game.key)) || {}; } catch (error) { /* こわれて いたら はじめから */ }
    const out = { at: Number.isInteger(got.at) && ROOMS[got.at] ? got.at : 0, speed: SPEEDS.includes(got.speed) ? got.speed : 1, best: {}, prog: {}, seen: {}, mine: [], gift: [], now: null };
    for (const s of ROOMS) {
      if ([1, 2].includes(got.best?.[s.id])) out.best[s.id] = got.best[s.id];
      if (got.seen?.[s.id] === true) out.seen[s.id] = true;
      const p = safe(got.prog?.[s.id], KEYS);
      if (p?.length) out.prog[s.id] = p;
    }
    for (const k of ["mine", "gift"]) for (const one of Array.isArray(got[k]) ? got[k].slice(0, KEEP) : []) {
      const x = unpack(one?.code);
      if (x && game.maker.kinds.includes(x.kind) && (k === "mine" || ready(x))) out[k].push({ code: one.code, prog: safe(one.prog, KEYS) || [], best: [1, 2].includes(one.best) ? one.best : 0 });
    }
    if (Array.isArray(got.now) && out[got.now[0]]?.[got.now[1]] && ["mine", "gift"].includes(got.now[0])) out.now = [got.now[0], got.now[1]];
    return out;
  }

  /** いま 開いて いる 自分の・友だちの 問題（無ければ null） */
  const own = () => save.now && save[save.now[0]][save.now[1]];

  function store() {
    if (own()) own().prog = prog;
    else save.prog[stage().id] = prog;
    try { localStorage.setItem(game.key, JSON.stringify(save)); } catch (error) { /* のこせなくても 遊べる */ }
  }

  /** 答えの 前に 出す ヒントの 数。2 つ ある 遊びは、1 つめが 考え方だけ（_k_）、2 つめが 組み方（_h_） */
  const HINTS = game.think ? 2 : 1;
  const stage = () => {
    if (!save.now) return ROOMS[save.at];
    const { kind, sets, par } = unpack(own().code);
    return { id: save.now.join("-"), group: game.maker.groupOf(kind), use: useFor(kind, sets), par, rooms: sets, sets, kind };
  };
  const starsOf = () => (save.now ? own().best : save.best[stage().id]) || 0;
  const q = sel => root.querySelector(sel);
  const listAt = c => (c.p ? find(prog, c.p)?.[c.k] : prog);

  function openRoom(i) {
    save.at = i;
    save.now = null;
    // start が ある 場面は、前の 場面で 作った 形から 始める（同じ ものを 何度も 組み直させない）
    const kept = save.prog[stage().id], from = !kept && stage().start;
    prog = from ? build(from) : safe(kept || [], KEYS) || [];
    nextId = 1 + Math.max(0, ...ids(prog));
    at = from ? hole(prog) || tail() : tail();
    opened();
  }

  /** 開いた ばかりの 様子に する */
  function opened() {
    picked = 0; past = []; hint = 0; sheet = ""; note = ""; making = null; peek = 0;
    rewind();
    store();
  }

  // --- 自分で 作る・友だちに 出す -------------------------------------------------

  function openOwn(k, i) {
    save.now = [k, i];
    prog = safe(own().prog, KEYS) || [];
    nextId = 1 + Math.max(0, ...ids(prog));
    at = tail();
    opened();
    // まだ ごみの 無い 部屋などは、つづきを 作る ところから
    if (k === "mine" && flaw()) openMaker(i);
  }

  const flaw = () => game.maker.flaw(making?.sets || stage().sets);

  /** 作る 画面に する */
  function openMaker(i) {
    showOwn(i);
    const { kind, sets } = unpack(own().code);
    making = { i, kind, sets, cur: 0, tool: game.maker.tools(kind)[0]?.id || "", spot: [0, 0], sure: false };
  }
  function showOwn(i) { if (save.now?.[0] !== "mine" || save.now[1] !== i) { save.now = ["mine", i]; prog = own().prog; at = tail(); } rewind(); sheet = ""; note = ""; hint = 0; picked = 0; }

  function makeNew() {
    if (save.mine.length >= KEEP) { note = "mineFull"; sheet = ""; return; }
    const kind = game.maker.kindOf(stage().group);
    save.mine.push({ code: pack(kind, [game.maker.blank(kind)], 0), prog: [], best: 0 });
    store();
    save.now = ["mine", save.mine.length - 1];
    prog = []; past = []; at = { p: 0, k: "a", i: 0 };
    openMaker(save.now[1]);
    store();
  }

  /** 描いた ものを 入れる。変えたら、もう一度 自分で 解くまで 出せない */
  function change(set) {
    if (JSON.stringify(set) === JSON.stringify(making.sets[making.cur])) return;
    making.sets = making.sets.map((s, i) => (i === making.cur ? set : s));
    keepMade();
  }
  function keepMade() { save.mine[making.i].code = pack(making.kind, making.sets, 0); note = ""; making.sure = false; store(); }

  /** しまう。何も 描いて いない ものは のこさない（空の 部屋が たまって いっぱいに なって いた） */
  function putAway() {
    if (making && !prog.length && making.sets.length === 1 && JSON.stringify(making.sets[0]) === JSON.stringify(game.maker.blank(making.kind))) {
      save.mine.splice(making.i, 1);
      openRoom(save.at);
    }
    making = null;
  }

  /** 一覧を 閉じる。まだ 問題に なって いない 部屋（ごみが 無いなど）は、作る 画面に もどす */
  function close() {
    sheet = "";
    if (save.now?.[0] === "mine" && flaw()) openMaker(save.now[1]);
  }

  /** リンクから 来た 問題を 開く。同じ ものを もって いたら それを 開く */
  function take(code) {
    const got = unpack(code);
    if (!ready(got) || !game.maker.kinds.includes(got.kind)) { note = "cl_giftBad"; return; }
    let i = save.gift.findIndex(x => x.code === code);
    if (i < 0) { if (save.gift.length >= KEEP) save.gift.shift(); i = save.gift.push({ code, prog: [], best: 0 }) - 1; }
    openOwn("gift", i);
  }

  const linkOf = () => `${location.origin}${location.pathname}${game.path}?q=${own().code}`;

  /** 次に 入る 所の はじめ。「ずっと」の 後ろに 置いても 動かないので、その 中の 終わりに する */
  function tail() {
    let c = { p: 0, k: "a", i: prog.length };
    for (let b = prog.at(-1); b?.t === "forever"; b = b.a.at(-1)) c = { p: b.id, k: "a", i: b.a.length };
    return c;
  }

  /** 空いて いる はじめの 所。無ければ いちばん 奥の「ちがうなら」の 終わり */
  function hole(list) {
    for (const b of list) for (const k of ["a", "b"]) {
      if (!b[k]) continue;
      if (!b[k].length) return { p: b.id, k, i: 0 };
      const got = hole(b[k]);
      if (got) return got;
    }
    if (list !== prog) return null;
    let c = null;
    for (let b = list.at(-1); b?.a; b = b[c.k].at(-1)) c = { p: b.id, k: b.b ? "b" : "a", i: (b.b || b.a).length };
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
    if (key === "make" && prog.some(function has(b) { return b.t === "make" || [...(b.a || []), ...(b.b || [])].some(has); })) { note = "cl_onlyOne"; return; }
    edit();
    const [type, c] = key.split("-"), b = { id: nextId++, t: type };
    if (type === "repeat") b.n = REPEAT[0];
    if (c) b.c = c;
    if (HOLDS.includes(type)) b.a = [];
    if (type === "if") b.b = [];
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
    plan = game.run(prog, game.sets(stage()));
    step = 0;
    if (plan.end.why !== "empty") return true;
    plan = null; note = w("e_empty");
    return false;
  }

  /** 手順を 1 つ 見せる。さいごの 手順は、動き終わる（球が 着く）のを 待って から 結果を 出す */
  function forward() {
    clearTimeout(timer);
    if (step >= plan.steps.length) { finish(); return false; }
    step += 1;
    if (game.good(plan.steps[step - 1])) sounds.tick();
    if (step < plan.steps.length) return true;
    timer = setTimeout(() => { finish(); paint(); }, MS.act / save.speed);
    return false;
  }

  function finish() {
    mode = "end";
    if (plan.end.why === "clean" && !save.seen[stage().id]) {
      const got = count(prog) <= stage().par ? 2 : 1, mine = save.now?.[0] === "mine";
      if (mine) { const { kind, sets, par } = stage(); own().code = pack(kind, sets, Math.min(par || MAX_BLOCKS, count(prog))); }
      else if (save.now) own().best = Math.max(got, own().best);
      else save.best[stage().id] = Math.max(got, save.best[stage().id] || 0);
    }
    if (plan.end.why === "clean") sounds.finish();
    else sounds.wrong();
    store();
  }

  function tick() {
    clearTimeout(timer);
    if (mode !== "run") return;
    const go = forward();
    paint();
    if (!go) return;
    const now = plan.steps[step - 1], last = plan.steps[step].room !== now.room;
    // 1 つの 場面が 終わったら、できた ところを 見せてから 次へ
    timer = setTimeout(tick, ((["check", "call"].includes(now.kind) ? MS.check : MS.act) + 60 + (last ? MS.set : 0)) / save.speed);
  }

  const act = {
    start() { picked = 0; hint = 0; if (begin()) { mode = "run"; note = ""; paint(); timer = setTimeout(tick, 260); return; } },
    step() { picked = 0; hint = 0; if (begin()) { mode = "pause"; note = ""; forward(); } },
    pause() { clearTimeout(timer); mode = "pause"; },
    go() { mode = "run"; paint(); timer = setTimeout(tick, 120); },
    back() { rewind(); },
    again() { rewind(); act.start(); },
    speed() { save.speed = SPEEDS[(SPEEDS.indexOf(save.speed) + 1) % SPEEDS.length]; store(); },
    prev() { openRoom(beside(-1)); },
    next() { openRoom(beside(1)); },
    rooms() { putAway(); sheet = "rooms"; },
    tab(g) { if (stage().group !== g || save.now) openRoom(ROOMS.findIndex(s => s.group === g && !save.best[s.id]) + 1 ? ROOMS.findIndex(s => s.group === g && !save.best[s.id]) : ROOMS.findIndex(s => s.group === g)); },
    close,
    make() { if (mode === "run") act.pause(); makeNew(); },
    change() { openMaker(save.now[1]); },
    done() { const bad = flaw(); if (bad) { note = w("f_" + bad); making.cur = Math.max(0, making.sets.findIndex(s => game.maker.flaw([s]))); return; } making = null; at = tail(); note = ""; },
    addset() { making.sets = [...making.sets, game.maker.blank(making.kind, making.sets[making.cur])]; making.cur = making.sets.length - 1; keepMade(); },
    dropset() { making.sets = making.sets.filter((_, i) => i !== making.cur); making.cur = Math.max(0, making.cur - 1); keepMade(); },
    remove() { if (!making.sure) { making.sure = true; return; } save.mine.splice(making.i, 1); prog = null; openRoom(save.at); sheet = "rooms"; },
    give() { copied = false; sheet = "give"; },
    copy() { navigator.clipboard?.writeText(linkOf()).then(() => { copied = true; paint(); }, () => { q(".cl-link")?.select(); copied = document.execCommand("copy"); paint(); }); q(".cl-link")?.select(); },
    send() { navigator.share?.({ url: linkOf() }).catch(() => { /* やめた とき */ }); },
    hint() { hint += 1; note = ""; },
    answer() { edit(); prog = build(stage().best); nextId = 1 + Math.max(...ids(prog)); at = tail(); save.seen[stage().id] = true; picked = 0; hint = 0; },
    undo, clear() { edit(); prog = []; at = { p: 0, k: "a", i: 0 }; picked = 0; },
  };

  // --- 描く --------------------------------------------------------------------

  /** 次に 押す 所を 光らせる（新しい ブロックが はじめて 出る 部屋だけ） */
  function leading() {
    if (!stage().lead || making || mode !== "edit" || save.best[stage().id]) return null;
    const go = lead(prog, build(stage().best));
    if (!go) return null;
    if (go === "done") return { what: "start", text: th("cl_leadGo") };
    if (go.num) return { what: go.up ? "more" : "less", id: go.num, text: th(go.up ? "cl_leadNum" : "cl_leadLess", go.n) };
    const same = go.at.p === at.p && go.at.k === at.k && go.at.i === at.i;
    return same ? { what: "add", key: go.key, text: th("cl_lead") } : { what: "slot", at: go.at, text: th("cl_leadSlot") };
  }

  const glow = on => (on ? " is-hint" : "");

  /** いまの 向き（組んで いる 間は 計算、動いて いる ブロックは ほんとうの 向き） */
  let dirs = { of: {}, at: null };

  const shape = (b, lit, red) => `cl-block is-${b.t}${b.a ? "" : " is-act"}${lit ? " is-on" : ""}${red ? " is-bad" : ""}${picked === b.id ? " is-picked" : ""}`;

  function blockHtml(b, go, now) {
    const key = keyOf(b), loop = now?.loops.find(l => l.id === b.id), red = mode === "end" && plan.end.id && plan.end.why !== "clean" && plan.end.id === b.id;
    const lit = !red && now?.id === b.id, name = `<span class="cl-word">${rubyHtml(nameOf(b))}</span>`;
    const num = b.n ? `<span class="cl-num"><button type="button" data-num="-1" data-id="${b.id}" class="${glow(go?.what === "less" && go.id === b.id)}" aria-label="${t("cl_less")}"${b.n <= REPEAT[0] ? " disabled" : ""}>−</button><b>${b.n}</b><button type="button" data-num="1" data-id="${b.id}" class="${glow(go?.what === "more" && go.id === b.id)}" aria-label="${t("cl_more")}"${b.n >= REPEAT[1] ? " disabled" : ""}>＋</button><span class="cl-times">${th("cl_b_times")}</span></span>` : "";
    const says = loop?.i ? `<i class="cl-say">${th("cl_turnNo", loop.i)}</i>` : lit && now.kind === "check" ? `<i class="cl-say${now.yes ? "" : " is-no"}">${th(now.yes ? "cl_yes" : "cl_no")}</i>` : "";
    // 動かして いる 間は 見せる だけ。札の 場所を はじめから 空けて おき、1 手ごとに 形が 変わらない ように する
    if (mode !== "edit") {
      const room = says || (b.a && b.t !== "make" ? `<i class="cl-say is-none" aria-hidden="true">${th(b.t === "if" ? "cl_no" : "cl_turnNo", 1)}</i>` : "");
      const times = b.n ? `<span class="cl-num"><b>${b.n}</b><span class="cl-times">${th("cl_b_times")}</span></span>` : "";
      // 中身が 動き 1 つだけなら、いつも 横に ならべる（is-one）。1 つの 入れものなら、fit が 決める（is-only）
      const arm = (top, list, k, one) => `<div class="cl-arm${list.length === 1 ? (!list[0].a ? " is-one" : one ? " is-only" : "") : ""}">${top}${listHtml(list, b.id, k, go, now, "")}</div>`;
      const top = `<div class="cl-head">${times}<span class="cl-main" data-pick="${b.id}">${arrow(key, game.turned && now?.id === b.id ? game.turned(now) : dirs.of[b.id])}${name}</span>${room}</div>`;
      return `<li class="${shape(b, lit, red)}" data-block="${b.id}">${b.a ? arm(top, b.a, "a") : top}${b.b ? arm(`<div class="cl-else">${th("cl_b_else")}</div>`, b.b, "b", true) : ""}</li>`;
    }
    const head = `<div class="cl-head">${num}<button type="button" class="cl-main" data-pick="${b.id}" aria-pressed="${picked === b.id}">${arrow(key, game.turned && now?.id === b.id ? game.turned(now) : dirs.of[b.id])}${name}</button>${says}${picked === b.id ? `<button type="button" class="cl-del" data-del="${b.id}">${svg("del")}<span>${th("cl_del")}</span></button>` : ""}</div>`;
    const mid = b.b ? `<div class="cl-else">${th("cl_b_else")}</div>${listHtml(b.b, b.id, "b", go, now, nameOf({ t: "else" }))}` : "";
    return `<li class="${shape(b, lit, red)}" data-block="${b.id}">${head}${b.a ? listHtml(b.a, b.id, "a", go, now, nameOf(b)) + mid : ""}</li>`;
  }

  function listHtml(list, p, k, go, now, inside) {
    const rows = [];
    // 動いて いる 間は「ここに 入れる」を たたんで、プログラムだけを 見せる
    const open = mode === "edit";
    const slot = i => {
      if (!open) return "";
      const on = at.p === p && at.k === k && at.i === i, label = p ? t("cl_putIn", k === "b" ? tm("cl_b_else") : nameOf(find(prog, p))) : t("cl_putEnd");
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

  /** 自分で 作った・もらった 問題の めあて */
  const goalText = () => (!save.now ? th(w("g_" + stage().id)) : save.now[0] === "gift" ? th(w("g_gift"), stage().par) : th(w(stage().par ? "g_mineDone" : "g_mine")));

  const starHtml = n => `<span class="cl-stars" aria-hidden="true">${[1, 2].map(i => (n >= i ? "★" : "☆")).join("")}</span>`;

  function guideHtml(now, go) {
    if (note === "mineFull") return th("cl_mineFull", KEEP);
    if (making) return note ? th(note) : `<b class="cl-ask cl-steps">${th("cl_makeSteps")}</b>${th(w(making.kind === "b" ? "makeSayBat" : "makeSay"))}`;
    if (hint && (mode === "edit" || mode === "end")) return th(w((hint < HINTS ? "k_" : "h_") + stage().id));
    if (note) return th(note);
    // しくじった 手は「何歩 動いた」の 文が 無い。止まる 前の 一瞬から、わけの 文を 出す（ことばの 番号を そのまま 見せない）
    const said = now && now.kind !== "check" && w("s_" + (now.ate ? "ate" : now.kind));
    if (mode === "end" || (said && t(said) === said)) {
      const e = plan.end, where = game.sets(stage()).length > 1 && e.why !== "clean" ? th(w("e_room"), e.room + 1) : "";
      if (e.why === "clean" && save.now?.[0] === "mine") return th("cl_e_mine");
      if (e.why === "clean" && save.seen[stage().id]) return th(w("e_shown"));
      if (e.why === "idle" && e.said) return where + th(e.said.yes ? "cl_e_idleYes" : "cl_e_idleNo");
      if (e.why === "clean") return count(prog) <= stage().par ? th(w(stage().use.includes("repeat") ? "e_clean2" : "e_clean")) : th(w("e_cleanLong"), count(prog), stage().par);
      return where + th(w("e_" + e.why), e.left);
    }
    if (now) {
      if (now.kind === "check") return `${th(w("q_" + now.c))} → <b>${th(now.yes ? "cl_yes" : "cl_no")}</b>`;
      return th(said);
    }
    const goal = prog.length && go ? "" : `<b class="cl-ask"><i>1</i>${th(w("ask"))}</b> ${goalText()} `;
    return goal + (go ? `<b class="cl-lead">${go.text}</b>` : "");
  }

  const button = (what, key, more = "", no = "") => `<button type="button" class="cl-btn ${more}" data-act="${what}">${no && `<i>${no}</i>`}${th(key)}</button>`;

  function controls(go) {
    if (making) return button("done", "cl_try", "is-main") + button("rooms", "cl_quit") + button("remove", making.sure ? "cl_removeSure" : "cl_remove", making.sure ? "is-sure" : "");
    const speed = `<button type="button" class="cl-btn is-speed" data-act="speed" aria-label="${t("cl_speed", save.speed)}">×${save.speed}</button>`;
    if (mode === "run") return button("pause", "cl_pause", "is-main") + speed;
    if (mode === "pause") return button("go", "cl_go", "is-main") + button("step", "cl_step") + button("back", "cl_back");
    if (mode === "end") return plan.end.why === "clean"
      ? (save.now ? (save.now[0] === "mine" ? button("give", "cl_give", "is-main") : button("rooms", w("rooms"), "is-main")) : beside(1) !== undefined ? button("next", w("nextRoom"), "is-main") : "") + button("again", "cl_again") + button("back", "cl_back")
      : button("back", "cl_fix", "is-main") + button("again", "cl_again");
    return button("start", "cl_start", "is-main" + glow(go?.what === "start"), "3") + button("step", "cl_step") + speed;
  }

  /** 1 つ 作った・もらった ものの 札。小さい 絵で 見分ける */
  const ownCard = (k, one, i) => {
    const { sets, par } = unpack(one.code), here = save.now?.[0] === k && save.now[1] === i;
    return `<button type="button" class="cl-own" data-own="${k},${i}" aria-current="${here}"><span class="cl-mini" aria-hidden="true" data-k="${k}" data-i="${i}">${game.draw(sets[0])}</span><span>${th(w("r_" + k))} ${i + 1}</span>${k === "gift" ? starHtml(one.best) : par ? `<span class="cl-stars">${th("cl_countOnly", par)}</span>` : ""}</button>`;
  };

  function giveHtml() {
    const link = linkOf(), qr = qrcode(0, "L");
    qr.addData(link);
    qr.make();
    const n = qr.getModuleCount(), dots = [];
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) dots.push(`M${x + 4} ${y + 4}h1v1h-1z`);
    return `<div class="cl-sheet cl-give" role="dialog" aria-label="${t("cl_giveTitle")}"><header><b>${th("cl_giveTitle")}</b><button type="button" class="cl-btn" data-act="close">${th("cl_close")}</button></header>
      <svg class="cl-qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${t("cl_qr")}" shape-rendering="crispEdges"><rect width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${dots.join("")}" fill="#000"/></svg>
      <p>${th("cl_giveSay")}</p><input class="cl-link" readonly value="${link}" aria-label="${t("cl_copy")}">
      <div class="cl-row"><button type="button" class="cl-btn is-main" data-act="copy">${th(copied ? "cl_copied" : "cl_copy")}</button>${navigator.share ? `<button type="button" class="cl-btn" data-act="send">${th("cl_send")}</button>` : ""}</div></div>`;
  }

  const partOf = g => ROOMS.filter(s => s.group === g);

  function sheetHtml() {
    if (sheet === "give") return giveHtml();
    return `<div class="cl-sheet" role="dialog" aria-label="${t(w("rooms"))}"><header><b>${th(w("rooms"))}</b><button type="button" class="cl-btn" data-act="close">${th("cl_close")}</button>
        <nav class="cl-jump">${game.groups.map(g => `<button type="button" class="cl-btn" data-jump="${g}">${th(w(g))}</button>`).join("")}</nav></header>
      <h3>${th(w("mine"))}</h3><div class="cl-rooms"><button type="button" class="cl-own is-new" data-act="make"><span class="cl-mini">${svg("pen")}</span><span>${th(w("make_"))}</span></button>${game.link ? `<a class="cl-own is-new" href="${game.link[0]}"><span class="cl-mini">${svg("make")}</span><span>${th(game.link[1])}</span></a>` : ""}${save.mine.map((x, i) => ownCard("mine", x, i)).join("")}</div>
      ${save.gift.length ? `<h3>${th(w("gift"))}</h3><div class="cl-rooms">${save.gift.map((x, i) => ownCard("gift", x, i)).join("")}</div>` : ""}
      ${game.groups.map(g => `<h3 data-part="${g}">${th(w(g))} <small>${partOf(g).filter(s => save.best[s.id]).length}／${partOf(g).length}</small></h3><div class="cl-rooms">${ROOMS.map((s, i) => (s.group === g ? `<button type="button" data-room="${i}" aria-current="${!save.now && i === save.at}"><b>${noOf(i)}</b><span>${th(w("r_" + s.id))}</span>${starHtml(save.best[s.id] || 0)}<span class="sr-only">${t([w("starNone"), "cl_star1", "cl_star2"][save.best[s.id] || 0])}</span></button>` : "")).join("")}</div>`).join("")}</div>`;
  }

  // --- 作る 画面 ------------------------------------------------------------------

  const pickHtml = (what, id, text, on, icon = "") => `<button type="button" class="cl-add cl-tool" data-${what}="${id}" aria-pressed="${on}">${icon}<span>${text}</span></button>`;

  function toolsHtml() {
    const m = game.maker, tools = m.tools(making.kind), set = making.sets[making.cur];
    return (tools.length ? `<h3>${th("cl_tools")}</h3><div>${tools.map(x => pickHtml("tool", x.id, th(w("t_" + x.name)), making.tool === x.id, x.icon)).join("")}</div>` : "")
      + (tools.length ? "" : optionsHtml(set));
  }
  const optionsHtml = set => game.maker.options(making.kind, set).map((o, i) => `<h3>${th(w(o.title))}</h3><div class="cl-row">${o.items.map((x, j) => pickHtml("opt", `${i},${j}`, th(w(x.name)), x.on)).join("")}</div>`).join("");

  function setsHtml() {
    const n = making.sets.length;
    return `<div class="cl-setup">${game.maker.tools(making.kind).length ? optionsHtml(making.sets[making.cur]) : ""}<h3>${th(w("sets"))}</h3><div class="cl-row">${making.sets.map((_, i) => pickHtml("cur", i, th(w("roomNo"), i + 1), making.cur === i)).join("")}${n < MAX_SETS ? `<button type="button" class="cl-btn" data-act="addset">${th(w("addSet"))}</button>` : ""}${n > 1 ? `<button type="button" class="cl-btn" data-act="dropset">${th(w("dropSet"))}</button>` : ""}</div></div>`;
  }

  /** 絵の 中の 押した 所 → マス */
  function cellAt(event) {
    const image = q(".cl-pic svg"), p = new DOMPoint(event.clientX, event.clientY).matrixTransform(image.getScreenCTM().inverse());
    return game.maker.cell(making.kind, making.sets[making.cur], p.x, p.y);
  }
  function onDown(event) {
    if (!making || sheet || !event.target.closest(".cl-pic") || event.button) return;
    const c = cellAt(event);
    if (!c) return;
    event.preventDefault();
    q(".cl-pic").setPointerCapture(event.pointerId);
    const set = making.sets[making.cur];
    // 同じ ものの ある 所を 押したら、消す
    stroke = { tool: game.maker.toggle(making.kind, set, ...c, making.tool), last: c.join() };
    making.spot = c;
    change(game.maker.paint(making.kind, set, ...c, stroke.tool));
    paint();
  }
  function onMove(event) {
    if (!making || !stroke || !game.maker.drags(making.kind, stroke.tool)) return;
    const c = cellAt(event);
    if (!c || c.join() === stroke.last) return;
    stroke.last = c.join();
    making.spot = c;
    change(game.maker.paint(making.kind, making.sets[making.cur], ...c, stroke.tool));
    paint();
  }
  function onKey(event) {
    if (event.key === "Escape" && sheet) { close(); paint(); q(".cl-name").focus(); return; }
    if (!making || !event.target.closest(".cl-pic")) return;
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key], set = making.sets[making.cur], [x, y] = making.spot;
    if (d) making.spot = game.maker.step(making.kind, set, x, y, ...d);
    else if (event.key === "Enter" || event.key === " ") change(game.maker.paint(making.kind, set, x, y, game.maker.toggle(making.kind, set, x, y, making.tool)));
    else return;
    event.preventDefault();
    paint();
  }

  function paintMaker(s) {
    const set = making.sets[making.cur], pic = q(".cl-pic"), look = game.draw(set), m = game.maker;
    const [w1, h1] = m.grid(making.kind, set);
    making.spot = [Math.min(making.spot[0], w1 - 1), Math.min(making.spot[1], h1 - 1)];
    pic.innerHTML = look;
    pic.dataset.key = "make";
    const image = pic.querySelector("svg"), [cx, cy, size] = m.center(making.kind, set, ...making.spot);
    game.place(image, set, null, [], 0);
    image.insertAdjacentHTML("beforeend", `${m.guide(making.kind, set)}<rect class="cl-cur" x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" rx="10"/>`);
    if (m.view(making.kind, set)) image.setAttribute("viewBox", m.view(making.kind, set));
    image.setAttribute("aria-hidden", "true");
    fill(q(".cl-peek"), "");
    pic.tabIndex = 0;
    pic.setAttribute("role", "application");
    pic.setAttribute("aria-label", t(game.p + "_cursor", making.spot[0] + 1, making.spot[1] + 1, tm(w(m.at(making.kind, set, ...making.spot)))));
    q(".cl-info").innerHTML = making.sets.length > 1 ? `<span>${th(w("roomOf"), making.cur + 1, making.sets.length)}</span>` : "";
    fill(q(".cl-shelf"), toolsHtml());
    q(".cl-prog").innerHTML = setsHtml();
  }

  function paint() {
    if (!active) return;
    const s = stage(), now = plan && step ? plan.steps[step - 1] : null, go = leading(), held = keep();
    const roomNo = now ? now.room : plan ? 0 : Math.min(peek, game.sets(s).length - 1), sets = game.sets(s), size = count(prog);
    if (game.facing) dirs = game.facing(prog, sets[roomNo], at);
    root.dataset.mode = mode;
    root.toggleAttribute("data-make", !!making);
    if (!root.childElementCount) root.innerHTML = `${game.tabs ? `<div class="cl-tabs" role="group"></div>` : ""}<div class="cl-top"></div><div class="cl-stage"><div class="cl-pic"></div><div class="cl-peek" role="group"></div><div class="cl-info"></div></div>
      <p class="cl-guide" id="${game.p}-guide" role="status"></p><div class="cl-ctl"></div><div class="cl-shelf"></div><div class="cl-prog"></div><div class="cl-over"></div>`;
    fill(q(".cl-top"), `<button type="button" class="cl-btn is-ico" data-act="prev" aria-label="${t(w("prev"))}"${beside(-1) === undefined ? " disabled" : ""}>${svg("prev")}</button>
      <button type="button" class="cl-btn cl-name" data-act="rooms" aria-haspopup="dialog"><b>${save.now ? save.now[1] + 1 : noOf(save.at)}</b><span>${th(w("r_" + (save.now ? save.now[0] : s.id)))}</span>${save.now?.[0] === "mine" ? "" : starHtml(starsOf())}${svg("down")}</button>
      <button type="button" class="cl-btn is-ico" data-act="next" aria-label="${t(w("next"))}"${beside(1) === undefined ? " disabled" : ""}>${svg("next")}</button>
      ${save.now?.[0] === "mine" ? (making ? "" : button("change", "cl_edit", "cl-extra") + (s.par ? button("give", "cl_give", "cl-extra") : "")) : button("make", w("make_"), "cl-extra")}`);
    if (game.tabs) q(".cl-tabs").innerHTML = game.groups.map(g => `<button type="button" class="cl-btn" data-tab="${g}" aria-pressed="${s.group === g}">${th(w(g))}</button>`).join("");
    const pic = q(".cl-pic"), key = (save.now ? own().code : save.at) + ":" + roomNo;
    if (making) paintMaker(s);
    else if (pic.hasAttribute("role")) for (const a of ["role", "tabindex", "aria-label"]) pic.removeAttribute(a);
    if (!making) {
    if (pic.dataset.key !== key) { pic.innerHTML = game.draw(sets[roomNo]); pic.dataset.key = key; shown = -1; }
    const inRoom = plan ? plan.steps.slice(0, step).filter(p => p.room === roomNo) : [];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, image = pic.querySelector("svg");
    game.place(image, sets[roomNo], now, inRoom, shown < 0 || !inRoom.length || calm ? 0 : 380 / save.speed);
    shown = step;
    image.setAttribute("aria-label", game.label(sets[roomNo], now));
    const peeks = sets.length > 1 && mode === "edit";
    fill(q(".cl-peek"), peeks ? sets.map((_, i) => `<button type="button" class="cl-btn" data-peek="${i}" aria-pressed="${i === roomNo}">${th(w("roomNo"), i + 1)}</button>`).join("") : "");
    q(".cl-info").innerHTML = (sets.length > 1 && !peeks ? [th(w("roomOf"), roomNo + 1, sets.length)] : []).concat(game.info(sets[roomNo], now)).map(x => `<span>${x}</span>`).join("");
    }
    const guide = q(".cl-guide");
    // 走って いる 間は 1 マスごとに 読み上げない（1つずつ・終わりは 読む）
    guide.setAttribute("aria-live", mode === "run" ? "off" : "polite");
    guide.className = "cl-guide" + (mode === "end" ? (plan.end.why === "clean" ? " is-good" : " is-poor") : "");
    const words = `<span>${guideHtml(now, go)}</span>${!save.now && (mode === "edit" || (mode === "end" && plan.end.why !== "clean")) ? `<button type="button" class="cl-btn cl-hint" data-act="${hint >= HINTS ? "answer" : "hint"}">${th(hint >= HINTS ? "cl_answer" : hint ? "cl_hint2" : "cl_hint")}</button>` : ""}`;
    // 始めた とたんに 文が 短く なって 絵の 大きさが 変わると、動きはじめを 見失う。組んで いた ときの 高さを 保つ
    if (mode === "edit") guide.style.minHeight = "";
    else if (!tall) tall = guide.offsetHeight;
    if (mode === "edit") tall = 0;
    else if (innerWidth >= 760 && !LOW.matches) guide.style.minHeight = tall + "px";
    // 文の 入る 幅は 棚の 幅で 決まる。棚を 先に 描いて から 文の 高さを 測る
    if (!making) fill(q(".cl-shelf"), `<h3><i>2</i>${th("cl_shelf")}</h3><div${s.use.length > 8 ? " data-many" : ""}>${s.use.map(k => `<button type="button" class="cl-add is-${lookOf(k)}${glow(go?.what === "add" && go.key === k)}" data-add="${k}"${mode === "run" ? " disabled" : ""}>${arrow(k, dirs.at)}<span>${th(wordKey(k))}</span></button>`).join("")}</div>`);
    if (guide.dataset.was !== words) { guide.innerHTML = words; guide.dataset.was = words; }
    // 低い 画面で 文が 長い ときは、下の 段いっぱいに 出す（左に 置くと 絵が つぶれる）
    root.removeAttribute("data-long");
    if (LOW.matches && !making && guide.offsetHeight > (mode === "edit" && s.use.length > 8 ? 150 : 108)) root.setAttribute("data-long", "");
    fill(q(".cl-ctl"), controls(go));
    if (!making) {
    const view = q(".cl-prog"), top = view.scrollTop;
    view.innerHTML = `<header><h3>${th("cl_prog")}</h3><span class="cl-size">${save.now?.[0] === "mine" ? th("cl_countOnly", size) : th("cl_count", size, s.par)}</span>
      <span class="cl-tidy"><button type="button" class="cl-btn" data-act="undo"${past.length && mode !== "run" ? "" : " disabled"}>${th("cl_undo")}</button><button type="button" class="cl-btn" data-act="clear"${size && mode !== "run" ? "" : " disabled"}>${th("cl_clear")}</button></span></header>
      <div${mode === "run" ? " inert" : ""}>${listHtml(prog, 0, "a", go, now)}</div>${mode === "edit" && size > 1 && !go ? `<p class="cl-tip">${th("cl_tip")}</p>` : ""}`;
    if (mode !== "edit") fit(view);
    view.scrollTop = top;
    const eye = view.querySelector(mode === "end" ? ":is(.is-bad, .is-bad > .cl-arm) > .cl-head" : now ? ":is(.is-on, .is-on > .cl-arm) > .cl-head" : view.querySelector(".cl-list .is-hint") ? ".cl-list .is-hint" : ".cl-slot.is-here");
    if (eye) show(view, eye);
    }
    const was = q(".cl-sheet") && drawn.get(q(".cl-over"));
    fill(q(".cl-over"), sheet ? sheetHtml() : "");
    if (sheet === "rooms" && was !== drawn.get(q(".cl-over"))) {
      root.querySelectorAll(".cl-mini[data-k]").forEach(e => { const [set] = unpack(save[e.dataset.k][e.dataset.i].code).sets; game.place(e.firstElementChild, set, null, [], 0); });
      // 50 の 中から さがさせない: いまの 場面が 見える 所から 開く
      const current = q('.cl-sheet [aria-current="true"]'), box = q(".cl-sheet");
      if (current && !was) box.scrollTop = current.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
    }
    focusBack(held);
    follow(go);
  }

  /**
   * 動かして いる 間は、プログラム 全部が 一目で 見える 大きさに する（持ち主の 指摘。2027-01-01「動きが 見えなく ない？」）。
   * 入る いちばん 大きい ものを えらぶ。読めない ほどには 小さく しない（それでも 入らない 長い ものは、いまの 所を 追いかける）
   */
  let fitted = "";
  function fit(view) {
    const d = document.documentElement, key = [JSON.stringify(prog), view.clientWidth, view.clientHeight, d.dataset.ruby, d.dataset.size, root.lang].join();
    if (key === fitted) return;
    fitted = key;
    // side = 「ちがうなら」の 中身を 横に 置く、two = 長い ものを 2 列に 分ける。はっきり 大きく 見える ときだけ、ふつうの 形から 変える
    const size = (side, two, least = FIT_MIN - 5) => {
      root.toggleAttribute("data-side", side);
      root.toggleAttribute("data-two", two);
      for (let z = 150; z > least; z -= 5) {
        root.style.setProperty("--cl-fit", z / 100);
        root.style.setProperty("--cl-tall", Math.floor((view.clientHeight - 18) * 100 / z) + "px");
        if (view.scrollHeight <= view.clientHeight + 1 && view.scrollWidth <= view.clientWidth + 1) return z;
      }
      return 0;
    };
    let best = [false, false], most = size(...best);
    for (const way of [[true, false], [false, true], [true, true]]) {
      const z = most < 110 && (!way[1] || prog.length > 1) && size(...way, Math.max(most + 5, FIT_MIN - 5));
      if (z) { best = way; most = z; }
    }
    size(...best);
  }

  /** 「光って いる 所を 押そう」と 言うからには、光った 所を かならず 見える 所に 出す（下に 貼り付いた ボタンの かげも よける） */
  function follow(go) {
    const key = go ? JSON.stringify([save.at, go.what, go.key, go.at, go.id]) : "";
    if (key === lit) return;
    lit = key;
    const el = q(".is-hint"), bar = q(".cl-ctl");
    if (!el || sheet || bar.contains(el)) return;
    if (q(".cl-shelf").contains(el)) show(q(".cl-shelf"), el, 0);
    const r = el.getBoundingClientRect(), end = getComputedStyle(bar).position === "sticky" ? Math.min(innerHeight, bar.getBoundingClientRect().top) : innerHeight;
    const top = document.querySelector("header")?.getBoundingClientRect().bottom || 0;
    if (r.bottom > end - 10) scrollBy({ top: r.bottom - end + 24, behavior: "smooth" });
    else if (r.top < Math.max(0, top)) scrollBy({ top: r.top - Math.max(0, top) - 16, behavior: "smooth" });
  }

  /** 欄の 中だけを 動かして 見える 所へ（ページは 動かさない） */
  function show(view, el, head = 52) {
    const v = view.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (r.bottom > v.bottom - 32) view.scrollTop += r.bottom - v.bottom + 38; // 棚の 下 30px は うすく なる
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
    const to = (same && root.querySelector(same + ":not(:disabled)")) || (sheet ? q(".cl-sheet button") : d.act === "close" || d.room || d.own ? q(".cl-name") : d.act ? q(".cl-ctl .is-main") : q(".cl-slot.is-here"));
    to?.focus({ preventScroll: true });
  }

  function onClick(event) {
    const b = event.target.closest("button, [data-pick]");
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.jump) { q(`[data-part="${d.jump}"]`).scrollIntoView({ block: "start" }); return; }
    if (d.act) act[d.act]();
    else if (d.tab) act.tab(d.tab);
    else if (d.add) add(d.add);
    else if (d.room) openRoom(Number(d.room));
    else if (d.own) { const [k, i] = d.own.split(","); openOwn(k, Number(i)); }
    else if (d.tool) making.tool = d.tool;
    else if (d.peek) peek = Number(d.peek);
    else if (d.cur) making.cur = Number(d.cur);
    else if (d.opt) { const [i, j] = d.opt.split(","), set = making.sets[making.cur]; change(game.maker.options(making.kind, set)[i].items[j].to()); }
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
    if (["start", "step", "go", "again", "next", "prev", "rooms", "make", "change", "done", "addset", "dropset"].includes(d.act) || d.cur || d.room || d.own || d.tab) window.scrollTo(0, 0);
    // スマホで ブロックを 入れたら、入った 所が 下の ボタンに かくれない 所まで 動かす
    else if (mode === "edit" && !making && (d.add || d.slot || d.pick)) {
      const spot = q(".cl-slot.is-here"), low = spot ? spot.getBoundingClientRect().bottom + 14 - q(".cl-ctl").getBoundingClientRect().top : 0;
      if (low > 0) window.scrollBy(0, low);
    }
  }

  function sizeUp() {
    if (!active) return;
    root.style.setProperty("--cl-top", Math.round(root.getBoundingClientRect().top + scrollY) + "px");
    if (prog && mode !== "edit" && q(".cl-list")) fit(q(".cl-prog"));
  }

  /** code = 友だちの リンクに 入って いた 問題 */
  function render(code) {
    root = document.getElementById(game.body);
    if (!active) {
      active = true;
      if (!prog) { if (save.now) openOwn(...save.now); else openRoom(save.at); }
      if (!root.dataset.on) {
        root.dataset.on = "1";
        root.addEventListener("click", onClick);
        root.addEventListener("keydown", onKey);
        root.addEventListener("pointerdown", onDown);
        root.addEventListener("pointermove", onMove);
        for (const e of ["pointerup", "pointercancel"]) root.addEventListener(e, () => { stroke = null; });
        window.addEventListener("resize", sizeUp);
        // ふりがな・文字の 大きさを 変えたら、プログラムの 大きさも 決め直す
        new MutationObserver(sizeUp).observe(document.documentElement, { attributes: true, attributeFilter: ["data-ruby", "data-size"] });
        document.addEventListener("visibilitychange", () => { if (document.hidden && active && mode === "run") { act.pause(); paint(); } });
      }
    }
    if (code) take(code);
    root.lang = currentLang();
    sizeUp();
    paint();
  }

  /** ほかの 画面へ 移ったら 止める。もどると 同じ 所で 止まって 待つ */
  function stop() {
    if (!active) return;
    clearTimeout(timer);
    if (mode === "run") act.pause();
    active = false;
  }

  return { render, stop };
}
