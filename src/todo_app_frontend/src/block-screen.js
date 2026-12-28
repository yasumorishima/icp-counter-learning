/**
 * ブロックで 動かす 遊びの 画面（いまは ブロック野球が 使う）。
 *
 * 舞台（canvas）と「もし ○○ なら △△」の 棚を 1 画面に 出し、組みかえ・タイム・速さ・記録を 受け持つ。
 * 遊びごとの ちがいは createScreen に わたす o で 決める:
 *   id / body / key     … 部品の id の 頭・描く 所の id・端末に のこす 名前（localStorage）
 *   programs / start    … ブロックの 一覧・はじめの ブロック
 *   groups / labels     … 棚の 分け方（atk = 1 枚め、def = 2 枚め）と 札の ことば
 *   wordKey / aboutKey / titleKey … ブロックの ことば・説明・紙の 見出しの キー
 *   together / notLast / andLevel … 「と」で つなげる 組・いちばん 下では 使えない もの・「と」が 出る 段階
 *   stages / speeds     … 相手（面）の 一覧・速さの 段
 *   foe / foeNote / intro / overCard / play … 相手の ブロック・その 説明・始める 前の 見出しと 文・終わった 後の 画面・始め方
 *
 * 混んで 見えない ように: 舞台の 上は「始める」ボタンだけ。説明は 1 か所。たまに 使う もの（はじめに 戻す・全部 出す）は 右上の「⋯」に 入れる
 */
import { currentLang, t, th, tm } from "./i18n";
import { soundOn } from "./effects";

/** ブロックを 組む 所が これより 広ければ、2 枚を 並べて 出す（タブレット・パソコン） */
const WIDE = 540;
export const copy = v => JSON.parse(JSON.stringify(v));
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  x: svg('<path d="M5 5l14 14M19 5L5 19"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),
  go: svg('<path d="M7 4l12 8-12 8z" fill="currentColor"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
};

export function createScreen(o) {
  const PROGRAMS = o.programs, START = o.start;

  // --- 端末に のこす もの ---------------------------------------------------------

  /** wins = 勝った 相手の 数、prog = 勝ち抜きの ブロック、openProg = 全部 出した ときの ブロック、best = 面ごとの 星 */
  const save = { wins: 0, open: false, prog: START(), openProg: START(), speed: 1, best: [] };

  function valid(k, rows) {
    const P = PROGRAMS[k], has = (list, id) => P[list].some(b => b.id === id);
    return Array.isArray(rows) && rows.length > 0 && rows.length <= P.rows[4] && rows.every((r, i) => r && has("acts", r.do)
      && (!P.places || has("places", r.to))
      && (i === rows.length - 1 ? !r.if : Array.isArray(r.if) && r.if.length > 0 && r.if.length <= 2 && r.if.every(c => has("conds", c))));
  }

  try {
    const old = JSON.parse(localStorage.getItem(o.key) || "{}") || {};
    if (Number.isInteger(old.wins)) save.wins = Math.max(0, Math.min(5, old.wins));
    save.open = old.open === true;
    if (o.speeds.includes(old.speed)) save.speed = old.speed;
    if (Array.isArray(old.best)) save.best = old.best.slice(0, o.stages.length).map(n => (Number.isInteger(n) ? Math.max(0, Math.min(3, n)) : 0));
    for (const name of ["prog", "openProg"]) for (const k in START()) if (valid(k, old[name]?.[k])) save[name][k] = old[name][k];
  } catch (error) { /* はじめから */ }

  function keep() {
    try { localStorage.setItem(o.key, JSON.stringify(save)); } catch (error) { /* この 場では 遊べる */ }
  }

  const level = () => (save.open ? 4 : Math.min(4, save.wins));
  const mine = () => (save.open ? save.openProg : save.prog);

  // --- 画面の 状態 ---------------------------------------------------------------

  let root = null, cv = null, ctx = null, W = 390, H = 300, ratio = 1, slow = 0;
  let tab = "atk", page = "atk", wide = false, phase = "intro", paused = false, turn = "", from = "1";
  let editing = null, reading = false, fresh = "", undo = null, builtFor = "", bad = null;
  let raf = 0, last = 0, glow = 0, active = false, touched = -1e9;
  /** 外（遊びごとの 画面）から 見える もの。at = いま 向き合って いる 相手の 番号 */
  const me = {
    save, copy, level, mine, keep, onTrace, turnTo, say, mark, ask, rowText, intro, start: startPlay, over, setCalm, show, stop,
    at: level(),
    get phase() { return phase; },
    get tab() { return tab; },
    get wide() { return wide; },
  };
  const { game, sound } = o;
  game.speed = save.speed;
  const q = s => root.querySelector(s);
  const word = (k, list, id) => th(o.wordKey(k, list, id));

  function build() {
    const look = [currentLang(), document.documentElement.dataset.ruby].join();
    if (builtFor === look) return;
    builtFor = look;
    root.innerHTML = `
      <section class="bb-stage" aria-label="${t(o.labels.field)}">
        <canvas id="${o.id}-canvas" role="img" aria-label="${t(o.labels.field)}"></canvas>
        <div class="bb-over" id="${o.id}-over"></div>
        <div class="bb-ctl" id="${o.id}-ctl">
          <button type="button" class="bb-ico" id="${o.id}-pause"></button>
          <button type="button" class="bb-ico" id="${o.id}-speed"></button>
        </div>
      </section>
      <section class="bb-desk" aria-label="${t("bb_desk")}">
        <div class="bb-flow">
        <div class="bb-info" id="${o.id}-info"></div>
        <div class="bb-bar" id="${o.id}-bar">
          <button type="button" class="bb-tab" data-tab="atk"></button>
          <button type="button" class="bb-tab" data-tab="def">${th(o.labels.def)}</button>
          <button type="button" class="bb-tab" data-tab="foe"></button>
          <span class="bb-links" id="${o.id}-links"></span>
        </div>
        <p class="bb-guide" id="${o.id}-guide" role="status"></p>
        <div class="bb-progs" id="${o.id}-progs"></div>
        </div>
        <div class="bb-sheet" id="${o.id}-sheet" role="dialog" aria-labelledby="${o.id}-sheet-title" hidden></div>
      </section>
      <p class="sr-only" id="${o.id}-said" role="status"></p>`;
    cv = q(`#${o.id}-canvas`);
    ctx = cv.getContext("2d");
    // 足して いる 途中で ことばを 変えた ときも、選んで いない 行は 残さない
    if (editing?.back) { mine()[editing.k] = editing.back; changed(); }
    editing = null;
    reading = false;
    game.paused = paused;
    q(`#${o.id}-bar`).addEventListener("click", onBar);
    q(`#${o.id}-ctl`).addEventListener("click", onBar);
    q(`#${o.id}-info`).addEventListener("click", onOverlay);
    q(`#${o.id}-progs`).addEventListener("click", onBlocks);
    ["pointerdown", "touchmove", "wheel"].forEach(name => q(`#${o.id}-progs`).addEventListener(name, () => { touched = performance.now(); }, { passive: true }));
    q(`#${o.id}-sheet`).addEventListener("click", onSheet);
    q(`#${o.id}-over`).addEventListener("click", onOverlay);
    cv.addEventListener("click", () => { sound.wake(); if (phase === "play" && !editing && !turn) setPaused(!paused); });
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
    else if (!wide && phase === "play" && tab !== "foe") tab = page;
    draw();
  }

  /** 舞台と ブロックを 1 画面に おさめる。見出しまで 入れると せまい ときは、見出しを 画面の 外へ 送る */
  function sizeUp() {
    if (!active) return;
    const top = root.getBoundingClientRect().top + scrollY, whole = innerHeight - top - 10;
    // 横向きの スマホは 舞台と ブロックが 横に 並ぶので、低くても 見出しごと 入る
    const need = innerWidth > innerHeight ? 290 : 480;
    short = whole < need;
    root.style.height = Math.max(short ? innerHeight - 12 : whole, 290) + "px";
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
    o.render(ctx, W, H);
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
    return `<div class="bb-row${place ? " is-pitch" : ""}${r.if ? "" : " is-last"}${!ro && bad && bad.row === r ? " is-bad" : ""}" data-row="${k}-${i}">${left}${slot("is-act", k, "acts", r.do, d("act"), ro)}${place ? slot("is-act", k, "places", r.to, d("place"), ro) : ""}</div>`;
  }

  function progHtml(k, rows, ro) {
    const max = ro ? 0 : PROGRAMS[k].rows[level()];
    return `<div class="bb-prog is-${k}"><div class="bb-head"><h3>${th(o.nameKey(k))}</h3>${!ro && rows.length < max ? `<button type="button" class="bb-add" data-k="${k}" data-what="add" aria-label="${t("bb_add")}">＋ ${th("bb_if")}</button>` : ""}</div>${rows.map((r, i) => rowHtml(k, r, i, ro, rows.length)).join("")}</div>`;
  }

  function draw() {
    const ro = tab === "foe", src = ro ? o.foe.rows(me.at) : mine(), box = q(`#${o.id}-progs`);
    const cols = ro ? o.foe.groups(phase === "play") : (wide ? ["atk", "def"] : [tab]).map(g => o.groups[g]);
    const old = document.activeElement, at = old && box.contains(old) ? { ...old.dataset } : null;
    const intro = phase === "intro", words = o.intro();
    // 「なぜ」の 文は、広ければ 見出しの 下に、スマホでは 棚と いっしょに 送れる 所に 置く
    const why = `<p class="bb-note">${words.why}</p>`;
    q(`#${o.id}-info`).innerHTML = intro ? `<div class="bb-name"><h3>${words.name}</h3>${teamsHtml()}</div><p class="bb-says">${words.says}</p><p class="bb-truth"><b>${words.truth}</b>${wide ? ` ${words.why}` : ""}</p>` : "";
    q(`#${o.id}-links`).innerHTML = (phase === "play" || phase === "plan" ? "" : `<button type="button" data-what="how">${th("bb_how")}</button>`)
      + (intro ? words.link || "" : "") + (phase === "play" || phase === "plan" ? `<button type="button" data-what="quit">${th("bb_quit")}</button>` : "");
    more();
    box.classList.toggle("is-wide", wide);
    box.innerHTML = (ro ? `<p class="bb-note">${o.foeNote()}</p>` : intro && !wide ? why : "")
      // スマホの 説明の 画面には ブロックを 出さない。まず 読んで、つぎの 画面で 組む
      + (intro && !wide && !ro ? [] : cols).map(g => `<div class="bb-col">${g.map(k => progHtml(k, src[k], ro)).join("")}</div>`).join("");
    q('[data-tab="atk"]').innerHTML = th(wide ? "bb_mine" : o.labels.atk);
    q('[data-tab="foe"]').innerHTML = th(wide ? o.labels.foeWide : o.labels.foe);
    q(`#${o.id}-bar`).classList.toggle("is-wide", wide);
    root.querySelectorAll(".bb-tab").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
    guide();
    if (at) focusOn(at);
    if (fresh) { q(`[data-row="${fresh}"]`)?.classList.add("is-new"); fresh = ""; }
    bar();
    root.classList.toggle("is-card", phase !== "play");
    root.classList.toggle("is-plan", phase === "plan");
    // スマホの 始める 前は 説明が 長いので、説明と ブロックを ひとつづきで 送る
    root.classList.toggle("is-flow", intro && !wide);
  }

  /**
   * いま 何が 起きて いて、何を すれば いいか。止まって いる 間だけ 書きかえる（動いて いる 間は うすく 残して、下の ブロックを 動かさない）。
   * o.point() = 話に 出て くる 行。金色の わくで 示す
   */
  function guide() {
    const box = q(`#${o.id}-guide`), on = phase === "plan" || (phase === "play" && !!turn);
    box.hidden = !on && phase !== "play";
    box.classList.toggle("is-off", !on);
    root.querySelectorAll(".is-next, .is-hint").forEach(e => e.classList.remove("is-next", "is-hint"));
    if (!on) return;
    const key = turn && o.turnKey?.();
    if (key && key !== turn) { turn = key; cards(); }
    root.querySelectorAll(".is-yes, .is-no").forEach(e => e.classList.remove("is-yes", "is-no"));
    const html = o.guide(phase);
    if (box.innerHTML !== html) box.innerHTML = html;
    if (tab === "foe") return;
    if (phase === "plan") {
      // つぎに 押すと よい 所を 光らせる
      const hint = o.hint(save.tuned);
      if (hint) q(`.bb-progs ${hint}`)?.classList.add("is-hint");
      return;
    }
    const at = o.point(), push = o.hint(save.tuned, true);
    if (push) q(`.bb-progs ${push}`)?.classList.add("is-hint");
    if (!at || at.row < 0) return;
    const row = q(`[data-row="${at.prog}-${at.row}"]`);
    if (!row) return;
    row.classList.add("is-next");
    const view = q(`#${o.id}-progs`), r = row.getBoundingClientRect(), v = view.getBoundingClientRect();
    if (r.bottom > v.bottom) view.scrollTop += r.bottom - v.bottom + 10;
    else if (r.top < v.top) view.scrollTop += r.top - v.top - 34;
  }

  /** 行を 文に する（「もし 穴 なら ジャンプ」） */
  function rowText(k, r) {
    const w = (list, id) => tm(o.wordKey(k, list, id)), act = w("acts", r.do) + (r.to ? tm("bb_g_to", w("places", r.to)) : "");
    return r.if ? tm("bb_g_row", r.if.map(c => w("conds", c)).join(tm("bb_g_and")), act) : tm("bb_g_rowLast", act);
  }

  /** 右上の「⋯」の 中に、この 画面だけの ボタンを 足す（場所は index.html の #game-more） */
  function more() {
    const box = document.getElementById("game-more");
    if (!active || !box) return;
    const old = box.contains(document.activeElement);
    box.innerHTML = `<button type="button" data-what="${undo ? "undo" : "reset"}">${th(undo ? "bb_undo" : "bb_reset")}</button>`
      + (phase === "play" ? "" : `<button type="button" data-what="open">${th(save.open ? "bb_climb" : o.labels.all)}</button>`);
    if (old) box.querySelector("button").focus({ preventScroll: true });
    box.onclick = event => { close(); onBlocks(event); };
  }

  /** 描き直すと 消える 目じるし（キーボードの 位置）を、同じ 所へ もどす */
  function focusOn({ k, i, what, j }) {
    const same = [...root.querySelectorAll(".bb-progs button")];
    (same.find(b => b.dataset.k === k && b.dataset.i === i && b.dataset.what === what && b.dataset.j === j)
      || same.find(b => b.dataset.k === k && b.dataset.i === i) || same.find(b => b.dataset.k === k))?.focus({ preventScroll: true });
  }

  function bar() {
    q(`#${o.id}-speed`).textContent = `×${save.speed}`;
    q(`#${o.id}-speed`).setAttribute("aria-label", t("bb_speed", save.speed));
    q(`#${o.id}-pause`).innerHTML = paused ? ICON.go : ICON.pause;
    q(`#${o.id}-pause`).setAttribute("aria-label", t(paused ? "bb_go" : "bb_pause"));
    q(`#${o.id}-pause`).hidden = !!turn;
    q(`#${o.id}-ctl`).hidden = phase !== "play" || paused;
  }

  function setPaused(on) {
    const held = root.contains(document.activeElement);
    paused = on;
    game.paused = paused || !!editing;
    if (phase === "play") cards();
    bar();
    if (held) q(on ? "[data-resume]" : `#${o.id}-pause`)?.focus({ preventScroll: true });
  }

  /** 押されるまで 進まない 所。key = 出す ボタンの ことば（"" で 消す） */
  function ask(key) {
    turn = key;
    cards();
    bar();
    guide();
    if (key && document.activeElement === document.body) q("[data-turn]")?.focus({ preventScroll: true });
  }

  function onBar(event) {
    const b = event.target.closest("button");
    if (!b) return;
    sound.wake();
    sound.tap();
    if (b.dataset.what === "quit") intro();
    else if (b.dataset.what === "how") how();
    else if (b.dataset.tab) {
      close();
      tab = b.dataset.tab;
      draw();
      q(`#${o.id}-progs`).scrollTop = 0;
    } else if (b.id === o.id + "-speed") {
      save.speed = o.speeds[(o.speeds.indexOf(save.speed) + 1) % o.speeds.length];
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
    // 赤い しるしは、わけを 読んで から 見ても 間に合う だけ 残す
    if (bad && performance.now() - bad.at > 5000) { bad = null; root.querySelectorAll(".is-bad").forEach(e => e.classList.remove("is-bad")); }
    root.querySelectorAll(".is-next").forEach(e => e.classList.remove("is-next"));
    // 前に 光った 行を 全部 消して から（trace は 当たった 行で 終わるので、下の 行の 光が 残る）
    rows.forEach(e => e.classList.remove("is-yes", "is-no"));
    trace.forEach((x, i) => {
      if (x !== "skip") rows[i].classList.add("is-" + x);
    });
    const view = q(`#${o.id}-progs`), r = rows[row].getBoundingClientRect(), v = view.getBoundingClientRect();
    // 読んだり 押そうと したり して いる 間は、下から 動かさない
    if (performance.now() - touched < 8000) { /* そのまま */ }
    else if (r.bottom > v.bottom) view.scrollTop += r.bottom - v.bottom + 10;
    else if (r.top < v.top) view.scrollTop += r.top - v.top - 34;
    const id = String(++glow);
    box.dataset.glow = id;
    setTimeout(() => { if (box.dataset.glow === id) rows.forEach(e => e.classList.remove("is-yes", "is-no")); }, 1500 / Math.max(1, save.speed * 0.8));
  }

  /** 舞台で 使う 棚が かわった（スマホは 1 枚ずつ なので、札も かえる） */
  function turnTo(name) {
    page = name;
    if (tab !== "foe" && !wide) tab = name;
    if (editing) return;
    draw();
    if (!wide) q(`#${o.id}-progs`).scrollTop = 0;
  }

  /** 読み上げに わたす */
  function say(text) {
    if (root) q(`#${o.id}-said`).textContent = text;
  }

  /** うまく いかなかった 行（行 そのもの）に 赤い しるしを 付ける。5 秒 たって つぎに 動いた ときか、組みかえた ときに 消える */
  function mark(row) {
    bad = row ? { row, at: performance.now() } : null;
    if (!editing) draw();
  }

  function changed() {
    bad = null;
    save.tuned = true;
    o.sync?.();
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
    } else if (what === "open") {
      // 勝ち抜きの ブロックは そのまま とって おく
      save.open = !save.open;
      undo = null;
      me.at = Math.min(me.at, level());
      changed();
      intro();
    } else if (what === "add") {
      const P = PROGRAMS[k], rows = mine()[k], back = copy(rows), ok = c => c.lv <= level();
      // 新しい 行は「ちがうなら」の すぐ 上か、（しくじった ものを 先に 見せたい 遊びでは）いちばん 上
      const i = o.addFirst ? 0 : rows.length - 1, free = P.conds.filter(c => ok(c) && !rows.some(r => r.if?.includes(c.id)));
      rows.splice(i, 0, {
        if: [(free.find(c => c.id === me.want) || free[0] || P.conds[0]).id],
        do: P.acts.find(a => ok(a) && a.id !== rows.at(-1).do)?.id || P.acts[0].id,
        ...(P.places ? { to: "out" } : {}),
      });
      undo = null;
      changed();
      draw();
      fresh = `${k}-${i}`;
      open(k, i, "cond", 0, back);
    } else open(k, Number(b.dataset.i), what, Number(b.dataset.j));
  }

  // --- えらぶ 紙 ------------------------------------------------------------------

  /**
   * back = 足した ばかりの とき、選ばずに 閉じたら もどす 前の 形。
   * まだ 選んで いない ものを、選んだ ように 見せない（そのまま × を 押すと 行が 消えて、わけが 分からなく なる）
   */
  function open(k, i, what, j, back = null) {
    editing = { k, i, what, j, back };
    game.paused = true;
    const P = PROGRAMS[k], rows = mine()[k], r = rows[i], lv = level(), sheet = q(`#${o.id}-sheet`);
    const wideBtn = (m, key, head = "") => `<button type="button" class="bb-long" data-m="${m}">${head}${th(key)}</button>`;
    const list = what + "s", now = what === "cond" ? r.if[j] : what === "act" ? r.do : r.to;
    const can = P[list].filter(b => b.lv <= lv && !(what === "act" && !r.if && o.notLast.includes(b.id)) && !(what === "cond" && r.if.some((c, x) => x !== j && !o.together(k, c, b.id))));
    const next = P[list].filter(b => b.lv === lv + 1).length, later = P[list].filter(b => b.lv > lv).length;
    // 同じ「もし」を 2 つ 並べても、下の 行は 使われない。まちがえて 選べない ように する
    const used = what === "cond" && r.if.length === 1 && lv < o.andLevel ? rows.filter(x => x !== r && x.if).map(x => x.if[0]) : [];
    const shut = id => used.includes(id) && can.some(b => !used.includes(b.id));
    const about = id => `<small>${th(o.aboutKey(k, list, id))}</small>`;
    const body = `<div class="bb-pick${what === "cond" ? " is-cond" : ""}"><div class="bb-choices">${can.map(b => `<button type="button" data-v="${b.id}" ${shut(b.id) ? "disabled " : ""}${back && b.id === me.want && what === "cond" ? 'class="is-hint" ' : ""}aria-pressed="${!back && b.id === now}">${word(k, list, b.id)}${shut(b.id) ? `<small>${th("bb_used")}</small>` : about(b.id)}</button>`).join("")}</div>`
      + (what === "cond" && lv >= o.andLevel && !(back && o.addFirst) ? (r.if.length < 2 ? wideBtn("and", "bb_with", "＋ ") : wideBtn("one", "bb_without")) : "")
      + (later ? `<p class="bb-locked">${next ? th(o.labels.locked, next) : th(o.labels.later, later)}</p>` : "") + "</div>"
      // 行 そのものを 動かす・消す。足した ばかりの 行には 出さない
      + (r.if && !back ? `<div class="bb-move" role="group" aria-label="${t("bb_more")}"><span>${th("bb_this")}</span>${i > 0 ? moveBtn("up") : ""}${i < rows.length - 2 ? moveBtn("down") : ""}${moveBtn("del")}</div>` : "");
    openSheet(o.titleKey(k, what), body);
    (sheet.querySelector('[aria-pressed="true"], .is-hint') || sheet.querySelector(".bb-long") || sheet.querySelector("button")).focus({ preventScroll: true });
  }

  const moveBtn = m => `<button type="button" data-m="${m}">${th("bb_" + m)}</button>`;

  function openSheet(title, body) {
    const sheet = q(`#${o.id}-sheet`);
    sheet.innerHTML = `<header><h3 id="${o.id}-sheet-title">${th(title)}</h3><button type="button" class="bb-x" data-m="close" aria-label="${t("bb_close")}">${ICON.x}</button></header>${body}`;
    sheet.hidden = false;
    behind(true);
  }
  /** 紙の うしろは 押せない ように する */
  function behind(on) { for (const part of ["info", "bar", "progs"]) q(`#${o.id}-${part}`).inert = on; }

  /** 遊び方 */
  function how() {
    reading = true;
    openSheet("bb_how", `<div class="bb-pick"><p class="bb-how">${o.intro().how}</p></div>`);
    q(`#${o.id}-sheet button`).focus({ preventScroll: true });
  }

  function close(chosen = false) {
    if (reading) {
      reading = false;
      q(`#${o.id}-sheet`).hidden = true;
      behind(false);
      q('[data-what="how"]')?.focus({ preventScroll: true });
    }
    if (!editing) return;
    const at = editing;
    if (at.back && !chosen) { mine()[at.k] = at.back; fresh = ""; changed(); }
    editing = null;
    q(`#${o.id}-sheet`).hidden = true;
    behind(false);
    game.paused = paused;
    draw();
    focusOn({ k: at.k, i: String(at.i), what: at.what, j: String(at.j) });
  }

  function onSheet(event) {
    const b = event.target.closest("button");
    if (b && reading) { sound.tap(); close(); return; }
    if (!b || !editing) return;
    const { k, i, what, j, back } = editing, rows = mine()[k], r = rows[i], { m, v } = b.dataset;
    sound.wake();
    sound.put();
    if (m === "close") { close(); return; }
    if (m === "and") {
      const old = back || copy(rows);
      r.if.push(PROGRAMS[k].conds.find(c => c.lv <= level() && o.together(k, r.if[0], c.id)).id);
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
      if (what === "cond") {
        r.if[j] = v;
        // 足した 行は、つづけて「どうする？」も えらんで もらう
        if (back && o.addFirst && r.if.length === 1) { changed(); draw(); open(k, i, "act", 0, back); return; }
      }
      else if (what === "act") r.do = v;
      else r.to = v;
      fresh = `${k}-${i}`;
    }
    changed();
    close(true);
  }

  document.addEventListener("keydown", event => { if (active && event.key === "Escape") close(); });

  // --- 始まる 前・終わった 後 --------------------------------------------------------

  function intro() {
    close();
    phase = "intro";
    bad = null;
    paused = game.paused = false;
    if (tab === "def") tab = "atk";
    o.beforeIntro();
    cards();
    draw();
  }

  /** 前と 後の 画面。ことばを 変えた ときも ここで 書き直す */
  function cards() {
    const box = q(`#${o.id}-over`);
    if (phase === "play") box.innerHTML = paused ? `<div class="bb-start">${goHtml("resume", "bb_go")}</div>`
      : turn ? `<div class="bb-start is-turn">${goHtml("turn", turn)}</div>` : "";
    else box.innerHTML = phase === "intro" ? `<div class="bb-start">${goHtml("plan", "bb_plan")}</div>`
      : phase === "plan" ? `<div class="bb-start">${goHtml("go", o.labels.start, false, from)}</div>` : o.overCard();
  }

  function teamsHtml() {
    return `<div class="bb-teams">${o.stages.map((x, i) => {
      const shut = i > level(), name = t(o.stageKey(x)), n = save.best[i] || 0;
      return `<button type="button" data-t="${i}" style="--c:${x.color}" aria-pressed="${i === me.at}" ${shut ? "disabled" : ""} aria-label="${shut ? t("bb_notYet", name) : name}">${shut ? ICON.lock : i + 1}${n ? `<i aria-hidden="true">${"★".repeat(n)}</i>` : ""}</button>`;
    }).join("")}</div>`;
  }

  function onOverlay(event) {
    const b = event.target.closest("button");
    if (!b) return;
    sound.wake();
    if (b.dataset.t) { sound.tap(); me.at = Number(b.dataset.t); intro(); q(`[data-t="${me.at}"]`).focus({ preventScroll: true }); }
    else if (b.dataset.plan) { sound.tap(); plan(b.dataset.plan); }
    else if (b.dataset.go) startPlay(b.dataset.go);
    else if (b.dataset.turn) { close(); ask(""); o.next(); }
    else if (b.dataset.resume) { sound.tap(); setPaused(false); }
    else {
      if (b.dataset.next) me.at = Math.min(o.stages.length - 1, me.at + 1);
      intro();
      q(".bb-go").focus({ preventScroll: true });
    }
  }

  /** ブロックを 決める 時間。自分で「始める」を 押すまで 始まらない。負けた あとも、かならず ここに もどる */
  function plan(how) {
    close();
    phase = "plan";
    from = how;
    turn = "";
    paused = game.paused = false;
    if (tab === "foe") tab = "atk";
    o.beforeIntro();
    cards();
    draw();
    settle();
    q(".bb-go").focus({ preventScroll: true });
  }

  /** how = 押した ボタンの data-go（"1" は 最初から） */
  function startPlay(how) {
    close();
    phase = "play";
    turn = "";
    bad = null;
    tab = page = o.firstTab?.(how) || "atk";
    paused = game.paused = false;
    cards();
    o.sync?.();
    draw();
    settle();
    o.play(how);
  }

  /** 終わった。win なら つぎの 相手が 開く。新しく 出た ブロックを [棚, 種類, id] で 返す */
  function over(win, stars = 0) {
    close();
    phase = "over";
    const before = level();
    if (win && !save.open) save.wins = Math.max(save.wins, me.at + 1);
    if (stars) save.best[me.at] = Math.max(save.best[me.at] || 0, stars);
    for (let i = 0; i < save.best.length; i += 1) save.best[i] ||= 0;
    keep();
    if (win) sound.win();
    else sound.lose();
    const got = level() > before
      ? ["acts", "conds"].flatMap(list => Object.keys(START()).flatMap(k => PROGRAMS[k][list].filter(b => b.lv === level()).map(b => [k, list, b.id])))
      : [];
    if (got.length) sound.unlock();
    return got;
  }
  /** over の あとで、結果を 書く */
  me.showOver = (at) => {
    if (at) tab = at;
    cards();
    draw();
  };

  function setCalm(on) { game.S.calm = on; }

  // --- 出入り --------------------------------------------------------------------

  function show() {
    root = document.getElementById(o.body);
    const first = !builtFor, look = builtFor, back = !active;
    active = true;
    setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (!raf) ratio = Math.min(2, window.devicePixelRatio || 1);
    sizeUp();
    build();
    measure();
    // ことばを 変えた ときは、試合を 続けた まま 文だけ 書き直す
    if (!first && phase === "play") settle();
    more();
    if (first) intro();
    else if (look !== builtFor) {
      cards();
      draw();
    }
    // もどって きた ときは 止まって 待つ。勝手に 続きを 始めない（持ち主の 指摘。2026-12-27）
    if (back && phase === "play" && !turn) setPaused(true);
    sound.back();
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  /** ほかの 画面へ 移ったら 止める。もどると 同じ 所で 止まって 待つ */
  function stop() {
    if (!active) return;
    active = false;
    document.getElementById("game-more").innerHTML = "";
    cancelAnimationFrame(raf);
    raf = 0;
    sound.rest();
  }

  window.addEventListener("resize", () => { sizeUp(); if (active && phase === "play") settle(); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { if (active) sound.back(); return; }
    if (active && phase === "play" && !turn) setPaused(true);
    sound.rest();
  });

  return me;
}

/** 新しく 出た ブロックの 札。6 つまで 出して、あとは 数で */
export function gotHtml(got, o) {
  const more = got.length - 6;
  return `<p>${th("bb_new")}</p><div class="bb-got">${got.slice(0, 6).map(([k, list, id]) => `<span class="is-${k}">${th(o.nameKey(k))}：${th(o.wordKey(k, list, id))}</span>`).join("")}${more > 0 ? `<span>${th("bb_rest", more)}</span>` : ""}</div>`;
}

export const goHtml = (data, key, sub, value = 1) => `<button type="button" class="bb-go${sub ? " is-sub" : ""}" data-${data}="${value}">${th(key)}</button>`;
