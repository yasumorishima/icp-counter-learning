/**
 * プログラミングの 画面。作品・キャラクター・舞台・ブロックを つなぐ。
 *
 * 重い ので、この 画面を 開いた ときだけ 読み込む（index.js の import()）。
 * 作品は この 端末の 中だけに のこる（program-store）。
 */
import { currentLang, t, th, tm } from "./i18n";
import { setRuby } from "./ruby";
import { FPS, STAGE_H, STAGE_W, VM, toStr } from "./program-vm.mjs";
import { CAST, CAST_GROUPS, BACKDROP_IDS } from "./program-art.mjs";
import { KEYS } from "./program-blocks.mjs";
import { Demo } from "./program-demo.js";
import { SAMPLE_IDS, blankProject, finishedLesson, introProject, lessonProject, castSprite, makeSample } from "./program-samples.mjs";
import { LIMIT, deleteProject, fromFile, listProjects, loadProject, makeCostume, makeSprite, newId, saveProject, toFile } from "./program-store.mjs";
import { Audio, Stage, onPicture, pictureOf, srcOf } from "./program-stage";
import { askText, confirmBox, el, openPanel } from "./program-dialog";
import { askedNumber, defsOf, openEditor, setPrompt } from "./program-editor";
import { paint } from "./program-paint";
import { LEVEL_IDS, LEVELS } from "./program-levels.mjs";
import { LESSONS } from "./program-lessons.mjs";
import { Guide } from "./program-guide";

const LAST = "program.last";
const LEVEL = "program.level";
// 縦の タブレットと スマホは、舞台と 案内を 上、ブロックを 下に 積む（style.css と 同じ 条件）
const STACK = window.matchMedia("(max-width: 900px) and (orientation: portrait), (max-width: 640px)");
// 棚を 下に 横長で 出す。横の タブレットまで
const ROW = window.matchMedia("(max-width: 1200px)");
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  flag: '<path d="M6 21V4M6 5c4-3 8 3 13 0v9c-5 3-9-3-13 0" fill="currentColor"/>',
  stop: '<path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7z" fill="currentColor"/>',
  undo: '<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/>',
  redo: '<path d="m15 7 5 5-5 5M20 12H10a6 6 0 0 0 0 12" transform="translate(0 -3)"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  big: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', small: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  folder: '<path d="M3 6h6l2 3h10v10H3z"/>',
  level: '<path d="M4 20v-5h5v5M9.5 20V10h5v10M15 20V5h5v15M3 20h18"/>',
  how: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17v.01"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};
const title = (key, ...args) => ({ plain: t(key, ...args), marked: tm(key, ...args) });

let guide = null;
let root = null, project = null, sprite = null, vm = null, stage = null, audio = null, editor = null;
let active = false, raf = 0, last = 0, builtFor = "", saveTimer = 0, dirty = false, wasRunning = false, saveWarned = false;
// 学年の 段階。まだ 決めて いない ときは「作り方」で 聞く
let level = "";
try { level = localStorage.getItem(LEVEL) || ""; } catch (error) { /* つぎも 聞く だけ */ }
if (!LEVEL_IDS.includes(level)) level = "";
// 終わった 練習
const DONE = "program.done";
let done = [];
try { const list = JSON.parse(localStorage.getItem(DONE) || "[]"); if (Array.isArray(list)) done = list.filter(x => typeof x === "string"); } catch (error) { /* はじめから */ }
function setLevel(id) {
  level = id;
  try { localStorage.setItem(LEVEL, id); } catch (error) { /* 同上 */ }
  setRuby(q("#pg-level span"), tm("pg_level_" + id));
  keepBlocks();
  editor.close();
  makeEditor();
}
// お手本を 見せて いる あいだの もの と、その あいだ よけて おく いまの 作品
let demo = null, held = null;
const q = s => root.querySelector(s);

// --- 骨組み ------------------------------------------------------------------

const iconBtn = (id, key, d, label) => `<button type="button" class="pg-btn" id="pg-${id}" aria-label="${t(key)}">${icon(d)}${label ? `<span>${th(key)}</span>` : ""}</button>`;

function build() {
  const look = [currentLang(), document.documentElement.dataset.ruby, document.documentElement.dataset.theme, STACK.matches, ROW.matches].join();
  if (builtFor === look) return;
  if (editor) { keepBlocks(); editor.close(); editor = null; }
  builtFor = look;
  asked = null; // 答える 欄も 作り直す
  root.classList.remove("is-more");
  root.innerHTML = `
    <div class="pg-top">
    <div class="pg-bar">
      ${iconBtn("flag", "pg_flag", I.flag, true)}${iconBtn("stop", "pg_stop", I.stop, true)}
      <span class="pg-gap"></span>
      ${iconBtn("undo", "pg_undo", I.undo)}${iconBtn("redo", "pg_redo", I.redo)}
    </div>
    <div class="pg-menu">
      <button type="button" class="pg-btn" id="pg-how">${icon(I.how)}<span>${th("pg_how")}</span></button>
      <button type="button" class="pg-btn" id="pg-level">${icon(I.level)}<span>${th("pg_level" + (level ? "_" + level : ""))}</span></button>
      <button type="button" class="pg-btn" id="pg-projects">${icon(I.folder)}<span>${th("pg_projects")}</span></button>
      <button type="button" class="pg-btn pg-name" id="pg-name"></button>
    </div>
    </div>
    <button type="button" class="pg-nosave is-hidden" id="pg-nosave" role="alert">${th("pg_notSaved")}</button>
    <div class="pg-main">
      <section class="pg-edit" aria-label="${t("pg_workspace")}">
        <div class="pg-ws" id="pg-ws"></div>
        <p class="pg-empty" id="pg-empty">${th("pg_empty")}</p>
        <div class="pg-zoom">${iconBtn("zoomin", "pg_zoomIn", I.plus)}${iconBtn("zoomout", "pg_zoomOut", I.minus)}</div>
      </section>
      <section class="pg-side" aria-label="${t("pg_stage")}">
        <div class="pg-guide is-hidden" id="pg-guide"></div>
        <div class="pg-stagebox" id="pg-stagebox">
          <canvas id="pg-canvas" role="img" aria-label="${t("pg_stageLabel")}" tabindex="0"></canvas>
          <form class="pg-ask is-hidden" id="pg-ask">
            <p id="pg-question"></p>
            <div class="pg-ask-row"><input type="text" id="pg-answer" class="pg-input" autocomplete="off" aria-label="${t("pg_answer")}"><button type="submit" class="btn-ghost pg-main-btn">${th("pg_send")}</button></div>
          </form>
          <button type="button" class="pg-btn pg-bigbtn" id="pg-big" aria-label="${t("pg_big")}">${icon(I.big)}</button>
        </div>
        <div class="pg-keys" id="pg-keys" role="group" aria-label="${t("pg_keys")}"></div>
        <p class="sr-only" id="pg-said" role="status"></p>
        <div class="pg-strip">
          <h3 class="pg-h">${th("pg_sprites")}</h3>
          <div class="pg-list" id="pg-sprites"></div>
          <button type="button" class="pg-btn" id="pg-morebtn" aria-expanded="false" aria-controls="pg-more"></button>
        </div>
        <div class="pg-more" id="pg-more">
          <div class="pg-props" id="pg-props"></div>
          <h3 class="pg-h" id="pg-looks-title"></h3>
          <div class="pg-list" id="pg-looks"></div>
        </div>
      </section>
    </div>
    <p class="pg-hint">${th(ROW.matches ? "pg_hintRow" : "pg_hint")} ${th("pg_saved")}</p>`;

  stage = new Stage(q("#pg-canvas"));
  if (vm) stage.vm = vm;
  wire();
  setMore(false);
}

function wire() {
  q("#pg-flag").addEventListener("click", () => {
    audio.wake();
    setMore(false);
    keepBlocks();
    vm.flag();
    guide.did("go");
    q("#pg-said").textContent = t("pg_running");
    q("#pg-canvas").focus({ preventScroll: true });
    kick();
  });
  q("#pg-nosave").addEventListener("click", exportFile);
  q("#pg-nosave").classList.toggle("is-hidden", !saveWarned);
  q("#pg-stop").addEventListener("click", () => { vm.stopAll(); kick(); });
  q("#pg-how").addEventListener("click", () => (level ? showLessons() : guide.intro()));
  q("#pg-level").addEventListener("click", showLevels);
  q("#pg-morebtn").addEventListener("click", () => setMore(!root.classList.contains("is-more")));
  q("#pg-undo").addEventListener("click", () => editor.undo(false));
  q("#pg-redo").addEventListener("click", () => editor.undo(true));
  q("#pg-zoomin").addEventListener("click", () => editor.zoom(1));
  q("#pg-zoomout").addEventListener("click", () => editor.zoom(-1));
  q("#pg-projects").addEventListener("click", showProjects);
  q("#pg-name").addEventListener("click", rename);
  q("#pg-big").addEventListener("click", () => setBig(!root.classList.contains("is-big")));
  q("#pg-ask").addEventListener("submit", e => {
    e.preventDefault();
    vm.answerWith(q("#pg-answer").value);
    q("#pg-answer").value = "";
    q("#pg-canvas").focus({ preventScroll: true });
    kick();
  });

  const canvas = q("#pg-canvas");
  let held = null;
  const point = e => {
    const r = canvas.getBoundingClientRect();
    vm.mouse.x = Math.max(-240, Math.min(240, ((e.clientX - r.left) / r.width) * STAGE_W - STAGE_W / 2));
    vm.mouse.y = Math.max(-180, Math.min(180, STAGE_H / 2 - ((e.clientY - r.top) / r.height) * STAGE_H));
  };
  canvas.addEventListener("pointermove", e => {
    if (held && held.id !== e.pointerId) return;
    point(e);
    // 動かして いない ときは、つかんで 置きなおせる
    if (held && held.drag && !vm.running) {
      const dx = vm.mouse.x - held.x, dy = vm.mouse.y - held.y;
      if (held.moved || Math.hypot(dx, dy) > 5) {
        held.moved = true;
        const down = held.drag.pen.down;
        held.drag.pen.down = false;
        vm.move(held.drag, Math.round(held.sx + dx), Math.round(held.sy + dy));
        held.drag.pen.down = down;
        refreshProps();
        kick();
      }
    }
  });
  canvas.addEventListener("pointerdown", e => {
    if (held) return;
    audio.wake();
    point(e);
    vm.mouse.down = true;
    const hit = vm.pick(vm.mouse.x, vm.mouse.y);
    held = { id: e.pointerId, x: vm.mouse.x, y: vm.mouse.y, drag: hit.isStage || vm.running ? null : hit, sx: hit.x, sy: hit.y, moved: false, hit };
    canvas.setPointerCapture(e.pointerId);
    if (vm.running) { vm.click(hit); if (!hit.isStage) guide.did("tap"); }
    kick();
  });
  const up = e => {
    if (!held || held.id !== e.pointerId) return;
    vm.mouse.down = false;
    if (held.moved) changed();
    else if (held.drag || held.hit.isStage) { if (!vm.running) { vm.click(held.hit); if (!held.hit.isStage) guide.did("tap"); } }
    held = null;
    kick();
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
}

async function rename() {
  const r = await askText(title("pg_rename"), project.name);
  if (r && r.text) { project.name = r.text; refreshName(); changed(); }
}

function setBig(on) {
  root.classList.toggle("is-big", on);
  document.body.classList.toggle("pg-big-on", on);
  const b = q("#pg-big");
  b.innerHTML = icon(on ? I.small : I.big);
  b.setAttribute("aria-label", t(on ? "pg_small" : "pg_big"));
  fit();
}

/** 名前・大きさ・絵を 直す 所。縦の 画面では、同じ 画面の ブロックの 上に 重ねて 出す */
function setMore(on) {
  root.classList.toggle("is-more", on);
  const b = q("#pg-morebtn");
  b.setAttribute("aria-expanded", String(on));
  setRuby(b, tm(on ? "pg_close" : "pg_more"));
}

/** 舞台・案内・ブロック・棚が、送らなくても 1 画面に 入る 高さに する */
function sizeUp() {
  const box = q(STACK.matches ? ".pg-edit" : ".pg-main");
  q(".pg-edit").style.height = q(".pg-main").style.height = "";
  if (root.classList.contains("is-big")) return;
  const top = box.getBoundingClientRect().top, whole = innerHeight - (top + scrollY) - 10, least = STACK.matches ? 380 : 480;
  // 見出しまで 入れると せまい ときは、見出しを 画面の 外へ 送った 高さに する
  // 案内の 長さは 手順ごとに 変わる。1 度 送ったら、画面の 大きさが 変わるまで もどさない（途中で 画面が 動くと 見失う）
  if (at !== innerWidth + "x" + innerHeight) short = false;
  at = innerWidth + "x" + innerHeight;
  short = short || whole < least;
  const tall = !short ? whole : Math.max(220, innerHeight - (top - root.getBoundingClientRect().top) - 10);
  box.style.height = tall + "px";
  q(".pg-more").style.height = STACK.matches ? tall + "px" : "";
}
let short = false, at = "";
/** 1 画面に 入る 所まで 送る */
const settle = () => {
  if (root.classList.contains("is-big")) return;
  if (short) root.scrollIntoView({ block: "start" }); else if (guide.on) scrollTo(0, 0); // 長い 一覧を 開くと ブラウザが 画面を ずらす ことが ある
};

function fit() {
  if (!active) return;
  sizeUp();
  if (stage) stage.resize();
  if (editor && q("#pg-ws").clientWidth) editor.resize();
  if (demo && editor) editor.fitAll();
  dirty = true;
  kick();
}

// --- 作品 --------------------------------------------------------------------

function openProject(p) {
  if (guide.on && !guide.opening) guide.end();
  if (vm) { vm.stopAll(); audio.stop(); }
  project = p;
  if (!project.msgs.length) project.msgs.push({ id: newId("m"), name: t("pg_msg1") });
  sprite = project.sprites[1] || project.sprites[0];
  newVm();
  delete q("#pg-props").dataset.of; // 写しは キャラクターの 番号が 同じ。前の 作品の 欄を のこさない
  if (!demo) try { localStorage.setItem(LAST, project.id); } catch (error) { /* つぎに 開く ときに 一覧から えらべば よい */ }
  if (editor) { editor.close(); editor = null; }
  makeEditor();
  refreshAll();
}

function newVm() {
  vm = new VM(project, stage.io(audio));
  if (demo) vm.slow = 0.55;
  stage.vm = vm;
  vm.io.penClear();
}

/** お手本を 動かして 見せる。ブロックは さわれない。保存も しない */
function openDemo(p, last) {
  setMore(false);
  if (saveTimer) saveNow();
  if (!demo) held = project;
  demo = new Demo({
    vm: () => vm, target: () => vm.target(sprite.id), spriteBox: () => boxAt(vm.target(sprite.id)), answer: () => t("pa_robot"),
    mouseBox: () => boxAt({ ...vm.mouse, size: 30 }), keyButton: k => q(".pg-key.is-" + k),
    restart: () => {
      vm.stopAll();
      project = demo.project();
      sprite = project.sprites[1];
      newVm();
      // 2 回目からは 音を 出さない（ずっと 鳴ると うるさい）
      Object.assign(vm.io, { playSound: () => 0.3, playNote() {} });
      refreshAll();
    },
  }, p, last);
  guide.opening = true;
  openProject(demo.project());
  guide.opening = false;
  settle();
}
function closeDemo(back) {
  if (!demo) return;
  demo = null;
  dressDemo();
  vm.stopAll();
  if (back) { guide.opening = true; openProject(held); guide.opening = false; }
  held = null;
}
/** 見て いる あいだは、ブロックや キャラクターの 段を 押せなく する */
function dressDemo() {
  root.classList.toggle("is-demo", !!demo);
  for (const s of [".pg-edit", ".pg-strip", ".pg-more"]) q(s).inert = !!demo;
}

/** 舞台の 上の x・y に いる ものの、画面での 四角 */
function boxAt(o) {
  const r = q("#pg-canvas").getBoundingClientRect(), k = r.width / STAGE_W, w = 90 * k * o.size / 100;
  return { left: r.left + (o.x + STAGE_W / 2) * k - w / 2, top: r.top + (STAGE_H / 2 - o.y) * k - w / 2, width: w, height: w };
}

function makeEditor() {
  editor = openEditor(q("#pg-ws"), {
    project, sprite,
    onChange: () => {
      const before = JSON.stringify(defsOf(sprite));
      keepBlocks();
      changed();
      refreshKeys();
      q("#pg-empty").classList.toggle("is-hidden", !editor.empty());
      if (before !== JSON.stringify(defsOf(sprite))) editor.refresh();
    },
    onRun: (json, svg) => {
      audio.wake();
      const v = vm.runBlock(sprite.id, json);
      if (v !== undefined) showValue(svg, typeof v === "number" ? toStr(v) : String(v));
      kick();
    },
    level: () => level || "high",
    newMsg, renameVar, deleteVar, newVar, newBlock: () => editBlock(null), editBlock,
  }, { row: ROW.matches });
  q("#pg-empty").classList.toggle("is-hidden", !editor.empty());
  dressDemo();
}

/** 作業場の 並びを 作品と エンジンに 移す */
function keepBlocks() {
  if (!editor || !sprite) return;
  sprite.blocks = editor.save();
  if (vm) vm.setBlocks(sprite.id, sprite.blocks);
}

function changed() {
  if (demo) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 700);
}
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  if (!project || demo) return;
  keepBlocks();
  vm.store();
  const kept = saveProject(project), first = !kept && !saveWarned;
  saveWarned = !kept;
  q("#pg-nosave").classList.toggle("is-hidden", kept);
  if (first) {
    openPanel(title("pg_saveFailed"), (body, close) => body.append(el("div", { class: "pg-row" }, el("button", { type: "button", class: "btn-ghost pg-main-btn", marked: tm("pg_export"), onclick: () => { exportFile(); close(); } }))));
  }
}

function exportFile() {
  keepBlocks();
  vm.store();
  const url = URL.createObjectURL(new Blob([toFile(project)], { type: "application/json" }));
  const a = el("a", { href: url, download: (project.name.replace(/[\\/:*?"<>|]/g, "") || "program") + ".json" });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function showLessons() {
  openPanel(title("pg_lessons"), (body, close) => {
    const list = LESSONS[level];
    body.append(
      el("p", { class: "pg-note", marked: tm("pg_lessonsNote") }),
      el("p", { class: "pg-count", marked: tm("pg_level_" + level) + "　" + tm("pg_lessonsDone", list.filter(l => done.includes(l.id)).length, list.length) }),
      el("div", { class: "pg-cards" }, ...list.map((l, i) => el("button", { type: "button", class: "pg-card" + (done.includes(l.id) ? " is-done" : ""), onclick: () => { close(); guide.start(l); } },
        el("img", { src: srcOf({ art: CAST.find(c => c.id === l.cast).arts[0] }), alt: "" }),
        el("span", {}, el("b", { class: "pg-num" }, el("i", {}, String(i + 1)), el("span", { marked: tm("pl_" + l.id) })), done.includes(l.id) ? el("em", { class: "pg-tag is-done", marked: tm("pg_lessonDone") }) : null)))),
      el("div", { class: "pg-row" }, el("button", { type: "button", class: "btn-ghost", marked: tm("pg_what"), onclick: () => { close(); guide.intro(); } }),
        el("button", { type: "button", class: "btn-ghost", marked: tm("pg_level"), onclick: () => { close(); showLevels(); } })));
  }, { wide: true });
}

function showLevels() {
  openPanel(title("pg_level"), (body, close) => body.append(el("div", { class: "pg-levels" }, ...LEVEL_IDS.map(id =>
    el("button", { type: "button", class: "pg-card", "aria-pressed": String(id === level), onclick: () => { close(); guide.end(); setLevel(id); } },
      el("span", {}, el("b", { marked: tm("pg_level_" + id) }), el("small", { marked: tm("pg_levelNote_" + id) })))))));
}

function showProjects() {
  if (saveTimer) saveNow();
  openPanel(title("pg_projects"), (body, close) => {
    const card = (name, note, src, tag, run) => el("button", { type: "button", class: "pg-card", onclick: () => { close(); run(); } },
      src ? el("img", { src, alt: "" }) : null, el("span", {}, el("b", { marked: name }), note ? el("small", { marked: note }) : null, tag ? el("em", { class: "pg-tag", marked: tag }) : null));
    const file = el("input", { type: "file", accept: ".json,application/json", class: "is-hidden", onchange: async () => {
      const text = file.files[0] ? await file.files[0].text() : "";
      const p = fromFile(text);
      if (!p) { warn.classList.remove("is-hidden"); return; }
      close();
      openProject(p);
      changed();
    } });
    const warn = el("p", { class: "pg-warn is-hidden", role: "alert", marked: tm("pg_importBad") });
    // いまの 段階の お手本を 先に 出す
    const own = LEVELS[level || "low"].samples, ordered = [...own, ...SAMPLE_IDS.filter(id => !own.includes(id))];
    const mine = el("div", { class: "pg-mine" });
    const list = () => {
      const all = listProjects();
      mine.replaceChildren(...(all.length ? all.map(x => el("div", { class: "pg-mine-row" + (x.id === project.id ? " is-now" : "") },
        el("button", { type: "button", class: "pg-mine-open", onclick: () => { const p = loadProject(x.id); if (p) { close(); openProject(p); } else tell("pg_cannotOpen"); } }, putName(el("span"), x.name)),
        el("button", { type: "button", class: "btn-ghost btn-danger", "aria-label": t("pg_delete") + " " + x.name, marked: tm("pg_delete"), onclick: async () => {
          if (!await confirmBox(title("pg_deleteAsk", x.name), "pg_delete")) return;
          deleteProject(x.id);
          if (x.id === project.id) { clearTimeout(saveTimer); saveTimer = 0; openProject(blankProject(t)); }
          list();
        } }))) : [el("p", { class: "pg-note", marked: tm("pg_noMine") })]));
    };
    list();
    body.append(
      el("div", { class: "pg-row" },
        el("button", { type: "button", class: "btn-ghost pg-main-btn", marked: tm("pg_newProject"), onclick: () => { close(); openProject(blankProject(t)); } }),
        el("button", { type: "button", class: "btn-ghost", marked: tm("pg_copy"), onclick: () => {
          saveNow();
          const p = fromFile(toFile(project));
          p.name = t("pg_copyName", p.name).slice(0, 60);
          close();
          openProject(p);
          changed();
        } }),
        el("button", { type: "button", class: "btn-ghost", marked: tm("pg_export"), onclick: exportFile }),
        el("button", { type: "button", class: "btn-ghost", marked: tm("pg_import"), onclick: () => file.click() }), file,
        el("button", { type: "button", class: "btn-ghost", marked: tm("pg_rename"), onclick: () => { close(); rename(); } })),
      warn,
      // 続きを 開く 子が 多い。自分の 作品を お手本より 先に 出す
      el("h4", { class: "pg-h", marked: tm("pg_mine") }), mine,
      el("h4", { class: "pg-h", marked: tm("pg_samples") }),
      el("div", { class: "pg-cards" }, ...ordered.map(id => {
        const p = makeSample(id, t), who = p.sprites[p.sprites.length - 1];
        return card(tm("ps_" + id), tm("ps_" + id + "Note"), srcOf(who.costumes[0]), tm("pg_level_" + LEVEL_IDS.find(l => LEVELS[l].samples.includes(id))), () => openProject(p));
      })),
      el("p", { class: "pg-note pg-credit" }, el("span", { marked: tm("pg_credit") }), el("a", { href: "/THIRD-PARTY-NOTICES.txt", target: "_blank", rel: "noopener", marked: tm("c_skyCreditLink") })),
    );
  }, { wide: true });
}

// --- 変数・メッセージ・自分の ブロック ---------------------------------------------

async function newMsg() {
  if (project.msgs.length >= LIMIT.vars) { tell("pg_full"); return null; }
  const r = await askText(title("pg_msgName"));
  if (!r || !r.text) return null;
  const same = project.msgs.find(m => m.name === r.text);
  if (same) return same.id;
  const m = { id: newId("m"), name: r.text };
  project.msgs.push(m);
  changed();
  return m.id;
}

const taken = (name, list, skip) => project.vars.some(v => v.id !== skip && v.list === list && v.name === name && (!v.sprite || v.sprite === sprite.id));
const sorry = () => openPanel(title("pg_nameTaken"), (body, close) => body.append(el("div", { class: "pg-row" }, el("button", { type: "button", class: "btn-ghost", marked: tm("pg_close"), onclick: () => close() }))));

async function newVar(list) {
  if (project.vars.length >= LIMIT.vars) { tell("pg_full"); return; }
  const radios = sprite.isStage ? null : [{ id: "all", label: tm("pg_forAll") }, { id: "this", label: tm("pg_forThis") }];
  const r = await askText(title(list ? "pg_listName" : "pg_varName"), "", { radios });
  if (!r || !r.text) return;
  if (taken(r.text, list)) { sorry(); return; }
  project.vars.push({ id: newId("v"), name: r.text, sprite: r.pick === "this" ? sprite.id : null, list, show: true, value: list ? [] : 0 });
  vm.syncVars();
  editor.refresh();
  changed();
  dirty = true;
  kick();
}

async function renameVar(id) {
  const v = project.vars.find(x => x.id === id);
  if (!v) return;
  const r = await askText(title(v.list ? "pg_listName" : "pg_varName"), v.name);
  if (!r || !r.text || r.text === v.name) return;
  if (taken(r.text, v.list, id)) { sorry(); return; }
  v.name = r.text;
  keepBlocks();
  editor.reload();
  changed();
  dirty = true;
  kick();
}

async function deleteVar(id) {
  const v = project.vars.find(x => x.id === id);
  if (!v || !await confirmBox(title("pg_deleteVarAsk", v.name), "pg_delete")) return;
  keepBlocks();
  project.vars = project.vars.filter(x => x !== v);
  for (const s of project.sprites) { s.blocks = without(s.blocks, b => b.fields && (b.fields.VAR === id || b.fields.LIST === id)); vm.setBlocks(s.id, s.blocks); }
  vm.syncVars();
  editor.reload();
  changed();
  dirty = true;
  kick();
}

/** 合う ブロックを 消す。下に つながって いた ものは 上へ つめる */
function without(json, bad) {
  const tops = json && json.blocks && json.blocks.blocks;
  if (!tops) return json;
  const clean = b => {
    if (!b) return undefined;
    const next = clean(b.next && b.next.block);
    if (bad(b)) return next && { ...next, x: b.x, y: b.y };
    const out = { ...b };
    if (next) out.next = { block: next }; else delete out.next;
    if (b.inputs) {
      out.inputs = {};
      for (const [k, i] of Object.entries(b.inputs)) {
        const inner = clean(i.block), kept = { ...i };
        if (inner) kept.block = inner; else delete kept.block;
        if (kept.block || kept.shadow) out.inputs[k] = kept;
      }
    }
    return out;
  };
  return { blocks: { languageVersion: 0, blocks: tops.map(clean).filter(Boolean) } };
}

async function editBlock(id) {
  keepBlocks();
  const old = id ? defsOf(sprite).find(d => d.id === id) : null;
  if (id && !old) return;
  const r = await askText(title("pg_blockName"), old ? old.name : "", {
    more: { ...title("pg_params"), value: old ? old.params.join("、") : "" },
    checks: [{ id: "warp", label: tm("pg_warp"), on: !!(old && old.warp) }],
  });
  if (!r || !r.text) return;
  const params = [...new Set(r.more.split(/[、,，]/).map(s => s.trim().slice(0, 30)).filter(Boolean))].slice(0, 10);
  const info = { id: old ? old.id : newId("f"), name: r.text, params, warp: r.warp };
  if (!old) {
    const tops = (sprite.blocks && sprite.blocks.blocks.blocks) || [];
    const right = tops.length ? Math.max(...tops.map(b => b.x || 0)) + 320 : 40;
    sprite.blocks = { blocks: { languageVersion: 0, blocks: [...tops, { type: "my_def", id: newId("b"), x: right, y: 40, extraState: info }] } };
  } else {
    // 使って いる ところも 直す。名前が 同じ 入れものは 中身を のこす
    const fix = b => {
      if (!b) return;
      if (b.type === "my_def" && b.extraState.id === info.id) b.extraState = info;
      if (b.type === "my_call" && b.extraState.id === info.id) {
        const had = b.inputs || {};
        b.inputs = Object.fromEntries(params.map((p, i) => {
          const at = old.params.indexOf(p);
          return ["ARG" + i, (at >= 0 && had["ARG" + at]) || { shadow: { type: "in_text", fields: { V: "" } } }];
        }));
        b.extraState = { id: info.id, name: info.name, params };
      }
      Object.values(b.inputs || {}).forEach(i => fix(i.block));
      fix(b.next && b.next.block);
    };
    sprite.blocks.blocks.blocks.forEach(fix);
  }
  vm.setBlocks(sprite.id, sprite.blocks);
  editor.reload();
  q("#pg-empty").classList.add("is-hidden");
  changed();
}

// --- キャラクターと 絵 ------------------------------------------------------------

function select(s) {
  if (s === sprite) return;
  keepBlocks();
  sprite = s;
  editor.open(s);
  q("#pg-empty").classList.toggle("is-hidden", !editor.empty());
  refreshAll();
}

const freeName = (name, list) => { let out = name, n = 2; while (list.some(x => x.name === out)) { out = name + n; n += 1; } return out; };

const tell = key => openPanel(title(key), (body, close) => body.append(el("div", { class: "pg-row" }, el("button", { type: "button", class: "btn-ghost pg-main-btn", marked: tm("pg_close"), onclick: () => close() }))));

function addSprite(s) {
  s.name = freeName(s.name, project.sprites);
  if (project.sprites.length > 1) { s.x = Math.round(Math.random() * 200 - 100); s.y = Math.round(Math.random() * 120 - 60); }
  project.sprites.push(s);
  vm.addSprite(s);
  select(s);
  changed();
  kick();
}

function pickOne(key, items) {
  return openPanel(title(key), (body, close) => {
    if (items.some(i => i.group)) {
      const tabs = el("div", { class: "pg-groups", role: "group" }, ...["all", ...CAST_GROUPS].map(g => el("button", { type: "button", class: "pg-group", "aria-pressed": String(g === "all"), marked: tm("pg_cast_" + g), onclick: e => {
        tabs.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
        body.querySelectorAll(".pg-pick[data-group]").forEach(b => { b.hidden = g !== "all" && b.dataset.group !== g; });
      } })));
      body.append(tabs);
    }
    body.append(el("div", { class: "pg-picks" },
      el("button", { type: "button", class: "pg-pick pg-pick-draw", onclick: () => close("_paint") }, el("i", { "aria-hidden": "true" }), el("span", { marked: tm("pg_paint") })),
      ...items.map(i => el("button", { type: "button", class: "pg-pick", "data-group": i.group, onclick: () => close(i) }, el("img", { src: srcOf(i.costume), alt: "", loading: "lazy" }), el("span", { marked: i.label })))));
  }, { wide: true });
}

async function onAddSprite() {
  if (project.sprites.length >= LIMIT.sprites) { tell("pg_full"); return; }
  const r = await pickOne("pg_addSprite", CAST.map(c => ({ id: c.id, group: c.group, costume: { art: c.arts[0] }, label: tm("pa_" + c.id) })));
  if (!r) return;
  if (r === "_paint") {
    const png = await paint();
    if (png) addSprite(makeSprite(t("pa_drawn"), [{ id: newId("c"), name: t("pa_drawn"), png }]));
  } else addSprite(castSprite(r.id, t));
}

async function onAddLook() {
  if (sprite.costumes.length >= LIMIT.costumes) { tell("pg_full"); return; }
  const back = sprite.isStage;
  const items = back ? BACKDROP_IDS.map(b => ({ costume: { art: b }, label: tm("pa_" + b) }))
    : CAST.flatMap(c => c.arts.map((art, i) => ({ group: c.group, costume: { art }, label: tm("pa_" + c.id) + (c.arts.length > 1 ? i + 1 : "") })));
  const r = await pickOne(back ? "pg_addBackdrop" : "pg_addCostume", items);
  if (!r) return;
  let costume;
  if (r === "_paint") {
    const png = await paint({ backdrop: back });
    if (!png) return;
    costume = { id: newId("c"), name: t("pa_drawn"), png };
  } else costume = makeCostume(r.costume.art, t("pa_" + (back ? r.costume.art : CAST.find(c => c.arts.includes(r.costume.art)).id)));
  costume.name = freeName(costume.name, sprite.costumes);
  sprite.costumes.push(costume);
  setLook(sprite.costumes.length - 1);
}

function setLook(i) {
  vm.setCostume(vm.target(sprite.id), i);
  editor.refresh();
  refreshAll();
  changed();
  kick();
}

/** ほかの キャラクターや 絵が 減った ときは、それを 指す ブロックの 中身も 直る（読み直し） */
function afterRemove() {
  editor.reload();
  keepBlocks();
  refreshAll();
  changed();
  kick();
}

async function removeSprite(s) {
  if (!await confirmBox(title("pg_deleteAsk", s.name), "pg_delete")) return;
  keepBlocks();
  vm.removeSprite(s.id);
  project.sprites = project.sprites.filter(x => x !== s);
  project.vars = project.vars.filter(v => v.sprite !== s.id);
  vm.syncVars();
  sprite = project.sprites[1] || project.sprites[0];
  editor.open(sprite);
  afterRemove();
}

function copySprite(s) {
  if (project.sprites.length >= LIMIT.sprites) { tell("pg_full"); return; }
  keepBlocks();
  vm.store();
  const c = JSON.parse(JSON.stringify(s));
  c.id = newId("s");
  let text = JSON.stringify(c.blocks);
  // 自分だけの 変数は、写しにも 自分の ものを 作る
  for (const v of project.vars.filter(x => x.sprite === s.id)) {
    const copy = { ...JSON.parse(JSON.stringify(v)), id: newId("v"), sprite: c.id };
    project.vars.push(copy);
    text = text.split(`"${v.id}"`).join(`"${copy.id}"`);
  }
  c.blocks = JSON.parse(text);
  addSprite(c);
}

// --- 右がわの 表示 -----------------------------------------------------------------

function refreshAll() { refreshName(); refreshProps(); refreshSprites(); refreshLooks(); refreshKeys(); dirty = true; kick(); }
/** お手本の 名前の ままなら、ふりがなを 付ける。自分で 付けた 名前は そのまま */
function putName(e, name) {
  const sample = SAMPLE_IDS.find(id => t("ps_" + id) === name);
  if (sample) setRuby(e, tm("ps_" + sample)); else e.textContent = name || t("pg_untitled");
  return e;
}
function refreshName() { putName(q("#pg-name"), project.name); q("#pg-name").setAttribute("aria-label", t("pg_rename") + " " + project.name); }

function refreshProps() {
  const box = q("#pg-props"), s = sprite, target = vm.target(s.id);
  if (box.dataset.of !== s.id) {
    box.dataset.of = s.id;
    if (s.isStage) { box.replaceChildren(el("b", { class: "pg-stage-name", marked: tm("pg_stage") })); return; }
    const name = el("input", { type: "text", class: "pg-input", maxlength: 40, "data-p": "name", onchange: () => {
      s.name = name.value.trim() || s.name;
      name.value = s.name;
      target.name = s.name;
      keepBlocks();
      editor.reload();
      refreshSprites();
      changed();
    } });
    const number = (key, get, set) => {
      const input = el("input", { type: "number", class: "pg-input", "data-p": key, step: 1, onchange: () => { set(Number(input.value) || 0); refreshProps(); changed(); kick(); } });
      return el("label", { class: "pg-prop" }, el("span", { marked: tm("pg_" + key) }), input);
    };
    const shown = el("input", { type: "checkbox", "data-p": "shown", onchange: () => { target.visible = shown.checked; vm.redraw = dirty = true; changed(); kick(); } });
    box.replaceChildren(
      el("label", { class: "pg-prop is-name" }, el("span", { marked: tm("pg_nameLabel") }), name),
      number("x", null, v => vm.move(target, v, target.y)), number("y", null, v => vm.move(target, target.x, v)),
      number("size", null, v => vm.setSize(target, v)), number("dir", null, v => vm.turnTo(target, v)),
      el("label", { class: "pg-check" }, shown, el("span", { marked: tm("pg_shown") })),
      el("span", { class: "pg-prop-btns" },
        el("button", { type: "button", class: "btn-ghost", marked: tm("pg_copy"), onclick: () => copySprite(s) }),
        el("button", { type: "button", class: "btn-ghost btn-danger", marked: tm("pg_delete"), onclick: () => removeSprite(s) })),
    );
  }
  if (s.isStage) return;
  const set = (key, v) => { const i = box.querySelector(`[data-p="${key}"]`); if (i && document.activeElement !== i) i.value = v; };
  set("name", s.name);
  set("x", Math.round(target.x));
  set("y", Math.round(target.y));
  set("size", Math.round(target.size));
  set("dir", Math.round(target.dir));
  box.querySelector('[data-p="shown"]').checked = target.visible;
}

const thumb = (costume, name, on, run) => el("button", { type: "button", class: "pg-thumb", "aria-pressed": String(on), onclick: run }, el("img", { src: srcOf(costume), alt: "" }), el("span", {}, name));
const adder = (key, run) => el("button", { type: "button", class: "pg-thumb pg-add", "aria-label": t(key), onclick: run }, "＋");

function refreshSprites() {
  const now = s => s.costumes[vm.target(s.id).costume] || s.costumes[0];
  q("#pg-sprites").replaceChildren(
    ...[...project.sprites.slice(1)].map(s => thumb(now(s), s.name, s === sprite, () => select(s))), adder("pg_addSprite", onAddSprite),
    thumb(now(project.sprites[0]), t("pg_stage"), sprite.isStage, () => select(project.sprites[0])));
  const last2 = q("#pg-sprites").lastElementChild.querySelector("span");
  setRuby(last2, tm("pg_stage"));
}

function refreshLooks() {
  const back = sprite.isStage, target = vm.target(sprite.id);
  setRuby(q("#pg-looks-title"), tm(back ? "pg_backdrops" : "pg_costumes"));
  const now = sprite.costumes[target.costume];
  q("#pg-looks").replaceChildren(
    ...sprite.costumes.map((c, i) => thumb(c, c.name, i === target.costume, () => setLook(i))),
    adder(back ? "pg_addBackdrop" : "pg_addCostume", onAddLook),
    el("span", { class: "pg-look-btns" },
      el("button", { type: "button", class: "btn-ghost", marked: tm("pg_edit"), onclick: async () => {
        const png = await paint({ backdrop: back, costume: now });
        if (!png) return;
        delete now.art;
        now.png = png;
        refreshAll();
        changed();
      } }),
      sprite.costumes.length > 1 ? el("button", { type: "button", class: "btn-ghost btn-danger", marked: tm("pg_delete"), onclick: async () => {
        if (!await confirmBox(title("pg_deleteAsk", now.name), "pg_delete")) return;
        sprite.costumes.splice(target.costume, 1);
        vm.setCostume(target, Math.max(0, target.costume - 1));
        afterRemove();
      } }) : null));
}

/** 画面の キー。作品で 使って いる キーだけ 出す（スマホには キーボードが 無い） */
function refreshKeys() {
  const text = project.sprites.map(s => JSON.stringify(s.blocks || "")).join();
  const used = new Set([...text.matchAll(/"KEY":"(\w+)"/g)].map(m => m[1]));
  // 練習で 使う キーは はじめから 出す（途中で 出ると、画面が 下へ ずれる）
  if (guide.lesson && (guide.mode === "do" || guide.mode === "show" || guide.opening)) guide.lesson.steps.forEach(s => { const k = s.key || (s.pick === "KEY" && s.to); if (k) used.add(k); });
  if (used.delete("any")) used.add("space");
  const arrows = ["left", "up", "down", "right"].filter(k => used.has(k));
  const keys = [...arrows, ...KEYS.filter(k => used.has(k) && !arrows.includes(k))];
  const box = q("#pg-keys");
  if (box.dataset.keys === keys.join()) return;
  box.dataset.keys = keys.join();
  box.replaceChildren(...keys.map(k => {
    const b = el("button", { type: "button", class: "pg-key is-" + k, "aria-label": t(k.length > 1 ? "pm_key_" + k : "pg_key" + k) });
    if (I[k]) b.innerHTML = icon(I[k]); else if (k.length > 1) setRuby(b, tm("pm_key_" + k)); else { b.textContent = k.toUpperCase(); b.setAttribute("aria-label", k); }
    const down = e => { e.preventDefault(); audio.wake(); b.setPointerCapture(e.pointerId); vm.keyDown(k); guide.did("key", k); kick(); };
    const up = () => { vm.keyUp(k); kick(); };
    b.addEventListener("pointerdown", down);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("contextmenu", e => e.preventDefault());
    // 読み上げや キーボードで 押した とき（pointer が 来ない）
    b.addEventListener("click", e => { if (e.detail === 0) { vm.keyDown(k); guide.did("key", k); kick(); setTimeout(up, 120); } });
    return b;
  }));
  fit();
}

/** 値の ブロックを 押した ときの 答え */
function showValue(svg, text) {
  root.querySelectorAll(".pg-value").forEach(e => e.remove());
  const r = svg.getBoundingClientRect(), base = root.getBoundingClientRect();
  const tip = el("p", { class: "pg-value", role: "status" }, text === "" ? "—" : text.slice(0, 200));
  tip.style.left = Math.max(4, Math.min(base.width - 120, r.left - base.left)) + "px";
  tip.style.top = r.bottom - base.top + 8 + "px";
  root.append(tip);
  setTimeout(() => tip.remove(), 3000);
}

// --- 毎コマ -----------------------------------------------------------------------

/** 何か 動く ときだけ 回す（置いて おくだけで 電池を 使わない） */
function kick() { if (active && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

const hasTimerHat = () => [...vm.programs.values()].some(p => p.hats.some(h => h.type === "ev_timer"));
let asked = null, hero = null, spoke = "";

function loop(now) {
  raf = 0;
  if (!active || !vm) return;
  const step = 1000 / FPS;
  if (now - last >= step - 2) {
    last = now - last > step * 3 ? now : last + step;
    // 1 コマで 終わる ものも「動いて、止まった」と 数える
    if (vm.running) wasRunning = true;
    if (demo) demo.frame();
    try { if (vm.frame()) dirty = true; } catch (error) { vm.stopAll(); console.error(error); tell("pg_broke"); }
    if (vm.redraw) dirty = true;
    if (dirty) { stage.render(); dirty = false; }
    afterFrame();
  }
  if (vm.running || dirty || vm.redraw || (vm.live && hasTimerHat())) raf = requestAnimationFrame(loop);
}

function afterFrame() {
  if (editor && demo) editor.glow(vm.running && vm.at ? [vm.at] : []);
  else if (editor) editor.glow(vm.threads.filter(th2 => th2.target.id === sprite.id).map(th2 => th2.top).filter((v, i, a) => a.indexOf(v) === i));
  root.classList.toggle("is-running", vm.running);
  if (vm.asking !== asked) {
    asked = vm.asking;
    q("#pg-ask").classList.toggle("is-hidden", !asked);
    if (asked) {
      q("#pg-question").textContent = asked.text;
      if (!demo) q("#pg-answer").focus({ preventScroll: true });
    }
  }
  // 目で 見えない 人にも、せりふを 伝える
  const said = vm.targets.filter(x => x.say && x.visible).map(x => x.name + ": " + x.say.text).join(" / ");
  if (said !== spoke) { spoke = said; if (said) q("#pg-said").textContent = said; }
  if (wasRunning && !vm.running) {
    if (!said) q("#pg-said").textContent = t("pg_stopped");
    vm.store();
    refreshSprites();
    refreshLooks();
    refreshProps();
  }
  wasRunning = vm.running;
}

// --- 出入り ------------------------------------------------------------------------

const KEY_NAMES = { " ": "space", ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "enter" };
const keyOf = e => KEY_NAMES[e.key] || (/^[a-z0-9]$/i.test(e.key) ? e.key.toLowerCase() : null);

function onKey(e) {
  if (!active || !vm) return;
  if (e.key === "Escape" && root.classList.contains("is-big")) { setBig(false); return; }
  const k = keyOf(e);
  if (!k) return;
  if (e.type === "keyup") { vm.keyUp(k); return; }
  // 字を 打って いる とき・ブロックを キーボードで 動かして いる ときは 取らない
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
  const at = document.activeElement;
  const free = !at || at === document.body || at.id === "pg-canvas";
  if (!free) return;
  if (["space", "up", "down", "left", "right"].includes(k)) e.preventDefault();
  audio.wake();
  if (e.repeat) vm.pressKey(k); else { vm.keyDown(k); guide.did("key", k); }
  kick();
}

function first() {
  let id = null;
  try { id = localStorage.getItem(LAST); } catch (error) { /* 新しく 始める */ }
  return (id && loadProject(id)) || blankProject(t);
}

let ready = false;
export function renderProgram() {
  active = true;
  root = document.getElementById("program-body");
  if (!ready) {
    ready = true;
    audio = new Audio();
    guide = new Guide({
      get root() { return root; },
      get card() { return q("#pg-guide"); },
      editor: () => editor, level: () => level || "low", setLevel,
      onSamples: showProjects,
      // 練習は 新しい 作品で する。いまの 作品は のこって いる
      focusStage: () => q("#pg-canvas").focus({ preventScroll: true }),
      // 練習の 主役を えらんで いれば undefined、ちがえば その ボタン、もう 居なければ null
      hero: () => {
        const i = project.sprites.findIndex(s => s.id === hero);
        return i < 0 ? null : sprite.id === hero ? undefined : q("#pg-sprites").children[i - 1];
      },
      spriteBox: () => boxAt(vm.target(sprite.id)),
      demo: () => { const at = demo && demo.tick(); kick(); return at; },
      onIntro: () => openDemo(introProject(t), { do: "go" }),
      onAsk: () => closeDemo(true),
      onShow: lesson => openDemo(finishedLesson(lesson, t), lesson.steps.at(-1)),
      onDone: lesson => { if (!done.includes(lesson.id)) { done.push(lesson.id); try { localStorage.setItem(DONE, JSON.stringify(done)); } catch (error) { /* しるしが のこらない だけ */ } } },
      onStart: lesson => { closeDemo(false); setMore(false); if (saveTimer) saveNow(); guide.opening = true; openProject(lessonProject(lesson, t)); hero = sprite.id; guide.opening = false; settle(); },
      onEnd: () => { root.classList.remove("is-guided"); root.classList.remove("is-step"); delete root.dataset.guide; closeDemo(true); fit(); },
      onCard: () => { root.classList.add("is-guided"); fit(); if (!demo) editor.keep(); settle(); },
    });
    setPrompt(async (message, value, done) => {
      const r = await askText(title("pg_value"), value, { numeric: askedNumber() });
      done(r ? r.text : null);
    });
    document.addEventListener("keydown", onKey);
    document.addEventListener("keyup", onKey);
    window.addEventListener("blur", () => { if (vm) vm.keys.clear(); });
    window.addEventListener("resize", () => { if (active) fit(); });
    // 閉じる 直前の 変更も のこす
    window.addEventListener("pagehide", () => { if (saveTimer) saveNow(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && saveTimer) saveNow(); });
    onPicture(() => { dirty = true; kick(); });
    const again = () => { if (active) rebuild(); };
    new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-ruby"] });
    for (const m of [STACK, ROW]) m.addEventListener("change", again);
  }
  rebuild();
}

function rebuild() {
  const before = builtFor;
  build();
  if (!project) openProject(first());
  else if (builtFor !== before) {
    vm.io = { ...vm.io, ...stage.io(audio) };
    makeEditor();
    refreshAll();
  }
  if (guide.kept) guide.resume();
  else if (guide.on) { if (builtFor !== before) { guide.key = ""; guide.run(); } } else if (!level && !listProjects().length && before === "") guide.intro();
  // さいしょの 絵を 読んで おく（始めた ときに ちらつかない）
  project.sprites.forEach(s => s.costumes.forEach(pictureOf));
  fit();
  if (builtFor !== before) settle();
}

export function stopProgram() {
  if (!active) return;
  if (saveTimer) saveNow();
  active = false;
  guide.pause();
  // 開いて いた 窓を ほかの 画面に のこさない
  document.querySelectorAll("dialog.pg-dialog[open]").forEach(d => d.close());
  if (editor) editor.hide();
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (vm) { vm.stopAll(); vm.keys.clear(); }
  if (audio) audio.stop();
  if (root.classList.contains("is-big")) setBig(false);
}
