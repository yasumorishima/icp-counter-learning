/**
 * しかけ作り（マイクラ Switch版）の 画面。ゲームは 手元の Switch、手順は この 画面で 見る。
 * ① できあがりを 見る（押すと 絵が 動く）→ ② 1 つずつ 置く → ③ ためす。押すまで 何も 動かない。
 * 開いた ときだけ 読み込む（index.js の import()）。記録は この 端末の 中だけ。
 */
import { t, th, tm } from "./i18n";
import { plain, rubyHtml } from "./ruby";
import { FIND, GROUPS, ORDER, SETS, hasDemo, readSave } from "./craft-sets.mjs";
import { note } from "./effects";
import { drawPad, drawScene, itemIcon } from "./craft-view";

const KEY = "craft.v1";
const $ = id => document.getElementById(id);
let save = null, now = {}, timer = 0;

function load() {
  let text = "";
  try { text = localStorage.getItem(KEY) || ""; } catch (error) { /* 使えない 端末も ある */ }
  return readSave(text);
}
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (error) { /* 使えない 端末も ある */ }
}

/** 文の 中の [ZL] を ボタンの 形に する。すぐ 後ろの「で」などと はなれて 折れない ように くっつける */
const keys = html => html.replace(/\[(ZL|ZR|L|R|X|B|→)\]([ぁ-ん]?)/g, '<span class="cr-key"><kbd>$1</kbd>$2</span>');
const text = key => keys(th(key));
/** 打つ 命令。スペースを 見える しるしに する（読み上げと 写しは ふつうの スペース） */
const command = cmd => {
  const words = cmd.startsWith("cr_") ? t(cmd) : cmd;
  return `<code class="cr-cmd">${words.split(" ").map(w => `<span>${w}</span>`).join('<i class="cr-gap"> </i>')}</code>`;
};

const set = () => SETS[save.at];
const step = () => save.steps[save.at];
/** 準備は 1 番目の 手順から。ほかは 0 が「見る」、最後の 1 つ 先が「できた」 */
const first = one => (hasDemo(one) ? 0 : 1);

function rest() {
  clearInterval(timer);
  timer = 0;
  now = {};
}

/** いまの 絵。空は 夜に 花火、昼に ほか */
function look() {
  const one = set(), n = Math.max(step(), first(one)), at = one.steps[n - 1] || {};
  const whole = n === 0 || n > one.steps.length;
  const night = !at.keys && !!(now.night ?? (at.sky ? at.sky === "night" : one.dark || one.act === "burst" || one.act === "rise"));
  // 止まって いる ときの ようす。日照センサーは さわった 手順から 反対に なる
  const rest = whole || n >= (one.restAt ?? 0) ? one.rest : {};
  return { one, n, at, whole, night, still: { ...(one.id === "night" && (whole || n > 2) ? { flipped: true } : {}), ...rest, ...(at.who === undefined ? {} : { who: at.who }), ...at.now } };
}

function paint() {
  const { one, n, at, whole, night, still } = look(), pic = $("cr-pic");
  pic.classList.toggle("is-night", night);
  const sky = one.act === "night" || at.sky || one.sky ? { night } : {};
  pic.innerHTML = at.keys ? drawPad(at.keys) : drawScene(one, whole ? 99 : n, { wide: whole || at.go || !!at.now, ...still, ...(one.id === "train" && (whole || at.go) ? { ride: true } : {}), ...sky, ...now })
    + (at.say ? `<p class="cr-said">${th(at.say)}</p>` : "")
    + (now.say ? `<p class="cr-said is-big">${now.say.startsWith("cr_") ? th(now.say) : now.say}</p>` : "");
}

/** film の いまの 一こま。t は はじめからの 長さ。[0, 1] は 0 から 1 へ なめらかに。終わったら null */
function scene(film, t) {
  let from = 0;
  for (const [i, [long, state]] of film.entries()) {
    if (t < from + long) {
      const part = (t - from) / Math.max(1, long - 1);
      return { i, state: Object.fromEntries(Object.entries(state).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === "number" && k !== "ring" ? v[0] + (v[1] - v[0]) * Math.min(1, part) : v])) };
    }
    from += long;
  }
  return null;
}
function playFilm(one, by) {
  let t = 0, at = -1;
  const next = () => {
    const got = scene(one.film, t);
    if (got && got.i !== at) { at = got.i; if (got.state.ring) note(got.state.ring[0]); }
    now = got ? got.state : {};
    if (!got) { rest(); told(`cr_${one.id}_end`); }
    paint();
    t += by;
  };
  next();
  timer = setInterval(next, by > 1 ? 300 : 60);
}

/** 押した あとの 動き。frame(i) が ようすを 返し、無く なったら 止まった 絵に もどす */
function play() {
  const act = set().act;
  if (act === "lever") {
    now = now.on ? {} : { on: true };
  } else if (act === "night") {
    now = { night: !look().night };
  } else if (act === "flip") {
    now = Object.keys(now).length ? {} : { ...set().flip };
    paint();
    told(`cr_${set().id}_${Object.keys(now).length ? "go" : "end"}`);
    return;
  } else {
    if (timer) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, by = calm ? 5 : 1;
    if (act === "film") { told(`cr_${set().id}_go`); playFilm(set(), by); return; }
    const frame = act === "walk"
      ? i => (i <= 40 ? { who: 4 - i / 10, open: i >= 6 && i <= 35 } : null)
      : i => (i <= 6 ? { push: true } : i <= 26 ? { push: i < 14, up: (i - 6) / 20 } : act === "burst" && i <= 50 ? { up: 1, boom: Math.min(1, (i - 26) / 14) } : null);
    let i = 0;
    now = frame(0);
    timer = setInterval(() => {
      i += by;
      const next = frame(i);
      if (next) now = next;
      else rest();
      paint();
      if (!next) told("cr_" + act + "End");
    }, calm ? 300 : 60);
  }
  paint();
  told("cr_" + act + (act === "lever" && !now.on || act === "night" && !now.night ? "Off" : "Go"));
}
const told = key => { $("cr-told").textContent = t(key); };

function card() {
  const { one, n, at } = look(), id = one.id, last = one.steps.length;
  const itemName = (k) => th("cr_i_" + k).replace(/^(レッドストーン|トラップ)(?=.)/, "$1<wbr>").replace(/^チェーン/, "$&<wbr>").replace("（", "<wbr>（"); // 長い 名前は ことばの 切れ目で 折る
  const items = () => `<ul class="cr-items${one.items.length > 4 ? " is-many" : ""}">${one.items.map(([k, count]) => `<li>${itemIcon(k)}<b>${itemName(k)}</b><span>${th("cr_count", count)}</span></li>`).join("")}</ul>`;
  if (n === 0) {
    return `<h3>${text("cr_" + id + "_what")}</h3>${one.cheat ? `<p class="cr-adult">${th("cr_adult")}</p>` : ""}${one.items ? `<p class="cr-sub">${th("cr_need")}</p>${items()}` : ""}
      <div class="cr-nav"><button type="button" class="cr-btn is-main" data-go="1">${th("cr_begin")}</button></div>`;
  }
  if (n > last) {
    const next = ORDER[ORDER.indexOf(save.at) + 1];
    return `<h3>${th(hasDemo(one) ? "cr_madeIt" : "cr_ready")}</h3>
      ${hasDemo(one) ? `<p class="cr-sub">${th("cr_think")}</p><p class="cr-text is-small">${text("cr_" + id + "_think")}</p><p class="cr-sub">${th("cr_more")}</p><p class="cr-text is-small">${text("cr_" + id + "_more")}</p>${one.more ? command(one.more) : ""}` : ""}
      <div class="cr-nav"><button type="button" class="cr-btn" data-go="${first(one)}">${th("cr_again")}</button>
      ${next !== undefined ? `<button type="button" class="cr-btn is-main" data-set="${next}">${th("cr_next")}</button>` : ""}</div>`;
  }
  const use = at.use ? `<p class="cr-use">${itemIcon(at.use)}<span><b>${th("cr_i_" + at.use)}</b>${FIND.includes(at.use) ? `<small>${th("cr_find", tm("cr_f_" + at.use))}</small>` : at.use === "stone" ? `<small>${th("cr_anyStone")}</small>` : ""}</span></p>` : "";
  const tips = hasDemo(one) ? `<details class="cr-help"><summary>${th("cr_stuck")}</summary><ul>${[1, 2, 3, 4].filter(i => t(`cr_${id}_q${i}`) !== `cr_${id}_q${i}`).map(i => `<li>${text(`cr_${id}_q${i}`)}</li>`).join("")}</ul></details>` : "";
  return `<ol class="cr-dots">${one.steps.map((_, i) => `<li><button type="button" data-go="${i + 1}"${i + 1 === n ? ' aria-current="step"' : i + 1 < n ? ' class="is-past"' : ""} aria-label="${t("cr_stepOf", i + 1, last)}">${i + 1}</button></li>`).join("")}</ol><p class="cr-at">${th("cr_at", n, last)}</p>
    <div class="cr-step${at.cmd ? " has-cmd" : ""}">${use}<p class="cr-text">${text(`cr_${id}_${n}`)}</p>${at.cmd ? command(at.cmd) + `<p class="cr-note">${th("cr_gap")}</p>` : ""}</div>
    <div class="cr-nav">${n > first(one) ? `<button type="button" class="cr-btn" data-go="${n - 1}">${th("cr_back")}</button>` : ""}
    <button type="button" class="cr-btn is-main" data-go="${n + 1}">${th(n < last ? "cr_ok" : hasDemo(one) ? "cr_done" : "cr_madeIt")}</button></div>${tips}`;
}

/**
 * スマホと 縦の タブレットで、読む 文が 下に 止まる「次へ」に かくれない ように する。
 * かくれる ぶんだけ 絵を 低く して、それでも 文が ほとんど 見えない ときは、ボタンを 文の 後ろに もどす
 */
const wide = matchMedia("(min-width: 900px)");
/** 低い 横長（8 インチの タブレットを 横に）。絵は 左に あるので、右の 文が「次へ」に かくれない 大きさを さがす（2027-01-01。標準の 文字でも 手順の 文が かくれて いた） */
const low = matchMedia("(min-width: 760px) and (max-height: 560px) and (orientation: landscape)");
function fitCard(nav) {
  const card = nav.parentElement, last = nav.previousElementSibling;
  // 「できた」は 読む 画面。小さく しすぎず、入らない ぶんは 下へ 動かして 読む
  const size = document.documentElement.dataset.size, least = (card.querySelector(".is-small") ? 75 : 65) - (size === "xl" ? 15 : size === "l" ? 10 : 0);
  for (let z = 100; z >= least; z -= 5) {
    card.style.setProperty("--cr-z", z / 100);
    if (last.getBoundingClientRect().bottom + card.scrollTop <= card.getBoundingClientRect().bottom - nav.offsetHeight + 1) return;
  }
}
function fit() {
  const pic = $("cr-pic"), nav = document.querySelector("#craft-body .cr-nav"), svg = pic?.querySelector("svg");
  if (!svg || !nav.getClientRects().length) return;
  pic.removeAttribute("style");
  nav.classList.remove("is-loose");
  nav.parentElement.removeAttribute("style");
  if (low.matches) { fitCard(nav); return; }
  if (wide.matches || !nav.querySelector(".is-main")) return;
  const top = window.innerHeight - nav.offsetHeight, y = el => el.getBoundingClientRect().top + window.scrollY;
  const rest = nav.previousElementSibling, end = y(rest) + rest.offsetHeight, tall = svg.getBoundingClientRect().height;
  if (end <= top) return;
  const least = Math.max(window.innerHeight < 620 ? 84 : 118, tall - (end - top));
  pic.style.setProperty("--cr-h", `${Math.floor(least)}px`);
  if (end - (tall - least) <= top + 1) return;
  // 「できた」は 読む 画面なので、ボタンは いつも 文の 後ろ
  const words = document.querySelector("#craft-body .cr-card :is(.cr-text, h3)"), made = nav.querySelector(".is-main[data-set]");
  if (made) pic.removeAttribute("style");
  if (made || top - y(words) < 60) nav.classList.add("is-loose");
}
// 画面の 向き・文字の 大きさ・ふりがなが 変わった ときも
const watch = new ResizeObserver(fit);

function draw(focus) {
  const { one, n, at, whole } = look(), body = $("craft-body");
  const canPlay = hasDemo(one) && (whole || at.go);
  const group = GROUPS.find(g => g.sets.includes(save.at));
  const tab = i => { const s = SETS[i]; return `<button type="button" data-set="${i}"${i === save.at ? ' aria-current="true"' : ""}>${save.done[i] ? `<svg viewBox="0 0 24 24" class="cr-tick" role="img" aria-label="${t("cr_finished")}"><circle cx="12" cy="12" r="11"/><path d="M6.500 12.500l4 4 7-8.500"/></svg>` : ""}<span>${th("cr_" + s.id)}</span></button>`; };
  body.innerHTML = `<nav class="cr-choose" aria-label="${t("cr_tabs")}"><div class="cr-groups">${GROUPS.map((g, i) => `<button type="button" data-group="${i}"${g === group ? ' aria-current="true"' : ""}><span>${th("cr_g_" + g.id)}</span><small>${t("cr_of", g.sets.filter(k => save.done[k]).length, g.sets.length)}</small></button>`).join("")}</div>
    <div class="cr-tabs">${group.sets.map(tab).join("")}</div></nav>
    <div class="cr-left">
      ${hasDemo(one) ? `<p class="cr-rule"><span class="is-if">${th(`cr_${one.id}_if`)}</span><i aria-hidden="true"></i><span class="is-then">${th(`cr_${one.id}_then`)}</span></p>` : ""}
      <div class="cr-pic" id="cr-pic" role="img" aria-label="${plain(tm(n === 0 ? `cr_${one.id}_what` : whole ? "cr_madeIt" : `cr_${one.id}_${n}`))}"></div>
      ${canPlay ? `<button type="button" class="cr-btn cr-play" data-play>${th(["film", "flip"].includes(one.act) ? `cr_${one.id}_play` : "cr_" + one.act)}</button>` : ""}
    </div>
    <section class="cr-card" tabindex="-1" aria-label="${t("cr_" + one.id)}">${card()}</section>
    <p class="sr-only" id="cr-told" role="status"></p>
    <p class="cr-legal">${rubyHtml(tm("cr_legal"))}</p>`;
  paint();
  for (const on of body.querySelectorAll('.cr-choose [aria-current="true"]')) on.scrollIntoView({ block: "nearest", inline: "center" });
  fit();
  watch.disconnect();
  watch.observe(body.querySelector(".cr-card"));
  if (focus) body.querySelector(".cr-card").focus({ preventScroll: true });
}

function press(event) {
  const button = event.target.closest("button");
  if (!button) return;
  const { play: go, go: to, group } = button.dataset;
  // まとまりを 選んだら、その 中の まだ 作って いない ものから
  const pick = group !== undefined ? GROUPS[group].sets.find(i => !save.done[i]) ?? GROUPS[group].sets[0] : button.dataset.set;
  if (group !== undefined && GROUPS[group].sets.includes(save.at)) return;
  if (go !== undefined) { play(); return; }
  if (pick !== undefined) {
    save.at = Number(pick);
    // 終えた しかけを 開き直したら、はじめの 絵から
    if (step() > set().steps.length) save.steps[save.at] = 0;
  } else if (to !== undefined) {
    save.steps[save.at] = Number(to);
    if (Number(to) > set().steps.length) save.done[save.at] = true;
  } else return;
  rest();
  store();
  draw(true);
  // スマホで 下の ボタンを 押した あとも、絵と 手順が 見える 所から
  window.scrollTo(0, 0);
}

export function renderCraft() {
  if (!save) {
    save = load();
    $("craft-body").addEventListener("click", press);
  }
  rest();
  draw(false);
}

export function stopCraft() {
  if (timer) rest();
}
