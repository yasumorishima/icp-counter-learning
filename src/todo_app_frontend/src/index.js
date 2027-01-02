import { Actor, HttpAgent } from "@icp-sdk/core/agent";
import { idlFactory, canisterId as localCanisterId } from "../../declarations/todo_app_backend";
import { LANGS, RTL, t, tm, setLang, currentLang, detectLang, saveLang } from "./i18n";
import { setRuby } from "./ruby";
import { readPref, savePref } from "./prefs";
import { initDrill, renderHome as renderDrillHome, renderKiroku, renderAward } from "./drill";
import { initShogi, renderShogi } from "./shogi";
import { initSky, renderSky, stopSky } from "./sky";
import { renderAsobi, stopAsobi } from "./asobi";
import { initSolid, renderSolid, stopSolid } from "./solid";
import { applySeason, syncThemeColor, watchSeason } from "./season";
import { startAnalytics, trackPage, isAnalyticsOptedOut, setAnalyticsOptOut } from "./analytics";

// --- 接続 -------------------------------------------------------------------

const network = process.env.DFX_NETWORK || (process.env.NODE_ENV === "production" ? "ic" : "local");
const isLocal = network === "local";
const host = isLocal ? "http://127.0.0.1:4943" : "https://ic0.app";
const canisterId = isLocal ? localCanisterId : process.env.CANISTER_ID_TODO_APP_BACKEND;

// フッターの小さなカウンターだけが問い合わせを使う。だれとして送るかは要らない
const agent = new HttpAgent({ host });
const backend = Actor.createActor(idlFactory, { agent, canisterId });

async function ensureAgentReady() {
  if (!isLocal) return;
  try {
    await agent.fetchRootKey();
  } catch (error) {
    console.error("ローカル replica の root key を取得できません", error);
  }
}

// --- 言語 -------------------------------------------------------------------

setLang(detectLang());

/** 見出しや 説明文を いまの ことばで 書き直す。動く 部分は route() が 描き直す */
function applyLang() {
  const lang = currentLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.includes(lang) ? "rtl" : "ltr";

  document.querySelectorAll("[data-t]").forEach(el => {
    // <title> の中には <ruby> を置けない
    if (el.tagName === "TITLE") el.textContent = t(el.dataset.t);
    else setRuby(el, tm(el.dataset.t));
  });
  document.querySelectorAll("[data-t-ph]").forEach(el => {
    el.placeholder = t(el.dataset.tPh);
  });
  document.querySelectorAll("[data-t-aria]").forEach(el => {
    el.setAttribute("aria-label", t(el.dataset.tAria));
  });

  // 検索や 共有に 出る ぶんも 合わせる
  setMeta('meta[name="description"]', t("c_metaDesc"));
  setMeta('meta[property="og:title"]', t("c_siteName"));
  setMeta('meta[property="og:description"]', t("c_ogDesc"));

  $("legacy-counter").title = t("counterNote");
  renderAnalyticsToggle();
}

// --- アクセス解析の 止める ボタン（支援ページ） ------------------------------

function renderAnalyticsToggle() {
  const off = isAnalyticsOptedOut();
  setRuby($("ga-toggle"), tm(off ? "gaResume" : "gaStop"));
  $("ga-toggle").setAttribute("aria-pressed", off ? "true" : "false");
  setRuby($("ga-state"), tm(off ? "gaOff" : "gaOn"));
}

function setupAnalyticsToggle() {
  $("ga-toggle").addEventListener("click", () => {
    setAnalyticsOptOut(!isAnalyticsOptedOut());
    renderAnalyticsToggle();
  });
}

function setMeta(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.setAttribute("content", value);
}

function setupLangSelect() {
  const select = $("lang-select");
  select.innerHTML = LANGS.map(l => `<option value="${l.code}">${l.label}</option>`).join("");
  select.value = currentLang();
  select.addEventListener("change", () => {
    saveLang(setLang(select.value));
    applyLang();
    // いま 出ている 画面の 中身も 書き直す（動く 部分は data-t では 直らない）
    route();
  });
}

// --- 明るい / 暗い -----------------------------------------------------------

const SIZE_KEY = "drill.size";
const SIZES = ["m", "l", "xl"];

/** 既定はライト。端末が暗い設定でも、選ばれるまでは明るいままにする */
const DEFAULT_THEME = "light";

function currentTheme() {
  return document.documentElement.dataset.theme || DEFAULT_THEME;
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  // 端末の 上ぶちの 色は きせつ x 明暗で 変わる。色は CSS の --bg から 読む
  syncThemeColor();
}

/** 掃除ロボットと 野球ロボットでは、音・文字・ことばの ボタンを「⋯」に たたむ。外を 押すか Esc か 画面が かわると 閉じる */
/** 右上の ボタンを「⋯」に たたむか。たたむのは スマホの 幅と、掃除ロボット・野球ロボット */
const narrow = window.matchMedia("(max-width: 560px)");
function foldTools() {
  document.body.classList.toggle("fold-tools", narrow.matches || document.body.classList.contains("on-game"));
}

function setupTools() {
  foldTools();
  narrow.addEventListener("change", foldTools);
  const button = $("tools-toggle"), box = button.parentElement;
  const open = on => { document.body.classList.toggle("tools-open", on); button.setAttribute("aria-expanded", String(on)); };
  button.addEventListener("click", () => open(!document.body.classList.contains("tools-open")));
  // 中の ボタンは 押すと 描き直されて 消える ことが ある ので、通った 道で 見分ける
  document.addEventListener("click", event => { if (!event.composedPath().includes(box)) open(false); });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !document.body.classList.contains("tools-open")) return;
    open(false);
    button.focus();
  });
  window.addEventListener("hashchange", () => open(false));
}

/** 対局の 窓が 開いて いる 間は、Tab で 後ろへ 抜けない（将棋・チェス） */
function setupModals() {
  document.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const open = [...document.querySelectorAll(".shogi-modal:not(.is-hidden)")].find(box => box.getClientRects().length);
    if (!open) return;
    const buttons = [...open.querySelectorAll("button")], at = buttons.indexOf(document.activeElement);
    event.preventDefault();
    buttons[(at < 0 ? 0 : at + (event.shiftKey ? buttons.length - 1 : 1)) % buttons.length].focus();
  });
}

function setupTheme() {
  const stored = readPref("theme");
  applyTheme(stored === "dark" || stored === "light" ? stored : DEFAULT_THEME);

  $("theme-toggle").addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    savePref("theme", next);
  });
}

/**
 * もじの おおきさ。ふつう → 大きい → とても大きい の 3 段。
 * 端末の設定はそのままに、この場で選べるようにする（学校の共用端末でも使えるように）。
 */
function applySize(size) {
  document.documentElement.dataset.size = size;
}

function setupTextSize() {
  let stored = null;
  try {
    stored = localStorage.getItem(SIZE_KEY);
  } catch (error) {
    /* 保存できない環境でも その場の切り替えは効く */
  }
  applySize(SIZES.includes(stored) ? stored : SIZES[0]);

  $("size-toggle").addEventListener("click", () => {
    const now = document.documentElement.dataset.size || SIZES[0];
    const next = SIZES[(SIZES.indexOf(now) + 1) % SIZES.length];
    applySize(next);
    try {
      localStorage.setItem(SIZE_KEY, next);
    } catch (error) {
      /* 記憶できなくても 切り替えは効く */
    }
  });
}

// --- ふりがな ---------------------------------------------------------------

/** 既定は出す。消すのは CSS だけで（html[data-ruby="off"]）、文は書き直さない */
function applyRuby(on) {
  document.documentElement.dataset.ruby = on ? "on" : "off";
  const button = $("ruby-toggle");
  if (button) button.setAttribute("aria-pressed", on ? "true" : "false");
}

function setupRuby() {
  // 前は ボタンが「⋯」の 中に あり、消した あと もどし方が 分からない 端末が あった。名前を 変えて、一度だけ 出す ほうに そろえる
  applyRuby(readPref("furigana") !== "off");

  // sw.js はファイルを 1 つずつ新しくするので、配備の直後は、ボタンの無い前の index.html と組になることがある。
  // ここで落ちると画面全体が動かなくなる
  const button = $("ruby-toggle");
  if (!button) return;
  button.addEventListener("click", () => {
    const on = document.documentElement.dataset.ruby === "off";
    applyRuby(on);
    savePref("furigana", on ? "on" : "off");
  });
}

// --- 小さな道具 -------------------------------------------------------------

const $ = id => document.getElementById(id);



function formatNumber(value) {
  return Number(value).toLocaleString(currentLang());
}




/** 同じ名前の回答は最新のものを現在の回答として扱う。過去の分は履歴に残る */

// --- 支援ページ -------------------------------------------------------------

/** このページを配信しているキャニスター。ローカルでも本番でも URL から分かる */
function frontendCanisterId() {
  const first = location.hostname.split(".")[0];
  return /-cai$/.test(first) ? first : "iqjbc-7aaaa-aaaaj-qnnsa-cai";
}

async function loadSupport() {
  $("backend-id").value = canisterId;
  $("frontend-id").value = frontendCanisterId();
  $("wallet-cmd").textContent = `dfx wallet --network ic send ${canisterId} 1000000000000`;
  await showFuel();
}

/** 兆（T）でまるめる。桁が大きすぎて そのままでは意味が取れないため */
function trillions(value) {
  return (Number(BigInt(value) / 1_000_000_000n) / 1000).toLocaleString(currentLang(), { maximumFractionDigits: 2 }) + " T";
}

/**
 * あと どれくらい 動かせるか。
 * データの置き場所とページの置き場所の うち、先に尽きるほうで見る。
 */
async function showFuel() {
  const main = $("fuel-main");
  const detail = $("fuel-detail");
  const fill = $("fuel-fill");
  try {
    const fuel = await backend.fuel();
    const pairs = [[fuel.dataCycles, fuel.dataPerDay]];
    if (fuel.pageCycles.length && fuel.pagePerDay.length) pairs.push([fuel.pageCycles[0], fuel.pagePerDay[0]]);

    const days = pairs
      .filter(([, perDay]) => Number(perDay) > 0)
      .map(([cycles, perDay]) => Number(cycles) / Number(perDay));
    if (!days.length) throw new Error("no burn rate");

    const shortest = Math.min(...days);
    const years = shortest / 365;
    setRuby(main, years >= 1 ? tm("fuelYears", years.toFixed(1)) : tm("fuelMonths", Math.round(shortest / 30)));

    const totalCycles = pairs.reduce((sum, [cycles]) => sum + Number(cycles), 0);
    const totalPerDay = pairs.reduce((sum, [, perDay]) => sum + Number(perDay), 0);
    // 1 日ぶんは小さすぎて 0 に丸まるので、1 年ぶんで見せる
    setRuby(detail, tm(
      "fuelDetail",
      trillions(BigInt(Math.round(totalCycles))),
      trillions(BigInt(Math.round(totalPerDay * 365)))
    ));

    // 10 年ぶんを満タンとして、どれくらい入っているかを見せる
    fill.style.width = Math.max(2, Math.min(100, (years / 10) * 100)) + "%";
  } catch (error) {
    console.warn("fuel is unavailable", error);
    setRuby(main, tm("fuelUnknown"));
    detail.textContent = "";
    fill.style.width = "0";
  }
}

// --- 前身のカウンター（フッターの小さいやつ） -------------------------------

async function setupLegacyCounter() {
  const button = $("legacy-counter");
  const output = $("legacy-count");
  try {
    output.textContent = formatNumber(await backend.getCount());
  } catch (error) {
    button.classList.add("is-hidden");
    return;
  }
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.classList.add("is-lit");
    try {
      output.textContent = formatNumber(await backend.increment());
    } catch (error) {
      console.error(error);
    } finally {
      button.disabled = false;
      setTimeout(() => button.classList.remove("is-lit"), 900);
    }
  });
}

// --- 画面切り替え -----------------------------------------------------------

const VIEWS = ["view-pick", "view-drill", "view-quiz", "view-result", "view-kiroku", "view-award",
  "view-shogi", "view-chess", "view-sky", "view-asobi", "view-rittai", "view-program-pick", "view-program", "view-clean", "view-ball", "view-craft", "view-support"];

const KIDS_VIEWS = ["view-pick", "view-drill", "view-quiz", "view-result", "view-kiroku", "view-award",
  "view-shogi", "view-chess", "view-sky", "view-asobi", "view-rittai", "view-program-pick", "view-program", "view-clean", "view-ball", "view-craft"];

// --- 拡大の とめかた ---------------------------------------------------------

/**
 * 画面を 使うのは こどもで、遊んで いる さいちゅうに 指が 2 本 当たると
 * 気づかないまま 拡大され、そこから 元に もどせなく なる（user 指示 2026-09-20）。
 * 目は 良いので 拡大は 要らない。
 *
 * のこすのは 2 つだけ:
 *   そら  = 星が 1 つぶ ずつ 小さいので 近づいて 見たい
 *   ささえる = おとなが 読む ページ（キャニスターの 番号など 細かい 字が ある）
 *
 * 止め方は 3 つ かさねる。1 つでは どの 端末でも 止まらないため:
 *   1. meta viewport の user-scalable=no   … Android の Chrome に 効く
 *   2. touch-action（style.css）            … 指 2 本と 二度たたきの 拡大
 *   3. gesture* の うちけし                 … iOS の Safari は 1 を 見ない
 * ブラウザの メニューや Ctrl+ホイール からの 拡大は そのまま（おとなの 手は のこす）。
 */
const ZOOM_FREE_VIEWS = ["view-sky", "view-support"];
const VIEWPORT_FREE = "width=device-width, initial-scale=1.0";
const VIEWPORT_LOCKED = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";

let zoomLocked = false;

function setZoomLock(on) {
  zoomLocked = on;
  document.documentElement.dataset.zoom = on ? "lock" : "free";
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) meta.setAttribute("content", on ? VIEWPORT_LOCKED : VIEWPORT_FREE);
}

function setupZoomLock() {
  // iOS の Safari は user-scalable=no を 見ないので、つまむ 動きを ここで ことわる
  ["gesturestart", "gesturechange", "gestureend"].forEach(name => {
    document.addEventListener(name, event => {
      if (zoomLocked && event.cancelable) event.preventDefault();
    }, { passive: false });
  });
  // 指が 2 本 乗った ときの 動きも ことわる（touch-action と 二重に かける）。
  // 1 本の ときは 何も しない＝画面は これまで どおり スクロールできる
  document.addEventListener("touchmove", event => {
    if (zoomLocked && event.touches.length > 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
}

function showView(id) {
  setZoomLock(ZOOM_FREE_VIEWS.indexOf(id) < 0);
  // そらは 出て いない あいだ 描き つづけない（電池の ため）
  if (id !== "view-sky") stopSky();
  // あそびも 同じ。もぐらの タイマーや ふうせんの 描画を 置き去りに しない
  if (id !== "view-asobi") stopAsobi();
  if (id !== "view-rittai") stopSolid();
  if (id !== "view-program") LAZY.program.part?.stopProgram();
  if (id !== "view-clean") LAZY.clean.part?.stopClean();
  if (id !== "view-ball") LAZY.ball.part?.stopBall();
  if (id !== "view-craft") LAZY.craft.part?.stopCraft();
  // 舞台と ブロックを 並べる 画面は、横に 広く 使う
  document.body.classList.toggle("on-game", id === "view-clean" || id === "view-ball" || id === "view-craft");
  // 舞う 雪や 花びらは トップだけ、支援・ハートは トップと 支援ページだけ。解いて いる 間や 遊んで いる 間は 出さない
  document.body.classList.toggle("on-pick", id === "view-pick");
  document.body.classList.toggle("on-support", id === "view-support");
  foldTools();
  document.body.classList.toggle("on-program", ["view-program", "view-clean", "view-ball", "view-craft"].includes(id));
  VIEWS.forEach(view => $(view).classList.toggle("is-hidden", view !== id));
  document.body.classList.toggle("on-drill", KIDS_VIEWS.indexOf(id) >= 0);
  window.scrollTo(0, 0);
}

// --- 重い 画面（開いた ときに はじめて 読み込む） -------------------------------------

const LAZY = {
  chess: {
    load: () => import(/* webpackChunkName: "chess" */ "./chess"),
    show: part => part.renderChess(), loading: "ch_loading", part: null,
  },
  program: {
    load: () => import(/* webpackChunkName: "program" */ "./program"),
    show: part => part.renderProgram(), loading: "pg_loading", part: null,
  },
  clean: {
    load: () => import(/* webpackChunkName: "clean" */ "./clean"),
    show: (part, code) => part.renderClean(code), loading: "cl_loading", part: null,
  },
  ball: {
    load: () => import(/* webpackChunkName: "ball" */ "./ball"),
    show: (part, code) => part.renderBall(code), loading: "ba_loading", part: null,
  },
  craft: {
    load: () => import(/* webpackChunkName: "craft" */ "./craft"),
    show: part => part.renderCraft(), loading: "cr_loading", part: null,
  },
};

/** name は 画面の 中の id（#name-wait など）、hash は この 画面の 場所 */
async function openLazy(name, code) {
  const here = location.hash;
  const one = LAZY[name];
  if (!one.part) {
    $(name + "-wait").classList.remove("is-hidden");
    $(name + "-retry").classList.add("is-hidden");
    setRuby($(name + "-wait-text"), tm(one.loading));
    try {
      one.part = await one.load();
    } catch (error) {
      // 電波が 無い ときと、配備の 直後で 前の 版の 部品が もう 無い とき
      console.warn(name + " is unavailable", error);
      setRuby($(name + "-wait-text"), tm("pg_loadFailed"));
      $(name + "-retry").classList.remove("is-hidden");
      return;
    }
    $(name + "-wait").classList.add("is-hidden");
  }
  // 待って いる あいだに ほかの 画面へ 移って いたら、何も しない
  if (location.hash === here) one.show(one.part, code);
}

/** いまの 画面と、その 前の 画面（ことばを 変えて 描き直しただけ では 変わらない） */
let here = "", cameFrom = "";

async function route() {
  let hash = location.hash, code = "";
  // 友だちが 作った 問題の リンク（#/program/robot?q=…）。中身を 取り出したら すぐ 場所から 消す（解析にも、開き直した ときにも のこさない）
  const gift = /^(#\/program\/(?:robot|yakyu))\?q=(.*)$/.exec(hash);
  if (gift) { [, hash, code] = gift; history.replaceState(null, "", hash); }
  if (hash !== here) { cameFrom = here; here = hash; }

  if (hash === "#/kiroku") {
    showView("view-kiroku");
    renderKiroku();
    return;
  }

  if (hash === "#/shoujou") {
    showView("view-award");
    renderAward();
    return;
  }

  if (hash === "#/support") {
    showView("view-support");
    await loadSupport();
    return;
  }

  if (hash === "#/shogi") {
    showView("view-shogi");
    renderShogi();
    return;
  }

  if (hash === "#/chess") {
    showView("view-chess");
    await openLazy("chess");
    return;
  }

  if (hash === "#/sky") {
    showView("view-sky");
    renderSky();
    return;
  }

  if (hash === "#/asobi" || hash.startsWith("#/asobi/")) {
    showView("view-asobi");
    renderAsobi(hash.slice("#/asobi/".length));
    return;
  }

  if (hash === "#/rittai") {
    // 入口は 2 つ（トップと 算数ドリルの 中）。来た 所へ もどす
    $("solid-back").setAttribute("href", cameFrom === "#/drill" ? "#/drill" : "#/");
    showView("view-rittai");
    renderSolid();
    return;
  }

  if (hash === "#/program") {
    showView("view-program-pick");
    return;
  }

  if (hash === "#/program/robot") {
    showView("view-clean");
    await openLazy("clean", code);
    return;
  }

  // 自分で 作品を 作る 所（はじめの ころからの ロボットの プログラミング）
  if (hash === "#/program/free") {
    showView("view-program");
    await openLazy("program");
    return;
  }

  if (hash === "#/program/yakyu") {
    showView("view-ball");
    await openLazy("ball", code);
    return;
  }

  if (hash === "#/program/craft") {
    showView("view-craft");
    await openLazy("craft");
    return;
  }

  if (hash === "#/drill") {
    showView("view-drill");
    renderDrillHome();
    return;
  }

  // それ以外は「なにを する？」の 画面
  showView("view-pick");
}

/**
 * いまと 同じ hash への リンクは、ブラウザが なにも しない（hashchange が 出ない）。
 * 画面の 中で 場面だけ 変えている ところ（問題・けっか）から トップへ もどる リンクが
 * それに あたるので、ここで じぶんから 呼びなおす。
 */
function setupSameHashLinks() {
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#/"]');
    if (!link) return;
    if (link.getAttribute("href") === location.hash) route();
  });
}

async function init() {
  // 色の トークンを 決めるので、明暗を あてる 前に きせつを 決める
  applySeason();
  watchSeason();
  setupZoomLock();
  setupTheme();
  setupTools();
  setupModals();
  setupTextSize();
  setupRuby();
  setupLangSelect();
  applyLang();
  initDrill({ show: showView });
  initShogi({ show: showView });
  initSky();
  initSolid();
  Object.keys(LAZY).forEach(name => $(name + "-retry").addEventListener("click", () => location.reload()));
  setupSameHashLinks();
  // 古い 画面は、つぎの 画面へ 移る ときに 新しく する
  window.addEventListener("hashchange", () => { if (outdated || mixed) location.reload(); else route(); });
  document.addEventListener("visibilitychange", checkBuild);
  // 本番の ホストで、止めて いない ときだけ 読む（CI・ローカルでは 何も しない）
  setupAnalyticsToggle();
  startAnalytics();
  window.addEventListener("hashchange", trackPage);

  // ドリルは通信が要らない。つながらなくても画面は出す
  // （問い合わせが要るのは フッターの小さなカウンターだけ）
  try {
    await ensureAgentReady();
  } catch (error) {
    console.warn("offline: the canister is unreachable", error);
  }

  document.body.dataset.ready = "1";
  await route();
  trackPage();

  try {
    await setupLegacyCounter();
  } catch (error) {
    console.warn("offline: the counter is unavailable", error);
  }

  registerOffline();
}

/**
 * 電波が無くても開けるようにする。
 * ドリルは端末の中だけで動くので、いちど読めば通信は要らない。
 */
function registerOffline() {
  if (!("serviceWorker" in navigator)) return;
  const build = process.env.BUILD_ID || "0";
  // 配備の 途中で 古い ものが 混ざって いた。つぎの 画面へ 移る ときに 読み直す
  navigator.serviceWorker.addEventListener("message", event => { if (event.data === "mixed") mixed = true; });
  navigator.serviceWorker.startMessages();
  navigator.serviceWorker.register("/sw.js?v=" + build + "&css=" + process.env.CSS_HASH).catch(error => {
    // 登録できなくても、通信できる間はふつうに使える
    console.warn("offline support is unavailable", error);
  });
}

let outdated = false, mixed = false;

/** 開いた ままの 画面が 古く なって いないか。こどもが 何か して いる 最中は 読み直さない */
async function checkBuild() {
  if (document.hidden) return;
  try {
    const now = (await (await fetch("/build.txt", { cache: "no-store" })).text()).trim();
    outdated = /^\d+$/.test(now) && now !== process.env.BUILD_ID;
  } catch { return; } // つながらない ときは いまの まま
  // ロボットの 画面は、まだ 何も 並べて いなければ 読み直して よい
  const waiting = [...document.querySelectorAll('.cl[data-mode="edit"]:not([data-make])')].some(b => b.offsetParent && !b.querySelector("[data-block], .cl-sheet"));
  if (outdated && (waiting || ["", "#/", "#/program"].includes(location.hash))) location.reload();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
