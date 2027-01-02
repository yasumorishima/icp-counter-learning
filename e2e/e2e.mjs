/**
 * ローカル replica に載せた本物のサイトを、本物のブラウザで通しで動かす。
 * さんすう（採点・きろく・きょうの1まい・タイムアタック・チャレンジ・ぶんしょうだい・拡大の とめかた）→ しょうぎ（つみ・千日手・入玉）
 * → そら（見まわし・星の名前・出すものの切り替え・時間送り）→ 支援ページ → カウンター。
 *
 *   node e2e.mjs <frontend-url>
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const BASE = process.argv[2];
if (!BASE) {
  console.error("usage: node e2e.mjs <frontend-url>");
  process.exit(2);
}

// 画面の保存先。実行した場所からの相対で作る（環境に依存させない）
const shots = resolve(process.env.E2E_SHOTS || "e2e-shots");
mkdirSync(shots, { recursive: true });

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

const browser = await chromium.launch();

/**
 * ドリルの トップを 読み込み直して 開く。
 * hash だけ ちがう（または 同じ）URL への goto は 同じ画面のままで、
 * 読み込み直しには ならない。記録が のこるかを 見る 検査は 本当の 読み込み直しが 要る。
 */
/** 右上の ボタン。スマホの 幅では「⋯」の 中に ある ので、開けて 押して 閉じる */
async function tool(page, selector, value) {
  // 画面の 幅を 変えた すぐ あとは、たたむ 前の ことが ある
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const folded = await page.locator("#tools-toggle").isVisible();
  if (folded) await page.click("#tools-toggle");
  if (value) await page.selectOption(selector, value);
  else await page.click(selector);
  if (folded) await page.keyboard.press("Escape");
}

/**
 * 絵の 動き（transition）が 終わってから、いまの 位置を 読む。
 * 「0.6 秒 待って 測る」では、混んだ 機械で 動き出しが 遅れると「動いて いない」に なった（2026-12-29 に CI が 落ちた）
 */
const settled = locator => locator.evaluate(async e => {
  getComputedStyle(e).transform;
  await Promise.all(e.getAnimations().map(a => a.finished.catch(() => {})));
  const m = new DOMMatrix(getComputedStyle(e).transform);
  return [m.e, m.f];
});

async function openDrill(page) {
  await page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
}

async function newPage(width = 1280, height = 900, extra = {}) {
  // ことばは 端末の 設定に まかせない。検査の たびに はっきり きめる
  //（既定は 日本語。英語の 検査は { lang: "en" } を わたす）
  const { lang = "ja", ...rest } = extra;
  const context = await browser.newContext({ viewport: { width, height }, locale: "en-US", ...rest });
  await context.addInitScript(code => {
    // 種を まくのは まだ 何も 入って いない ときだけ。
    // 毎回 書くと、画面で えらんだ ことばが 読み込み直しで 消える
    try {
      if (!localStorage.getItem("site.lang")) localStorage.setItem("site.lang", code);
    } catch (error) { /* 使えない 端末も ある */ }
  }, lang);
  const page = await context.newPage();
  page.on("pageerror", error => check("no page error", false, String(error)));
  return { context, page };
}

// ---- 1. トップ（ドリル） ---------------------------------------------------

const { context, page } = await newPage();
// 手元の 版でも 本番の 裏側に つながる ビルド（DFX_NETWORK=ic）なら、押すと 本番の 数が ふえる。押す 前に ことわる
const real = [];
page.on("request", r => { if (/^https:\/\/([\w-]+\.)?(ic0\.app|icp0\.io|icp-api\.io)\//.test(r.url())) real.push(r.url()); });
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
check("home loads", true);
check("the top page asks which one to play", await page.locator("#view-pick").isVisible());
check("the drill, the 3D shapes, programming, the shogi, the sky and the play are each one tap away",
  (await page.locator("#view-pick .pick-card").evaluateAll(l => l.map(e => e.getAttribute("href")).join())) === "#/drill,#/rittai,#/program,#/shogi,#/sky,#/asobi");
check("every link on the top page leads to a page that is still here",
  (await page.locator('a[href^="#/"]').evaluateAll(els => els.map(a => a.getAttribute("href"))))
    .every(h => ["#/", "#/drill", "#/shogi", "#/chess", "#/sky", "#/asobi", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/support", "#/kiroku", "#/shoujou"].includes(h)));
check("no developer wording in the footer", !(await page.locator(".site-footer").textContent()).includes("Internet Computer"));
await page.screenshot({ path: `${shots}/01-home.png`, fullPage: true });

// サイトの 名前が 変わる 前の キーで 保存した 設定も、消えずに 引きつぐ
{
  const old = await browser.newContext({ viewport: { width: 420, height: 800 }, locale: "en-US" });
  const p = await old.newPage();
  await p.goto(`${BASE}manifest.json`);
  await p.evaluate(() => {
    localStorage.setItem("oldname.lang", "ja");
    localStorage.setItem("oldname.theme", "dark");
    localStorage.setItem("oldname.ruby", "off");
  });
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const kept = await p.evaluate(() => {
    const d = document.documentElement;
    return [d.lang, d.dataset.theme, ...["lang", "theme"].map(k => localStorage.getItem("site." + k))].join(" ");
  });
  check("settings saved under the old site name are carried over", kept === "ja dark ja dark", kept);
  // ふりがなは わざと 引きつがない。ボタンが「⋯」の 中に かくれて いた ころに 消して、もどせなく なった 端末が あった（2027-01-01）
  check("readings that were switched off behind the hidden button come back once", (await p.getAttribute("html", "data-ruby")) === "on" && (await p.locator("#ruby-toggle").isVisible()));
  await old.close();
}

// ---- 2. あかるさ -----------------------------------------------------------

const darkPreferring = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" });
const darkPage = await darkPreferring.newPage();
await darkPage.goto(BASE, { waitUntil: "domcontentloaded" });
await darkPage.waitForSelector("body[data-ready='1']", { timeout: 30000 });
check("light mode is the default even when the device prefers dark",
  (await darkPage.evaluate(() => document.documentElement.dataset.theme)) === "light");
// 🔴 ここに 色を 1 つ 書き写すと、きせつで --bg が 変わった 日に 意味なく 落ちる
//   （2026-09-20 に 実際 落ちた）。見たいのは「明るい ほうで 塗られて いる」ことなので、
//   **body の 塗りが --bg そのもので、明るい 側に あり、暗い ほうは 暗い 側に ある**
//   の 3 つで 見る（[[feedback_derive-invariants-not-memorized-counts]]）。
const paintedBg = await darkPage.evaluate(() => {
  const lum = text => {
    const [r, g, b] = (text.match(/[0-9.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    return [r, g, b]
      .map(v => v / 255)
      .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  };
  const root = document.documentElement;
  const read = () => getComputedStyle(document.body).backgroundColor;
  const token = getComputedStyle(root).getPropertyValue("--bg").trim();
  const light = read();
  root.dataset.theme = "dark";
  const dark = read();
  root.dataset.theme = "light";
  return { light, dark, token, lightLum: lum(light), darkLum: lum(dark), season: root.dataset.season };
});
check("the body is painted with the --bg token, not a colour of its own",
  paintedBg.light.replace(/\s/g, "") ===
    (paintedBg.token.length === 7
      ? "rgb(" + [1, 3, 5].map(i => parseInt(paintedBg.token.slice(i, i + 2), 16)).join(",") + ")"
      : paintedBg.token.replace(/\s/g, "")),
  `${paintedBg.light} vs ${paintedBg.token}`);
check("the default page really is painted light",
  paintedBg.lightLum > 0.5 && paintedBg.darkLum < 0.5,
  `${paintedBg.season}: light ${paintedBg.light} lum=${paintedBg.lightLum.toFixed(3)} / dark ${paintedBg.dark} lum=${paintedBg.darkLum.toFixed(3)}`);
await darkPreferring.close();

await tool(page, "#theme-toggle");
check("theme toggle switches the mode", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
await page.reload();
await page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
check("the theme choice survives a reload", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
await tool(page, "#theme-toggle");
check("switching back returns to light", (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");

// 暗い画面で 文字が読めるか（黒文字のまま残っていないか）を 数字で見る
await tool(page, "#theme-toggle");
const contrast = await page.evaluate(() => {
  const toRgb = text => text.match(/[0-9.]+/g).slice(0, 3).map(Number);
  const lum = ([r, g, b]) =>
    [r, g, b]
      .map(v => v / 255)
      .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const results = {};
  const pairs = [
    ["name", "#who-name", ".drill-top"],
    ["streak", "#who-streak", ".drill-top"],
    ["gradeTab", ".grade-tab", ".drill-top"],
  ];
  for (const [label, fg, bg] of pairs) {
    const el = document.querySelector(fg);
    const box = document.querySelector(bg);
    if (!el || !box) continue;
    results[label] = Math.round(ratio(toRgb(getComputedStyle(el).color), toRgb(getComputedStyle(box).backgroundColor)) * 10) / 10;
  }
  return results;
});
check(
  "text stays readable in dark mode",
  Object.values(contrast).every(v => v >= 4.5),
  Object.entries(contrast).map(([k, v]) => `${k}=${v}`).join(" ")
);

const faceCentered = await page.evaluate(() => {
  const face = document.getElementById("who-face");
  const style = getComputedStyle(face);
  return style.display.includes("flex") && style.alignItems === "center" && style.justifyContent === "center";
});
check("the face sits in the middle of its box", faceCentered);
await tool(page, "#theme-toggle");

// ---- 3. 支援ページ と カウンター --------------------------------------------

const footerSupport = page.locator(".site-footer a[href='#/support']");
check("support is reachable from the footer", (await footerSupport.count()) === 1);
await footerSupport.click();
await page.waitForSelector("#view-support:not(.is-hidden)", { timeout: 30000 });
check("support page shows no fuel figures", (await page.locator("#m-cycles, #m-polls, #m-entries").count()) === 0);
check("the technical part is folded away", (await page.locator(".support-more").count()) === 1);

// あと どれくらい 動かせるか が 出るか（ローカルでも 実際の数字が返る）
await page.waitForFunction(() => document.getElementById("fuel-main").textContent !== "—", null, { timeout: 30000 });
const fuelMain = (await page.locator("#fuel-main").textContent()).trim();
const fuelDetail = (await page.locator("#fuel-detail").textContent()).trim();
check("the support page shows how long it can run", /年分|か月分|years|months/.test(fuelMain), fuelMain);
check("the amount left is shown too", /T/.test(fuelDetail), fuelDetail);
check("the yearly use is not rounded away", !/(0 T|0,0 T) a year/.test(fuelDetail) && !/1年に 0 T/.test(fuelDetail), fuelDetail);
const fillWidth = await page.evaluate(() => document.getElementById("fuel-fill").style.width);
check("the gauge is filled", fillWidth !== "" && fillWidth !== "0", fillWidth);
check("the folded part is closed by default", !(await page.locator(".support-more").evaluate(el => el.open)));

const before = await page.locator("#legacy-count").textContent();
if (real.length) throw new Error("本番の 裏側に つながって いる。replica の ビルドで 回す: " + real[0]);
await page.click("#legacy-counter");
await page.waitForFunction(
  previous => document.getElementById("legacy-count").textContent !== previous,
  before,
  { timeout: 30000 }
);
const after = await page.locator("#legacy-count").textContent();
check("the old counter still counts", Number(after.replace(/[^0-9]/g, "")) === Number(before.replace(/[^0-9]/g, "")) + 1, `${before} -> ${after}`);

// ---- 4. ホーム画面に追加 ----------------------------------------------------

const manifestResponse = await page.request.get(`${BASE}manifest.json`);
check("the manifest is served", manifestResponse.status() === 200, String(manifestResponse.status()));
const manifest = await manifestResponse.json();
check("the manifest is standalone with a start url", manifest.display === "standalone" && manifest.start_url === "/");
for (const icon of manifest.icons) {
  const iconResponse = await page.request.get(`${BASE.replace(/\/$/, "")}${icon.src}`);
  if (iconResponse.status() !== 200) check(`icon ${icon.src} exists`, false, String(iconResponse.status()));
}
check("every icon in the manifest exists", true);

// ---- リンクを 貼った ときの 画像（OGP）------------------------------------
// 貼り先（LINE / X など）は 一度 取り込むと しばらく やり直せないので、
// タグの 中身も 画像の 実物も ここで 守る。
const og = await page.evaluate(() => {
  const get = (sel) => { const el = document.querySelector(sel); return el ? el.content : ""; };
  return {
    image: get('meta[property="og:image"]'),
    width: get('meta[property="og:image:width"]'),
    height: get('meta[property="og:image:height"]'),
    url: get('meta[property="og:url"]'),
    card: get('meta[name="twitter:card"]'),
    twImage: get('meta[name="twitter:image"]'),
  };
});
check("og:image は 絶対 URL で 指して いる（相対だと 取りに 来られない）",
  /^https:\/\/[^ ]+\/og\.png$/.test(og.image), og.image);
check("og:url が 絶対 URL で 入って いる", /^https:\/\//.test(og.url), og.url);
check("1200x630 と 書いて ある", og.width === "1200" && og.height === "630", `${og.width}x${og.height}`);
check("X でも 大きい 画像で 同じ ものを 指す",
  og.card === "summary_large_image" && og.twImage === og.image, `${og.card} / ${og.twImage}`);

const ogFile = await page.request.get(`${BASE}og.png`);
const ogType = ogFile.headers()["content-type"] || "";
check("og.png が 配られて いる", ogFile.status() === 200 && ogType.includes("image/png"),
  `${ogFile.status()} ${ogType}`);
const ogBytes = (await ogFile.body()).length;
check("og.png が 空でない", ogBytes > 20000, `${ogBytes} bytes`);

const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("no horizontal overflow on a phone-sized screen", overflow <= 0, `overflowX=${overflow}px`);

// ---- 5. 見やすさ -----------------------------------------------------------

await page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("body[data-ready='1']", { timeout: 30000 });

const sizeBefore = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
await tool(page, "#size-toggle");
const sizeAfter = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
check("the text can be made bigger", sizeAfter > sizeBefore, `${sizeBefore}px -> ${sizeAfter}px`);
await page.reload();
await page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
check("the chosen text size survives a reload",
  (await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))) === sizeAfter);
await tool(page, "#size-toggle");
await tool(page, "#size-toggle");

// 押せるところが 小さすぎないか（実際の大きさを全部測る）
const tooSmall = await page.evaluate(() => {
  const bad = [];
  document.querySelectorAll("button, a, input, select, summary").forEach(el => {
    const box = el.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return;
    if (box.height < 44) bad.push((el.id || el.className || el.tagName) + "=" + Math.round(box.height));
  });
  return bad;
});
check("everything you tap is big enough", tooSmall.length === 0, tooSmall.slice(0, 5).join(" "));

// 文字と背景の コントラストを 明るい画面と暗い画面の両方で 全部測る
const contrastSweep = async (target = page) =>
  target.evaluate(() => {
    const toRgb = text => (text.match(/[0-9.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    const lum = ([r, g, b]) =>
      [r, g, b]
        .map(v => v / 255)
        .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    // グラデーションは 1 色に決まらないので、その上の文字は検査から外す
    const onGradient = el => {
      let node = el;
      while (node && node !== document.documentElement) {
        const style = getComputedStyle(node);
        if (style.backgroundImage && style.backgroundImage.includes("gradient")) return true;
        const bg = style.backgroundColor;
        if (bg && !bg.includes("rgba(0, 0, 0, 0)")) return false;
        node = node.parentElement;
      }
      return false;
    };
    const behind = el => {
      let node = el;
      while (node && node !== document.documentElement) {
        const bg = getComputedStyle(node).backgroundColor;
        if (bg && !bg.includes("rgba(0, 0, 0, 0)")) return toRgb(bg);
        node = node.parentElement;
      }
      return toRgb(getComputedStyle(document.body).backgroundColor);
    };
    const bad = [];
    document.querySelectorAll("body *").forEach(el => {
      // ふりがな（rt）は 字を 持たず CSS で 描くので、字の ある ものとして 測る
      const text = el.tagName === "RT"
        || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (!text) return;
      // .sr-only の 中の <ruby> は 自分の 箱が 1 ピクセルに ならないので、外の 箱で 見わける
      if (el.closest(".sr-only")) return;
      const box = el.getBoundingClientRect();
      // 1 ピクセルの ものは 目には 見えない（読み上げ だけに 渡す .sr-only）。
      // 色の 読みやすさは 目で 見る 文字の 話なので、ここでは 見ない。
      if (box.width <= 1 || box.height <= 1) return;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.opacity === "0") return;
      if (style.webkitTextFillColor === "rgba(0, 0, 0, 0)") return; // 文字自体がグラデーション
      if (onGradient(el)) return;
      const fg = toRgb(style.color);
      const bg = behind(el);
      const la = lum(fg);
      const lb = lum(bg);
      const ratio = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
      const size = parseFloat(style.fontSize);
      const bold = Number(style.fontWeight) >= 700;
      const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
      if (ratio < need) {
        bad.push(
          (el.id || el.className || el.tagName) +
            "=" + ratio.toFixed(1) +
            "(fg:" + fg.join(",") + " bg:" + bg.join(",") + " size:" + Math.round(size) + ")"
        );
      }
    });
    return bad;
  });

/**
 * 英語の 画面に 日本語が のこって いないかを 総なめする。
 *
 * しょうぎの 盤・持ち駒・すじだん・棋譜は どの ことばでも 漢字の ままに する 決まりなので
 * その 中は 見ない（i18n-shogi.js の 先頭に 同じ ことを 書いて ある）。
 * 文章の 中に 出てくる 棋譜（▲７六歩 など）だけは 見のがす ため、
 * 記譜に つかう 漢字は ゆるす。ひらがな・カタカナは 1 文字でも あれば 出しわすれ。
 */
const japaneseLeftovers = async (target = page) =>
  target.evaluate(() => {
    const SKIP = "#shogi-board, .hand-row, #shogi-kifu-list, .board-files, .board-ranks";
    // 「と金」だけは ひらがなで 書く 駒なので ゆるす（それ以外の かなは 出しわすれ）
    const KEEP = "一二三四五六七八九同打成不歩香桂銀金角飛玉王馬龍杏圭全と";
    const kana = /[\u3040-\u309F\u30A0-\u30FF]/;
    const kanji = /[\u3400-\u9FFF]/;
    const bad = [];
    document.querySelectorAll("body *").forEach(el => {
      if (el.closest(SKIP)) return;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") return;
      for (const node of el.childNodes) {
        if (node.nodeType !== 3) continue;
        const text = node.textContent.trim();
        if (!text) continue;
        const hit = [...text].filter(ch =>
          !KEEP.includes(ch) && (kana.test(ch) || kanji.test(ch)));
        if (hit.length) {
          bad.push((el.id || el.className || el.tagName) + ":" + text.slice(0, 24));
        }
      }
    });
    return [...new Set(bad)];
  });

const lightBad = await contrastSweep();
check("every text is readable in the light theme", lightBad.length === 0, lightBad.slice(0, 6).join(" "));
await tool(page, "#theme-toggle");
const darkBad = await contrastSweep();
check("every text is readable in the dark theme", darkBad.length === 0, darkBad.slice(0, 6).join(" "));
await tool(page, "#theme-toggle");

// ---- 10. ドリル -------------------------------------------------------------

const drill = await newPage(420, 900);
await openDrill(drill.page);

check("a new device is asked for a name first", await drill.page.locator("#who-empty").isVisible());
await drill.page.fill("#who-input", "ゆうた");
await drill.page.click("#who-add");
await drill.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
check("the name is kept on the device", (await drill.page.locator("#who-name").textContent()) === "ゆうた");
check("six grades are offered", (await drill.page.locator(".grade-tab").count()) === 6);

const unitCount = await drill.page.locator(".unit-card").count();
check("grade 1 has units", unitCount >= 5, `units=${unitCount}`);

// 6 学年ぶんの単元がすべて開けるか（空の学年が無いこと）
const perGrade = [];
for (let g = 1; g <= 6; g += 1) {
  await drill.page.locator(`.grade-tab[data-grade="${g}"]`).click();
  perGrade.push(await drill.page.locator(".unit-card").count());
}
check("every grade has units", perGrade.every(n => n >= 5), perGrade.join("/"));

await drill.page.locator('.grade-tab[data-grade="1"]').click();
await drill.page.locator(".unit-card").first().click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
check("the drill starts", await drill.page.locator("#quiz-text").isVisible());

// 10 問を計算して答える（式を読んで自分で解く）
for (let i = 0; i < 10; i += 1) {
  const text = (await drill.page.locator("#quiz-text").textContent()).trim();
  const parts = text.split(" ");
  const a = Number(parts[0]);
  const b = Number(parts[2]);
  const value = String(parts[1] === "+" ? a + b : a - b);
  for (const digit of value.split("")) {
    await drill.page.locator(`.pad[data-pad="${digit}"]`).click();
  }
  await drill.page.locator('.pad[data-pad="ok"]').click();
  if (i < 9) await drill.page.waitForFunction(n => document.getElementById("quiz-count").textContent.startsWith(String(n)), i + 2, { timeout: 30000 });
}

await drill.page.waitForSelector("#view-result:not(.is-hidden)", { timeout: 30000 });
check("answering every question correctly scores 10", (await drill.page.locator("#result-score").textContent()).includes("10問正解"));
await drill.page.screenshot({ path: `${shots}/06-drill.png`, fullPage: true });

// 記録は端末に残り、リロードしても消えない
await openDrill(drill.page);
check("stars are kept after a reload", (await drill.page.locator("#who-stars").textContent()) === "10");
check("the unit shows the last score", (await drill.page.locator(".unit-card").first().textContent()).includes("100点"));

// 記録はサーバーではなく端末の中にある
const stored = await drill.page.evaluate(() => localStorage.getItem("drill.records.v1"));
check("the record lives in this device only", Boolean(stored) && stored.includes("ゆうた"));

await drill.page.goto(`${BASE}#/kiroku`, { waitUntil: "domcontentloaded" });
await drill.page.waitForSelector("#view-kiroku:not(.is-hidden)", { timeout: 30000 });
check("the record page lists the person", (await drill.page.locator("#kiroku-people").textContent()).includes("ゆうた"));
check("the record page lists the unit", (await drill.page.locator(".kiroku-table").count()) === 1);

// きょうの 1まい は 毎日 かわり、その日のうちは 同じ
await openDrill(drill.page);
check("today's sheet is offered", await drill.page.locator("#daily-card").isVisible());
const levelBefore = await drill.page.locator("#level-rank").textContent();
check("a level is shown", /レベル \d+/.test(levelBefore), levelBefore);

const firstDaily = await drill.page.evaluate(() => {
  const key = new Date();
  return key.toISOString();
});
await drill.page.click("#daily-card");
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
const dailyFirstText = (await drill.page.locator("#quiz-text").textContent()).trim();
const dailyUnitLabel = (await drill.page.locator("#quiz-unit").textContent()).trim();
check("today's sheet mixes real units", dailyUnitLabel.length > 0, dailyUnitLabel);

// 10 問 とにかく答える（正解でも まちがいでも 記録は残る）
for (let i = 0; i < 10; i += 1) {
  const choices = await drill.page.locator(".quiz-choices:not(.is-hidden) .choice").count();
  if (choices > 0) {
    await drill.page.locator(".quiz-choices .choice").first().click();
  } else {
    await drill.page.locator('.pad[data-pad="1"]').click();
    await drill.page.locator('.pad[data-pad="ok"]').click();
  }
  if (i < 9) await drill.page.waitForFunction(n => document.getElementById("quiz-count").textContent.startsWith(String(n)), i + 2, { timeout: 30000 });
}
await drill.page.waitForSelector("#view-result:not(.is-hidden)", { timeout: 30000 });
await openDrill(drill.page);
check("today's sheet is marked as done", await drill.page.locator("#daily-card.is-done").isVisible());

// もう一度ひらいても 同じ問題（その日のうちは 変わらない）
await drill.page.click("#daily-card");
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
check("today's sheet stays the same all day",
  (await drill.page.locator("#quiz-text").textContent()).trim() === dailyFirstText, dailyFirstText);
await drill.page.click("#quiz-quit");
await drill.page.waitForSelector("#view-drill:not(.is-hidden)", { timeout: 20000 });
check("leaving a sheet returns to the drill top", await drill.page.locator("#drill-main").isVisible());

// カレンダーに きょうの印が つく
await drill.page.goto(`${BASE}#/kiroku`, { waitUntil: "domcontentloaded" });
await drill.page.waitForSelector("#view-kiroku:not(.is-hidden)", { timeout: 30000 });
check("the calendar marks the days done", (await drill.page.locator(".calendar-cell.is-done").count()) >= 1);

// タイムアタック（60 びょう）と コンボ
await openDrill(drill.page);
check("a time attack is offered", await drill.page.locator("#time-card").isVisible());
await drill.page.click("#time-card");
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
check("the timer is counting", /残り\d+秒/.test((await drill.page.locator("#quiz-timer").textContent()).trim()));

// 3 問 つづけて 答える。コンボは 3 問 続けて 正解したときだけ 出るので、
// 出たかどうかは こちらが 何問 正解したかと 突き合わせる。
const answered = [];
for (let i = 0; i < 3; i += 1) {
  const isChoice = (await drill.page.locator(".quiz-choices:not(.is-hidden) .choice").count()) > 0;
  if (isChoice) {
    await drill.page.locator(".quiz-choices .choice").first().click();
  } else {
    const parts = (await drill.page.locator("#quiz-text").textContent()).trim().split(" ");
    let value = "";
    if (parts[1] === "+") value = String(Number(parts[0]) + Number(parts[2]));
    else if (parts[1] === "−") value = String(Number(parts[0]) - Number(parts[2]));
    else if (parts[1] === "×") value = String(Number(parts[0]) * Number(parts[2]));
    else if (parts[1] === "÷") value = String(Number(parts[0]) / Number(parts[2]));
    if (!value || !/^\d+$/.test(value)) { await drill.page.locator('.pad[data-pad="1"]').click(); }
    else for (const digit of value.split("")) await drill.page.locator(`.pad[data-pad="${digit}"]`).click();
    await drill.page.locator('.pad[data-pad="ok"]').click();
  }
  // 採点の 印が 出るまで 待って、正解だったかを 画面から 読む
  await drill.page.waitForSelector("#quiz-feedback.is-ok, #quiz-feedback.is-ng", { timeout: 10000 });
  answered.push(await drill.page.locator("#quiz-feedback").evaluate(el => el.classList.contains("is-ok")));
  // 🔴 次の問題が 出るまで 待つ。アプリの 待ち時間は 正解 260ms・不正解 700ms で、
  // 固定の 400ms で 進むと 前の問題の 画面のまま 分岐してしまい、次が 選択問題だと
  // 消えている 数字パッドの「こたえる」を 押しに行って 30 秒 待たされる（2026-09-08 実測）。
  await drill.page.waitForFunction(
    () => document.getElementById("quiz-feedback").textContent === "",
    null,
    { timeout: 10000 },
  );
}
const comboSeen = await drill.page.evaluate(() => !document.getElementById("quiz-combo").classList.contains("is-hidden"));
check("a combo shows exactly when three in a row are right", comboSeen === answered.every(Boolean),
  "answered=" + answered.join(",") + " combo=" + comboSeen);

await drill.page.click("#quiz-quit");
await drill.page.waitForSelector("#view-drill:not(.is-hidden)", { timeout: 20000 });
check("leaving the time attack stops the clock", await drill.page.locator("#quiz-timer").isHidden());
check("leaving the time attack returns to the drill top", await drill.page.locator("#drill-main").isVisible());

// 時間で 自動的に おわる。60 秒 待たずに 締め切りだけ 短くして、誰も 操作しなくても
// 結果の 画面へ 移ることを 見る（それまで ここは window.__endEarly を 立てるだけで、
// 読む側が どこにも 無く 空回りしていた）。
await drill.page.evaluate(() => { window.__timeAttackMs = 1200; });
await drill.page.click("#time-card");
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
await drill.page.waitForSelector("#view-result:not(.is-hidden)", { timeout: 15000 });
check("the time attack ends by itself when the clock runs out",
  await drill.page.locator("#view-result").isVisible());
await drill.page.evaluate(() => { delete window.__timeAttackMs; });

// おとは 切れる
await openDrill(drill.page);
const soundBefore = (await drill.page.locator("#sound-mark").textContent()).trim();
await tool(drill.page, "#sound-toggle");
const soundAfter = (await drill.page.locator("#sound-mark").textContent()).trim();
check("the sound can be turned off", soundBefore !== soundAfter, soundBefore + " -> " + soundAfter);
await drill.page.reload();
await drill.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
check("the sound setting survives a reload",
  (await drill.page.locator("#sound-mark").textContent()).trim() === soundAfter);
await tool(drill.page, "#sound-toggle");

// チャレンジ（期間を決めて 毎日 1まい）
await openDrill(drill.page);
check("a challenge is offered", (await drill.page.locator('[data-challenge="month"]').count()) === 1);
await drill.page.locator('[data-challenge="month"]').click();
await drill.page.waitForSelector(".challenge-fill", { timeout: 30000 });
const challengeLine = (await drill.page.locator(".challenge-line").textContent()).trim();
check("the challenge counts the days", /\d+ \/ 30日/.test(challengeLine), challengeLine);
const filled = await drill.page.evaluate(() => document.querySelector(".challenge-fill").style.width);
check("today already counts toward the challenge", filled !== "0%", filled);

// しょうじょうは 期間の途中でも 記録から作れる（画面としての検査）
await drill.page.goto(`${BASE}#/shoujou`, { waitUntil: "domcontentloaded" });
await drill.page.waitForSelector("#view-award:not(.is-hidden)", { timeout: 30000 });
const awardText = (await drill.page.locator("#award-body").textContent()).replace(/\s+/g, " ").trim();
check("the certificate names the person and the days", /ゆうた どの/.test(awardText) && /30日のうち/.test(awardText), awardText.slice(0, 60));

await openDrill(drill.page);
await drill.page.locator('[data-challenge="stop"]').click();
await drill.page.locator('[data-challenge="stop"]').click();
check("a challenge can be given up", (await drill.page.locator('[data-challenge="month"]').count()) === 1);

// 九九は段をえらべる
await openDrill(drill.page);
await drill.page.locator('.grade-tab[data-grade="2"]').click();
const kukuCard = drill.page.locator('.unit-card[data-unit="g2-kuku"]');
check("the kuku unit offers a chooser", (await kukuCard.locator(".unit-more").count()) === 1);
await kukuCard.click();
check("choosing opens the rows of kuku", (await drill.page.locator(".variant").count()) === 10);
await drill.page.locator('.variant[data-variant="5"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
const kukuText = (await drill.page.locator("#quiz-text").textContent()).trim();
check("the chosen row is the one asked", kukuText.startsWith("5 ×"), kukuText);

// とけいは 絵で出る
await openDrill(drill.page);
await drill.page.locator('.grade-tab[data-grade="1"]').click();
await drill.page.locator('.unit-card[data-unit="g1-clock"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
check("the clock question shows a clock face", await drill.page.locator("#quiz-clock").isVisible());
const painted = await drill.page.evaluate(() => {
  const canvas = document.getElementById("quiz-clock");
  const g = canvas.getContext("2d");
  const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
  let ink = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 10) ink += 1;
  return ink;
});
check("the clock face is actually drawn", painted > 5000, `pixels=${painted}`);
check("the clock question is answered by choosing", (await drill.page.locator(".choice").count()) === 4);

// まちがえると「にがてを もういちど」が出る
await openDrill(drill.page);
await drill.page.locator('.grade-tab[data-grade="1"]').click();
await drill.page.locator('.unit-card[data-unit="g1-sub"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
for (let i = 0; i < 10; i += 1) {
  await drill.page.locator('.pad[data-pad="0"]').click();
  await drill.page.locator('.pad[data-pad="ok"]').click();
  if (i < 9) await drill.page.waitForFunction(n => document.getElementById("quiz-count").textContent.startsWith(String(n)), i + 2, { timeout: 30000 });
}
await drill.page.waitForSelector("#view-result:not(.is-hidden)", { timeout: 30000 });
await openDrill(drill.page);
check("a weak unit is offered again", await drill.page.locator("#weak-row").isVisible());
check("the weak card points at the unit just failed", (await drill.page.locator('.weak-card[data-unit="g1-sub"]').count()) === 1);

// ---- 10b. ぶんしょうだい（計算の となりの もう 1 つの カテゴリー）-----------

await openDrill(drill.page);
check("the drill offers two categories", (await drill.page.locator(".cat-tab").count()) === 2);
check("sums are the category shown first", await drill.page.locator('.cat-tab[data-cat="calc"].is-on').isVisible());

// 6 学年ぶん 文章題が あるか（どの 学年も 空に しない）
await drill.page.locator('.cat-tab[data-cat="word"]').click();
const perGradeWord = [];
for (let g = 1; g <= 6; g += 1) {
  await drill.page.locator(`.grade-tab[data-grade="${g}"]`).click();
  perGradeWord.push(await drill.page.locator(".unit-card").count());
}
check("every grade has word problems", perGradeWord.every(n => n >= 5), perGradeWord.join("/"));

// 計算の 単元は 文章題の 一覧に 出ない（入れちがいが 起きていないか）
await drill.page.locator('.grade-tab[data-grade="1"]').click();
check("the two categories do not mix", (await drill.page.locator('.unit-card[data-unit="g1-add"]').count()) === 0);

await openDrill(drill.page);
check("the chosen category survives a reload", await drill.page.locator('.cat-tab[data-cat="word"].is-on').isVisible());

// ドリルの トップも 明暗を 測る（カテゴリーの タブを ここに 足したため）
const topLight = await contrastSweep(drill.page);
check("every text on the drill top is readable in the light theme", topLight.length === 0, topLight.slice(0, 6).join(" "));
await tool(drill.page, "#theme-toggle");
const topDark = await contrastSweep(drill.page);
check("every text on the drill top is readable in the dark theme", topDark.length === 0, topDark.slice(0, 6).join(" "));
await tool(drill.page, "#theme-toggle");

// きまりを みつける 問題（アメリカの 2年生の プリントと 同じ かたち）。
// 答えは 画面の 文から こちらで 解き直す＝生成器の 答えを 写さない
await drill.page.locator('.grade-tab[data-grade="2"]').click();
await drill.page.locator('.unit-card[data-unit="g2w-pattern"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
const wordText = (await drill.page.locator("#quiz-text").textContent()).trim();
check("a word problem is a sentence, not a sum", wordText.length > 30 && wordText.includes("。"), wordText.slice(0, 44));
check("the sentence is laid out for reading", await drill.page.locator("#quiz-text.is-word").isVisible());
const wordStyle = await drill.page.evaluate(() => {
  const style = getComputedStyle(document.getElementById("quiz-text"));
  return { size: parseFloat(style.fontSize), align: style.textAlign };
});
check("the sentence is small enough to fit a phone", wordStyle.size <= 22, wordStyle.size + "px");
check("the sentence starts at the left edge, like a book", wordStyle.align === "left", wordStyle.align);
check("the pattern question is answered by choosing one of four", (await drill.page.locator(".choice").count()) === 4);

// 新しい 見た目を 足したら、その 画面で 明暗を 測る
//（測って いない 画面は「合格」では なく「未測定」）
const wordLight = await contrastSweep(drill.page);
check("every text on a word problem is readable in the light theme", wordLight.length === 0, wordLight.slice(0, 6).join(" "));
await tool(drill.page, "#theme-toggle");
const wordDark = await contrastSweep(drill.page);
check("every text on a word problem is readable in the dark theme", wordDark.length === 0, wordDark.slice(0, 6).join(" "));
await tool(drill.page, "#theme-toggle");

for (let i = 0; i < 10; i += 1) {
  const text = (await drill.page.locator("#quiz-text").textContent()).trim();
  const shown = (text.match(/\d+/g) || []).map(Number);
  const want = String(shown[2] + (shown[1] - shown[0]));
  const offered = await drill.page.locator(".choice").allTextContents();
  if (!offered.includes(want)) {
    check("the answer that the rule gives is among the choices", false, want + " not in " + offered.join("/") + "  — " + text);
    break;
  }
  await drill.page.locator(`.choice[data-value="${want}"]`).click();
  if (i < 9) await drill.page.waitForFunction(n => document.getElementById("quiz-count").textContent.startsWith(String(n)), i + 2, { timeout: 30000 });
}
await drill.page.waitForSelector("#view-result:not(.is-hidden)", { timeout: 30000 });
check("following the rule scores every pattern question",
  (await drill.page.locator("#result-score").textContent()).includes("10問正解"));

// 数を 入れる 文章題（おかね）。ここも 文から 読んで 解く
await openDrill(drill.page);
await drill.page.locator('.grade-tab[data-grade="2"]').click();
await drill.page.locator('.unit-card[data-unit="g2w-money"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
check("a money problem is typed on the keypad", await drill.page.locator("#quiz-keypad").isVisible());
for (let i = 0; i < 10; i += 1) {
  const text = (await drill.page.locator("#quiz-text").textContent()).trim();
  const shown = (text.match(/\d+/g) || []).map(Number);
  const value = String(shown[0] - shown[1]);
  for (const digit of value.split("")) await drill.page.locator(`.pad[data-pad="${digit}"]`).click();
  await drill.page.locator('.pad[data-pad="ok"]').click();
  if (i < 9) await drill.page.waitForFunction(n => document.getElementById("quiz-count").textContent.startsWith(String(n)), i + 2, { timeout: 30000 });
}
await drill.page.waitForSelector("#view-result:not(.is-hidden)", { timeout: 30000 });
check("working out the change scores every money question",
  (await drill.page.locator("#result-score").textContent()).includes("10問正解"));

// 文章題も 記録に のこる（計算と 同じ しくみに 乗って いるか）
await openDrill(drill.page);
check("a word unit keeps its score",
  (await drill.page.locator('.unit-card[data-unit="g2w-money"]').textContent()).includes("100点"));
await drill.page.goto(`${BASE}#/kiroku`, { waitUntil: "domcontentloaded" });
await drill.page.waitForSelector("#view-kiroku:not(.is-hidden)", { timeout: 30000 });
check("the record page names the word unit",
  (await drill.page.locator(".kiroku-table").textContent()).includes("お金のお話"));

// まちがえた ときに「どう とくか」が 出るか。
// 期待する しきは **画面の 文に 出て いる 数**から こちらで 組み立てる
//（生成器の 答えを 写さない）。正解した ときは 出ない ことも 見る。
await openDrill(drill.page);
await drill.page.locator('.cat-tab[data-cat="word"]').click();
await drill.page.locator('.grade-tab[data-grade="2"]').click();
await drill.page.locator('.unit-card[data-unit="g2w-money"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
check("nothing is explained before answering", await drill.page.locator("#quiz-why").isHidden());

const moneyShown = ((await drill.page.locator("#quiz-text").textContent()).match(/\d+/g) || []).map(Number);
await drill.page.locator('.pad[data-pad="1"]').click();
await drill.page.locator('.pad[data-pad="ok"]').click();
await drill.page.waitForSelector("#quiz-feedback.is-ng", { timeout: 20000 });
const whyText = (await drill.page.locator("#quiz-why").textContent()).trim();
check("a wrong answer is told how to work it out", await drill.page.locator("#quiz-why").isVisible(), whyText);
check("the working matches the numbers in the sentence",
  whyText.includes(moneyShown[0] + " − " + moneyShown[1]), whyText);

const whyLight = await contrastSweep(drill.page);
check("the working is readable in the light theme", whyLight.length === 0, whyLight.slice(0, 4).join(" "));
await tool(drill.page, "#theme-toggle");
const whyDark = await contrastSweep(drill.page);
check("the working is readable in the dark theme", whyDark.length === 0, whyDark.slice(0, 4).join(" "));
await tool(drill.page, "#theme-toggle");

// 次の 問題を 正しく 答えると、説明は 出ない
await drill.page.waitForFunction(
  () => document.getElementById("quiz-feedback").textContent === "", null, { timeout: 20000 });
const nextShown = ((await drill.page.locator("#quiz-text").textContent()).match(/\d+/g) || []).map(Number);
for (const digit of String(nextShown[0] - nextShown[1]).split("")) {
  await drill.page.locator(`.pad[data-pad="${digit}"]`).click();
}
await drill.page.locator('.pad[data-pad="ok"]').click();
await drill.page.waitForSelector("#quiz-feedback.is-ok", { timeout: 20000 });
check("a right answer is not lectured", await drill.page.locator("#quiz-why").isHidden());
await drill.page.click("#quiz-quit");
await drill.page.waitForSelector("#view-drill:not(.is-hidden)", { timeout: 20000 });

// きまりの 問題は しきでは なく「きまり」を 出す（数字を あてずっぽうで 足す まちがい 対策）
await drill.page.locator('.unit-card[data-unit="g2w-pattern"]').click();
await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
const patternShown = ((await drill.page.locator("#quiz-text").textContent()).match(/\d+/g) || []).map(Number);
// 文に 出る 数は 月・火・水 の 3 つ
const patternStep = patternShown[1] - patternShown[0];
const patternRight = String(patternShown[2] + patternStep);
const wrongChoice = (await drill.page.locator(".choice").allTextContents()).find(value => value !== patternRight);
await drill.page.locator(`.choice[data-value="${wrongChoice}"]`).click();
await drill.page.waitForSelector("#quiz-feedback.is-ng", { timeout: 20000 });
const ruleText = (await drill.page.locator("#quiz-why").textContent()).trim();
check("the pattern question explains the rule, not just the answer",
  ruleText.includes(String(patternStep)) && ruleText.includes(String(patternShown[2])), ruleText);

// 説明を 読んで いる 3.2 秒の あいだに「やめる」を 押しても こわれない
// （まちがえた ときの 間が 長く なった ぶん、ふつうに 起きる）
await drill.page.click("#quiz-quit");
await drill.page.waitForSelector("#view-drill:not(.is-hidden)", { timeout: 20000 });
await drill.page.waitForTimeout(3500);
check("leaving while the working is on screen does not break anything",
  await drill.page.locator("#drill-main").isVisible());

// 計算に もどす（ここから 先の 検査は 計算の 単元を 押す）
await openDrill(drill.page);
await drill.page.locator('.cat-tab[data-cat="calc"]').click();
await drill.page.locator('.grade-tab[data-grade="1"]').click();
check("switching back brings the sums back", (await drill.page.locator('.unit-card[data-unit="g1-add"]').count()) === 1);

// ---- 10c. 指 2 本で 拡大しない（そら 以外）----------------------------------

// 拡大の 止め方は 3 つ かさねて ある。1 つでも 抜けると ある 端末だけ 拡大するので、
// meta・touch-action・gesture/touchmove の うちけし を それぞれ 別に 見る。
const zoomOf = async page => page.evaluate(() => {
  const fire = (name, touches) => {
    const event = touches
      ? new TouchEvent(name, { cancelable: true, bubbles: true, touches })
      : new Event(name, { cancelable: true, bubbles: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const finger = (id, at) => new Touch({ identifier: id, target: document.body, clientX: at, clientY: at });
  const canTouch = typeof Touch === "function" && typeof TouchEvent === "function";
  return {
    flag: document.documentElement.dataset.zoom,
    viewport: document.querySelector('meta[name="viewport"]').getAttribute("content"),
    touch: getComputedStyle(document.body).touchAction,
    gesture: fire("gesturestart"),
    pinch: canTouch ? fire("touchmove", [finger(1, 10), finger(2, 90)]) : "no touch events",
    oneFinger: canTouch ? fire("touchmove", [finger(3, 20)]) : "no touch events",
  };
});

await openDrill(drill.page);
const zoomDrill = await zoomOf(drill.page);
check("the drill screen is held at one size", zoomDrill.flag === "lock", JSON.stringify(zoomDrill));
check("the drill page says it cannot be scaled", zoomDrill.viewport.includes("user-scalable=no"), zoomDrill.viewport);
check("pinching and double tapping cannot zoom the drill", zoomDrill.touch === "pan-x pan-y", zoomDrill.touch);
check("the Safari pinch gesture is turned down on the drill", zoomDrill.gesture === true);
check("two fingers moving is turned down on the drill", zoomDrill.pinch === true, String(zoomDrill.pinch));
check("one finger is left alone, so the page still scrolls", zoomDrill.oneFinger === false, String(zoomDrill.oneFinger));

await drill.page.goto(`${BASE}#/asobi/mogura`, { waitUntil: "domcontentloaded" });
await drill.page.waitForSelector("#view-asobi:not(.is-hidden)", { timeout: 30000 });
const zoomAsobi = await zoomOf(drill.page);
check("the play screens are held at one size too",
  zoomAsobi.flag === "lock" && zoomAsobi.gesture === true && zoomAsobi.touch === "pan-x pan-y", JSON.stringify(zoomAsobi));

await drill.page.goto(`${BASE}#/sky`, { waitUntil: "domcontentloaded" });
await drill.page.waitForSelector("#view-sky:not(.is-hidden)", { timeout: 30000 });
const zoomSky = await zoomOf(drill.page);
check("the sky can still be zoomed, because the stars are small",
  zoomSky.flag === "free" && !zoomSky.viewport.includes("user-scalable=no"), JSON.stringify(zoomSky));
check("the sky does not turn the pinch gesture down", zoomSky.gesture === false, String(zoomSky.gesture));
check("the sky leaves two fingers alone", zoomSky.pinch === false, String(zoomSky.pinch));


// ---- 10d. なつやすみの 誘い（期間・3 日前・住んで いる ところ）--------------

// 端末の 時計と 時間帯を 動かして 見る。日付の 計算を 検査側で 書き直すと 同じ
// 思いちがいを 2 回 書くことに なるので、**ボタンの 文字に 出て いる 月日**を 読み取り、
// その 前後の 日に 出る / 出ないを 確かめる。
//
// 時刻は UTC で 決める（`Z` つき）。走らせる 機械が JST でも UTC でも、
// 見て いる 端末の 時間帯で 同じ 日付に なる ように 正午あたりを えらぶ。
const NOON_UTC = { "Asia/Tokyo": "03", "America/New_York": "16" };

async function challengeOn(dateKey, lang, zone) {
  const timezoneId = zone || "Asia/Tokyo";
  const fake = await newPage(420, 900, { timezoneId, lang });
  await fake.context.clock.setFixedTime(new Date(`${dateKey}T${NOON_UTC[timezoneId]}:00:00Z`));
  await openDrill(fake.page);
  await fake.page.fill("#who-input", "なつ");
  await fake.page.click("#who-add");
  await fake.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
  const summer = fake.page.locator('[data-challenge="summer"]');
  const shown = (await summer.count()) === 1;
  const label = shown ? (await summer.textContent()).trim() : "";
  const month = (await fake.page.locator('[data-challenge="month"]').count()) === 1;
  await fake.context.close();
  return { shown, label, month };
}

const pad = value => String(value).padStart(2, "0");
const dayAround = (month, day, back) => {
  const when = new Date(`2026-${pad(month)}-${pad(day)}T12:00:00Z`);
  when.setUTCDate(when.getUTCDate() - back);
  return when.toISOString().slice(0, 10);
};

const inSummer = await challengeOn("2026-08-01", "ja", "Asia/Tokyo");
check("the summer challenge is offered while it can still be done", inSummer.shown, inSummer.label);
check("the 30-day challenge is offered whatever the date is", inSummer.month);
const span = (inSummer.label.match(/\d+/g) || []).map(Number);
check("the button says which days it covers", span.length === 4, inSummer.label);

if (span.length === 4) {
  const [fromMonth, fromDay, toMonth, toDay] = span;
  const threeBefore = await challengeOn(dayAround(fromMonth, fromDay, 3), "ja", "Asia/Tokyo");
  check("the invitation turns up three days before it starts", threeBefore.shown, dayAround(fromMonth, fromDay, 3));
  const fourBefore = await challengeOn(dayAround(fromMonth, fromDay, 4), "ja", "Asia/Tokyo");
  check("it does not turn up any earlier than that", !fourBefore.shown, dayAround(fromMonth, fromDay, 4));
  const lastDay = await challengeOn(dayAround(toMonth, toDay, 0), "ja", "Asia/Tokyo");
  check("it is still there on the last day of the holiday", lastDay.shown, dayAround(toMonth, toDay, 0));
  const dayAfter = await challengeOn(dayAround(toMonth, toDay, -1), "ja", "Asia/Tokyo");
  check("it is gone the day after the holiday ends", !dayAfter.shown, dayAround(toMonth, toDay, -1));
}

// 学校の 休みは 住んで いる ところで 決まる。**ことばでは 決めない**＝
// 日本語の 画面の まま アメリカに 居る 人には、アメリカの 休みが 出る
const juneUs = await challengeOn("2026-06-12", "ja", "America/New_York");
const juneJp = await challengeOn("2026-06-12", "ja", "Asia/Tokyo");
check("a Japanese screen in America gets the American holiday",
  juneUs.shown && !juneJp.shown, "America=" + (juneUs.label || "none") + " / Japan=" + (juneJp.label || "none"));
check("and the button shows the American days, in Japanese",
  juneUs.label.includes("6") && juneUs.label.includes("10") && juneUs.label.includes("夏休み"), juneUs.label);
const augustUs = await challengeOn("2026-08-28", "ja", "America/New_York");
check("the American holiday is over before the Japanese one ends", !augustUs.shown, "2026-08-28");

// 電波が無くても ドリルが開けるか
await drill.page.goto(`${BASE}#/drill`, { waitUntil: "networkidle" });
await drill.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
const swReady = await drill.page.evaluate(async () => {
  if (!navigator.serviceWorker) return false;
  const reg = await navigator.serviceWorker.ready;
  return Boolean(reg && reg.active);
});
check("the offline helper is installed", swReady);

await drill.context.setOffline(true);
let offlineOk = false;
let offlineDetail = "";
try {
  await drill.page.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
  await drill.page.waitForSelector(".grade-tab", { timeout: 20000 });
  offlineOk = (await drill.page.locator(".grade-tab").count()) === 6;
} catch (error) {
  offlineDetail = String(error.message).slice(0, 80);
}
check("the drill opens with no network", offlineOk, offlineDetail);

// 電波が無くても 問題が解けて 記録に残るか
let offlineAnswered = false;
try {
  await drill.page.locator('.grade-tab[data-grade="1"]').click();
  await drill.page.locator('.unit-card[data-unit="g1-add"]').click();
  await drill.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 20000 });
  const text = (await drill.page.locator("#quiz-text").textContent()).trim().split(" ");
  const value = String(Number(text[0]) + Number(text[2]));
  for (const digit of value.split("")) await drill.page.locator(`.pad[data-pad="${digit}"]`).click();
  await drill.page.locator('.pad[data-pad="ok"]').click();
  await drill.page.waitForSelector(".quiz-feedback.is-ok", { timeout: 20000 });
  offlineAnswered = true;
} catch (error) {
  offlineDetail = String(error.message).slice(0, 80);
}
check("questions can be answered with no network", offlineAnswered, offlineDetail);
await drill.context.setOffline(false);

const drillOverflow = await drill.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the drill fits a phone-sized screen", drillOverflow <= 0, `overflowX=${drillOverflow}px`);
await drill.page.screenshot({ path: `${shots}/06-drill-phone.png`, fullPage: true });
await drill.context.close();

// ---- 11. しょうぎ ------------------------------------------------------------

const shogi = await newPage(420, 900);
await shogi.page.goto(BASE, { waitUntil: "domcontentloaded" });
await shogi.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
await shogi.page.click(".pick-shogi");
await shogi.page.waitForSelector("#view-shogi:not(.is-hidden)", { timeout: 20000 });
check("shogi opens from the front page", await shogi.page.locator("#shogi-setup").isVisible());
check("three strengths are offered", (await shogi.page.locator("[data-level]").count()) === 3);

await shogi.page.click('[data-level="1"]');
await shogi.page.click("#shogi-start");
await shogi.page.waitForSelector("#shogi-play:not(.is-hidden)", { timeout: 20000 });
check("the board has 81 squares", (await shogi.page.locator(".sq").count()) === 81);
check("40 pieces are set out", (await shogi.page.locator(".koma").count()) === 40);
check("the opponent pieces face the other way", (await shogi.page.locator(".koma.is-gote").count()) === 20);

// ますは 81 個 とも 同じ 大きさ（行の 高さを 指定しないと 駒のある行だけ 高くなる）
const cellSizes = await shogi.page.evaluate(() => {
  const rects = [...document.querySelectorAll(".sq")].map(el => el.getBoundingClientRect());
  const w = rects.map(r => Math.round(r.width * 100) / 100);
  const h = rects.map(r => Math.round(r.height * 100) / 100);
  return { minW: Math.min(...w), maxW: Math.max(...w), minH: Math.min(...h), maxH: Math.max(...h) };
});
check("every square is the same size",
  cellSizes.maxW - cellSizes.minW < 0.01 && cellSizes.maxH - cellSizes.minH < 0.01,
  `w=${cellSizes.minW}-${cellSizes.maxW} h=${cellSizes.minH}-${cellSizes.maxH}`);
check("the two kings are drawn differently",
  (await shogi.page.locator(".sq .koma", { hasText: "王" }).count()) === 1 &&
  (await shogi.page.locator(".sq .koma", { hasText: "玉" }).count()) === 1);

await shogi.page.click('.sq[data-sq="56"]');
check("tapping a pawn shows where it may go", (await shogi.page.locator(".sq.is-go").count()) === 1);
await shogi.page.click('.sq[data-sq="47"]');
await shogi.page.waitForFunction(() => document.querySelectorAll("#shogi-kifu-list li").length >= 2, null,
  { timeout: 40000 });
const record = await shogi.page.locator("#shogi-kifu-list li").allTextContents();
check("the move is written down", record[0].includes("▲７六歩"), record[0]);
check("the opponent answers", record.length >= 2 && record[1].includes("△"), record[1] || "none");

const beforeTap = await shogi.page.locator("#shogi-kifu-list li").count();
await shogi.page.click('.sq[data-sq="0"]');
check("the opponent pieces cannot be moved",
  (await shogi.page.locator("#shogi-kifu-list li").count()) === beforeTap);

await shogi.page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
await shogi.page.goto(`${BASE}#/shogi`, { waitUntil: "domcontentloaded" });
await shogi.page.waitForSelector("#view-shogi:not(.is-hidden)", { timeout: 20000 });
check("the game in progress is still on the board",
  (await shogi.page.locator("#shogi-kifu-list li").count()) >= 2);

await shogi.page.reload({ waitUntil: "domcontentloaded" });
await shogi.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
await shogi.page.goto(`${BASE}#/shogi`, { waitUntil: "domcontentloaded" });
await shogi.page.waitForSelector("#shogi-setup:not(.is-hidden)", { timeout: 20000 });
check("after a reload the game can be picked up", await shogi.page.locator("#shogi-resume-row").isVisible());
await shogi.page.click("#shogi-resume");
await shogi.page.waitForSelector("#shogi-play:not(.is-hidden)", { timeout: 20000 });
check("the moves come back", (await shogi.page.locator("#shogi-kifu-list li").count()) >= 2);

await shogi.page.click("#shogi-hint");
await shogi.page.waitForFunction(() => document.querySelectorAll(".sq.is-hint").length > 0, null,
  { timeout: 40000 });
check("a hint lights up a square", (await shogi.page.locator(".sq.is-hint").count()) >= 1);

const beforeUndo = await shogi.page.locator("#shogi-kifu-list li").count();
await shogi.page.click("#shogi-undo");
await shogi.page.waitForFunction(n => document.querySelectorAll("#shogi-kifu-list li").length < n, beforeUndo,
  { timeout: 40000 });
check("taking a move back works", (await shogi.page.locator("#shogi-kifu-list li").count()) < beforeUndo);

const komaRatio = async () =>
  shogi.page.evaluate(() => {
    const toRgb = t => (t.match(/[0-9.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    const lum = ([r, g, b]) =>
      [r, g, b]
        .map(v => v / 255)
        .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const koma = document.querySelector(".koma");
    const fg = lum(toRgb(getComputedStyle(koma).color));
    // 駒の 面は グラデーション。色を 全部 取り出して いちばん 悪い 組み合わせで 見る
    const image = getComputedStyle(koma).backgroundImage;
    const stops = (image.match(/rgba?\([^)]+\)/g) || []).map(toRgb);
    const board = toRgb(getComputedStyle(document.querySelector(".shogi-board")).backgroundColor);
    const list = stops.length ? stops : [board];
    let worst = 99;
    for (const stop of list) {
      const bg = lum(stop);
      worst = Math.min(worst, (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05));
    }
    return Math.round(worst * 10) / 10;
  });
const lightRatio = await komaRatio();
await tool(shogi.page, "#theme-toggle");
const darkRatio = await komaRatio();
await tool(shogi.page, "#theme-toggle");
check("the pieces stay readable in both themes", lightRatio >= 4.5 && darkRatio >= 4.5,
  `light=${lightRatio} dark=${darkRatio}`);

const shogiTaps = await shogi.page.evaluate(() => {
  const bad = [];
  document.querySelectorAll("#view-shogi button, #view-shogi a, #view-shogi summary").forEach(el => {
    const box = el.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return;
    // ますは 盤が 正方形なので、画面の はばで 大きさが きまる
    if (el.classList.contains("sq")) return;
    if (box.height < 44 || box.width < 44) {
      bad.push((el.id || el.className) + "=" + Math.round(box.width) + "x" + Math.round(box.height));
    }
  });
  return bad;
});
check("the shogi controls are big enough to tap", shogiTaps.length === 0, shogiTaps.slice(0, 4).join(" "));

const shogiLight = await contrastSweep(shogi.page);
check("every text on the board screen is readable in the light theme", shogiLight.length === 0, shogiLight.slice(0, 6).join(" "));
await tool(shogi.page, "#theme-toggle");
const shogiDark = await contrastSweep(shogi.page);
check("every text on the board screen is readable in the dark theme", shogiDark.length === 0, shogiDark.slice(0, 6).join(" "));
await tool(shogi.page, "#theme-toggle");

await shogi.page.setViewportSize({ width: 390, height: 850 });
const shogiOverflow = await shogi.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the board fits a phone-sized screen", shogiOverflow <= 0, `overflowX=${shogiOverflow}px`);
await shogi.page.screenshot({ path: `${shots}/07-shogi-phone.png`, fullPage: true });

await shogi.page.click("#shogi-resign");
await shogi.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 20000 });
check("giving up ends the game", (await shogi.page.locator("#shogi-over-title").textContent()).length > 0);
await shogi.context.close();

// 成り と 打つ ながれは、とちゅうの 局面を 保存の しくみに 入れて 確かめる
// （1.▲7六歩 △3四歩 のあと。手の 書きかたは to | (from << 7)）
const nari = await newPage(420, 900);
await nari.page.goto(BASE, { waitUntil: "domcontentloaded" });
await nari.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
await nari.page.evaluate(() =>
  localStorage.setItem("shogi.game.v1", JSON.stringify({ level: 1, me: 0, moves: [7215, 3105], flipped: false })));
await nari.page.goto(`${BASE}#/shogi`, { waitUntil: "domcontentloaded" });
await nari.page.reload({ waitUntil: "domcontentloaded" });
await nari.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
await nari.page.click("#shogi-resume");
await nari.page.waitForSelector("#shogi-play:not(.is-hidden)", { timeout: 20000 });
check("a saved game comes back mid-position", (await nari.page.locator("#shogi-kifu-list li").count()) === 2);

await nari.page.click('.sq[data-sq="64"]');
await nari.page.click('.sq[data-sq="16"]');
await nari.page.waitForSelector("#shogi-promote:not(.is-hidden)", { timeout: 20000 });
check("entering the far camp asks about promoting",
  await nari.page.locator("#shogi-promote").isVisible());
// 枠の 外を おして やめたとき、黙って 消えない こと（取ったはずの 駒が 入らない 原因に なる）
const beforeCancel = await nari.page.locator("#shogi-kifu-list li").count();
await nari.page.evaluate(() => {
  const el = document.getElementById("shogi-promote");
  const box = el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.left + 6, clientY: box.top + 6 }));
});
// display:none の 要素は「見える まで 待つ」が 効かないので、付いている ことで 待つ
await nari.page.waitForSelector("#shogi-promote.is-hidden", { state: "attached", timeout: 10000 });
check("cancelling the promotion dialog plays no move",
  (await nari.page.locator("#shogi-kifu-list li").count()) === beforeCancel);
check("cancelling says so on screen",
  (await nari.page.locator("#shogi-help").textContent()).includes("やめました"));
await nari.page.click('.sq[data-sq="64"]');
await nari.page.click('.sq[data-sq="16"]');
await nari.page.waitForSelector("#shogi-promote:not(.is-hidden)", { timeout: 20000 });
check("the dialog says which piece is captured",
  (await nari.page.locator("#shogi-promote-note").textContent()).includes("取ります"));

await nari.page.click("#shogi-promote-yes");
// 成った 直後の 画面を 見に行くと あいての 手と 競合する（あいての 思考は 画面を 止める）。
// 指された ことは 棋譜で 確かめる。成り駒の 見た目は 別の 落ち着いた 局面で 見る。
await nari.page.waitForFunction(() => document.querySelectorAll("#shogi-kifu-list li").length >= 3, null,
  { timeout: 30000 });
const promoted = await nari.page.locator("#shogi-kifu-list li").nth(2).textContent();
check("the promotion is recorded", promoted.includes("成"), promoted);
await nari.page.waitForFunction(() => {
  const hint = document.getElementById("shogi-hint");
  return document.querySelectorAll("#shogi-kifu-list li").length >= 4 && hint && !hint.disabled;
}, null, { timeout: 60000 });
check("the captured piece lands in hand", (await nari.page.locator("#shogi-hand-sente .hand-piece").count()) >= 1);
await nari.page.locator("#shogi-hand-sente .hand-piece").first().click();
check("a piece in hand lights up where it may be dropped",
  (await nari.page.locator(".sq.is-go").count()) > 20);
// まえの 対局の 考えごとが 新しい 対局に 混ざらないか。ヒントは 目に 見えるので これで 見る
// （あいての 手を えらぶ ところも 同じ しくみで まもっている）
// ヒントの 強さ（2）は 5% の 確率で 読まずに すぐ 手を かえす（blunder）。その 回は「かんがえて」が
// 1 フレームも 描かれずに 消えるので、表示を 待ってから やめる 形だと 20 秒 待って 落ちていた。
// 押す・見る・やめるを 1 つの 同期処理で 行えば、手の 続きは await の 先で 動くので
// どちらの 経路でも かならず 考えごとの 途中で やめる ことに なる
const statusWhenQuit = await nari.page.evaluate(() => {
  document.getElementById("shogi-hint").click();
  const text = document.getElementById("shogi-status").textContent;
  document.getElementById("shogi-quit").click();
  return text;
});
check("the hint is still thinking when the game is abandoned", statusWhenQuit.includes("考えて"), statusWhenQuit);
await nari.page.waitForSelector("#shogi-setup:not(.is-hidden)", { timeout: 20000 });
await nari.page.click('[data-side="0"]');
await nari.page.click("#shogi-start");
await nari.page.waitForSelector("#shogi-play:not(.is-hidden)", { timeout: 20000 });
let staleHint = "";
for (let i = 0; i < 25; i++) {
  const seen = await nari.page.evaluate(() => ({
    hints: document.querySelectorAll(".sq.is-hint").length,
    help: document.getElementById("shogi-help").textContent,
  }));
  if (seen.hints > 0 || seen.help.includes("どうかな")) {
    staleHint = `${i * 100}ms: ${seen.hints} squares / ${seen.help}`;
    break;
  }
  await new Promise(resolve => setTimeout(resolve, 100));
}
check("a hint from an abandoned game never lands in the new one", staleHint === "", staleHint);

await nari.context.close();

// しょうぶが つく ところ。詰みで 終わる 一局（69 手）を 入れて、勝ち負けを 出せるか 見る
const mate = JSON.parse(readFileSync(new URL("./fixtures/mate-game.json", import.meta.url), "utf8"));
const endgame = await newPage(420, 900);
await endgame.page.goto(BASE, { waitUntil: "domcontentloaded" });
await endgame.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
await endgame.page.evaluate(m =>
  localStorage.setItem("shogi.game.v1", JSON.stringify({ level: 1, me: 0, moves: m, flipped: false })), mate.moves);
await endgame.page.goto(`${BASE}#/shogi`, { waitUntil: "domcontentloaded" });
await endgame.page.reload({ waitUntil: "domcontentloaded" });
await endgame.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
await endgame.page.click("#shogi-resume");
await endgame.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 30000 });
const endTitle = (await endgame.page.locator("#shogi-over-title").textContent()).trim();
check("a checkmate ends the game", endTitle.length > 0, endTitle);
check("the right side is declared the winner", mate.loser === 1 ? endTitle.includes("勝ち") : endTitle.includes("負け"), endTitle);
check("the reason is shown", (await endgame.page.locator("#shogi-over-note").textContent()).includes("詰み"));
await endgame.page.click("#shogi-over-close");
await endgame.page.click("#shogi-flip");
check("the result box stays closed once dismissed",
  await endgame.page.locator("#shogi-over").evaluate(el => el.classList.contains("is-hidden")));
await endgame.context.close();


// せんにちて（おなじ ばんめん 4 かい）と 入玉。つくった 一局を 入れて 画面の しょうぶの つけかたを 見る
const ending = name => JSON.parse(readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8"));

async function openSaved(moves, me) {
  const seat = await newPage(420, 900);
  await seat.page.goto(BASE, { waitUntil: "domcontentloaded" });
  await seat.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await seat.page.evaluate(
    pair => localStorage.setItem("shogi.game.v1", JSON.stringify({ level: 1, me: pair[1], moves: pair[0], flipped: false })),
    [moves, me],
  );
  await seat.page.goto(`${BASE}#/shogi`, { waitUntil: "domcontentloaded" });
  await seat.page.reload({ waitUntil: "domcontentloaded" });
  await seat.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await seat.page.click("#shogi-resume");
  return seat;
}

{
  const data = ending("repetition-draw.json");
  const seat = await openSaved(data.moves, 0);
  await seat.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 30000 });
  const title = (await seat.page.locator("#shogi-over-title").textContent()).trim();
  const note = await seat.page.locator("#shogi-over-note").textContent();
  check("a fourfold repetition without checks is a draw", title.includes("引き分け"), title);
  check("the draw says why", note.includes("千日手"), note);
  await seat.context.close();
}

{
  const data = ending("repetition-check.json");
  const loser = await openSaved(data.moves, data.checker);
  await loser.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 30000 });
  const title = (await loser.page.locator("#shogi-over-title").textContent()).trim();
  const note = await loser.page.locator("#shogi-over-note").textContent();
  check("perpetual check loses for the side giving it", title.includes("負け"), title);
  check("the loss says it was the endless checks", note.includes("王手をかけ続けた"), note);
  await loser.context.close();

  const winner = await openSaved(data.moves, data.checker === 0 ? 1 : 0);
  await winner.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 30000 });
  const won = (await winner.page.locator("#shogi-over-title").textContent()).trim();
  check("the checked side wins the same game", won.includes("勝ち"), won);
  await winner.context.close();
}

for (const [file, want, ends] of [
  ["jishogi-win.json", "勝ちにする", "勝ちました"],
  ["jishogi-draw.json", "引き分けにする", "引き分け"],
]) {
  const data = ending(file);
  const seat = await openSaved(data.moves, 0);
  await seat.page.waitForSelector("#shogi-declare:not(.is-hidden)", { timeout: 30000 });
  const label = (await seat.page.locator("#shogi-declare").textContent()).trim();
  check(`entering the enemy camp offers to end it (${file})`, label.includes(want), label);
  const note = await seat.page.locator("#shogi-declare-note").textContent();
  check(`the offer shows the points (${file})`, note.includes(`${data.point}点`), note);
  const wide = await seat.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`the offer does not push the page sideways (${file})`, wide === 0, `${wide}px`);
  const lightSeat = await contrastSweep(seat.page);
  check(`the offer is readable in the light theme (${file})`, lightSeat.length === 0, lightSeat.slice(0, 4).join(" "));
  await tool(seat.page, "#theme-toggle");
  const darkSeat = await contrastSweep(seat.page);
  check(`the offer is readable in the dark theme (${file})`, darkSeat.length === 0, darkSeat.slice(0, 4).join(" "));
  await tool(seat.page, "#theme-toggle");
  await seat.page.click("#shogi-declare");
  await seat.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 30000 });
  const title = (await seat.page.locator("#shogi-over-title").textContent()).trim();
  check(`declaring ends the game (${file})`, title.includes(ends), title);
  await seat.context.close();
}

{
  // 同じ 一局を、せんてを あいてに 持たせて 読み込む。あいてが じぶんで 申し込む はず
  const data = ending("jishogi-win.json");
  const seat = await openSaved(data.moves, 1);
  await seat.page.waitForSelector("#shogi-over:not(.is-hidden)", { timeout: 30000 });
  const title = (await seat.page.locator("#shogi-over-title").textContent()).trim();
  const note = await seat.page.locator("#shogi-over-note").textContent();
  check("the opponent ends it by declaring too", title.includes("負け"), title);
  check("the note says the opponent walked its king in", note.includes("相手が玉を陣地へ"), note);
  await seat.context.close();
}

{
  const data = ending("jishogi-not-yet.json");
  const seat = await openSaved(data.moves, 0);
  await seat.page.waitForSelector("#shogi-declare-note:not(.is-hidden)", { timeout: 30000 });
  const hidden = await seat.page.locator("#shogi-declare").evaluate(el => el.classList.contains("is-hidden"));
  check("without enough pieces there is no button to press", hidden);
  const note = await seat.page.locator("#shogi-declare-note").textContent();
  check("the note says what is missing", note.includes("あと"), note);
  check("the game is still on", await seat.page.locator("#shogi-over").evaluate(el => el.classList.contains("is-hidden")));
  await seat.context.close();
}


// ---- チェス --------------------------------------------------------------------

{
  const rules = await import("../src/todo_app_frontend/src/chess-rules.mjs");
  /** 書きかた（e4 など）の ならびを、保存に 入って いる 数に する */
  const line = text => {
    const st = rules.initialState();
    return text.split(" ").map(want => {
      const legal = rules.legalMoves(st), m = legal.find(x => rules.moveText(st, x, legal) === want);
      if (m === undefined) throw new Error("指せない 手: " + want);
      rules.doMove(st, m);
      return m;
    });
  };
  const { context: cx, page: cp } = await newPage(390, 844, { hasTouch: true });
  await cp.goto(BASE, { waitUntil: "domcontentloaded" });
  await cp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await cp.click(".pick-shogi");
  await cp.click('#view-shogi .game-tabs a[href="#/chess"]');
  await cp.waitForSelector("#chess-start", { timeout: 20000 });
  check("chess is one tap from the shogi screen, and shogi is one tap back",
    (await cp.locator('#chess-setup [aria-current="page"]').getAttribute("href")) === "#/chess" && await cp.locator('#chess-setup a[href="#/shogi"]').isVisible());
  check("a first visit shows how all six pieces move", await cp.locator("#chess-setup .ch-list li").last().isVisible() && (await cp.locator(".ch-list li").count()) === 6);
  await cp.click('#chess-setup [data-level="1"]');
  await cp.click("#chess-start");
  await cp.waitForSelector(".csq");
  check("the chess board has 64 squares and 32 pieces, with your white pieces below",
    (await cp.locator(".csq").count()) === 64 && (await cp.locator(".csq .ch-pc").count()) === 32 && /^e1 自分のキング/.test(await cp.locator(".csq").nth(60).getAttribute("aria-label")));
  await cp.waitForTimeout(1200);
  check("nothing moves before you do", (await cp.locator("#chess-moves li").count()) === 0);
  await cp.click('.csq[data-sq="4"]');
  check("tapping an opponent's piece tells how it moves and moves nothing", /相手のキング：まわり8マス/.test(await cp.locator("#chess-help").textContent()) && (await cp.locator("#chess-moves li").count()) === 0);
  const buttonsAt = () => cp.evaluate(() => Math.round(document.getElementById("chess-hint").getBoundingClientRect().top + scrollY));
  const level = await buttonsAt();
  await cp.click('.csq[data-sq="57"]');
  check("a knight shows its two squares", (await cp.locator(".csq.is-go").evaluateAll(l => l.map(e => e.dataset.sq).join())) === "40,42");
  check("the buttons stay put when the words get longer", level === (await buttonsAt()), `${level} -> ${await buttonsAt()}`);
  await cp.click('.csq[data-sq="42"]');
  const moved = n => cp.waitForFunction(k => document.querySelectorAll("#chess-moves li").length >= k && !document.getElementById("chess-hint").disabled, n, { timeout: 30000 });
  await moved(2);
  check("the move is written down and the opponent answers", (await cp.locator("#chess-moves li").first().textContent()) === "1Nc3" && (await cp.locator("#chess-moves li").count()) === 2);
  check("you are told what the opponent just did", /^相手は.+(動かしました|取りました)/.test(await cp.locator("#chess-help").textContent()), await cp.locator("#chess-help").textContent());
  await cp.click("#chess-hint");
  await cp.waitForSelector(".csq.is-hint", { timeout: 30000 });
  check("a chess hint lights up where from and where to", (await cp.locator(".csq.is-hint").count()) === 2);
  await cp.click("#chess-undo");
  check("taking back goes to your turn before the move", (await cp.locator("#chess-moves li").count()) === 0 && (await cp.locator("#chess-hint").isEnabled()));
  await cp.click("#chess-flip");
  check("the board turns round", (await cp.locator(".csq").first().getAttribute("aria-label")).startsWith("h1"));
  const small = await cp.evaluate(() => [...document.querySelectorAll("#view-chess button:not(.csq), #view-chess a, #view-chess summary")].map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 44 || r.height < 44)).map(([e]) => e.id || e.className));
  check("the chess controls are big enough to tap", small.length === 0, small.join(" "));
  const wide = [];
  for (const width of [390, 320]) {
    await cp.setViewportSize({ width, height: 844 });
    await cp.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))); // 盤が 大きさを 直して から 測る
    wide.push(await cp.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("#chess-play button")].map(e => e.getBoundingClientRect().right)) - innerWidth));
  }
  check("the chess board and its buttons fit a phone", wide.every(n => n <= 0), wide.join(" "));
  for (const theme of ["light", "dark"]) {
    const bad = await contrastSweep(cp);
    check(`every word on the chess screen is readable in the ${theme} theme`, bad.length === 0, bad.slice(0, 6).join(" "));
    await tool(cp, "#theme-toggle");
  }

  /** 保存した 途中から 始める */
  const from = async (text, me = 1) => {
    await cp.goto("about:blank");
    await cp.goto(`${BASE}manifest.json`);
    await cp.evaluate(([moves, side]) => { localStorage.removeItem("chess.stats.v1"); localStorage.setItem("chess.game.v1", JSON.stringify({ level: 1, me: side, moves })); }, [line(text), me]);
    await cp.goto(`${BASE}#/chess`, { waitUntil: "domcontentloaded" });
    await cp.click("#chess-resume");
    await cp.waitForSelector(".csq");
  };
  await cp.setViewportSize({ width: 390, height: 844 });
  await from("e4 d5 exd5 c6 dxc6 Nf6 cxb7 Nd5");
  await cp.click('.csq[data-sq="9"]');
  await cp.click('.csq[data-sq="0"]');
  check("a pawn that reaches the end asks which of four pieces to become", (await cp.locator("#chess-promote button:visible").count()) === 4);
  await cp.keyboard.press("Escape");
  check("backing out plays nothing and says so", (await cp.locator("#chess-moves li").count()) === 8 && /やめました/.test(await cp.locator("#chess-help").textContent()));
  await cp.click('.csq[data-sq="9"]');
  await cp.click('.csq[data-sq="0"]');
  await cp.click('#chess-promote [data-promo="2"]');
  check("the pawn becomes the piece you picked", (await cp.locator("#chess-moves li").nth(8).textContent()) === "9bxa8=N" && /自分のナイト/.test(await cp.locator('.csq[data-sq="0"]').getAttribute("aria-label")));

  // スマホで、いくつ 取っても 盤が 下がらず、ヒントまで 見える。取れる ますは 色だけで なく 輪でも 分かる（2027-01-02 に 取った 駒が 3 段に なって 盤が 55px 下がって いた）
  const MANY = "a3 d5 b3 a5 e4 dxe4 d3 Qxd3 cxd3 Nf6 dxe4 Nxe4 Qd7+ Nxd7 h3 Nxf2 Kxf2 Rb8 Bb5 a4 bxa4 Rg8 Bxd7+ Kxd7 Bb2 Rh8 Bxg7 f6 Bxf8 Rxf8 g4 Ke8 Kf1 Bxg4 hxg4 Kf7 Rxh7+ Kg6 Rxe7 c6 Rxb7 Rxb7 Nh3 Ra8 g5 fxg5 Nxg5 Kxg5 Nd2 Rxa4 Re1 Rxa3 Ke2 Kh5 Nf3 Rxf3";
  const spot = () => cp.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => {
    const box = id => document.getElementById(id).getBoundingClientRect();
    const right = Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("#chess-play button")].map(e => e.getBoundingClientRect().right)) - innerWidth;
    done({ top: Math.round(box("chess-board").top), end: Math.round(box("chess-hint").bottom - innerHeight), right });
  }))));
  const moves = [], outs = [], sides = [];
  for (const [w, h] of [[390, 844], [360, 800]]) for (const size of ["m", "xl"]) {
    await cp.setViewportSize({ width: w, height: h });
    await cp.evaluate(z => localStorage.setItem("drill.size", z), size);
    await from("e4 e5");
    const few = await spot();
    await from(MANY);
    await cp.click('.csq[data-sq="52"]');
    const many = await spot(), at = `${w} ${size} ${few.top}->${many.top} ${many.end} ${many.right}`;
    if (few.top !== many.top) moves.push(at);
    if (many.end > 0) outs.push(at);
    if (few.right > 0 || many.right > 0) sides.push(at);
  }
  check("on a phone the board stays put however many pieces are taken", moves.length === 0, moves.join());
  check("and the hint button is on the screen", outs.length === 0, outs.join());
  check("and nothing sticks out to the side, even with the largest letters", sides.length === 0, sides.join());
  check("the taken pieces are counted", /×\d/.test(await cp.locator("#chess-mine .ch-taken").innerText()));
  await cp.evaluate(() => localStorage.setItem("drill.size", "m"));
  await cp.setViewportSize({ width: 390, height: 844 });
  check("a piece you can take has a ring, not only a colour", await cp.locator(".csq.is-take").first().evaluate(e => { const s = getComputedStyle(e, "::after"); return parseFloat(s.borderTopWidth) >= 3 && s.borderTopStyle === "solid"; }));
  // 説明は ことばの 切れ目で 折る（「動か／したい駒」に なって いた）
  const cutAt = sel => cp.evaluate(q => {
    const walk = document.createTreeWalker(document.querySelector(q), NodeFilter.SHOW_TEXT), bad = [], range = document.createRange();
    let was = null;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) [...n.data].forEach((ch, i) => {
      if (ch === "\u2060") return;
      range.setStart(n, i); range.setEnd(n, i + 1);
      const r = range.getBoundingClientRect();
      if (was && r.top > was.top + 12 && r.left < was.left && !/[、。：！？　）」]/.test(was.ch) && !(/[ぁ-ん]/.test(was.ch) && !/[ぁ-ん]/.test(ch)) && was.ch !== "を") bad.push(was.ch + "/" + ch);
      was = { top: r.top, left: r.left, ch };
    });
    return bad.join();
  }, sel);
  const cuts = [];
  for (const [text, sq] of [["e4 a6 e5 d5", 28], ["e4 a6 e5 d5", 57], ["e4 a6 e5 d5", 4], ["e4 e5 Nf3 Nc6 Bc4 Bc5", 60], ["e4 e5 Nc3 Bb4 d3 a6", 42], [MANY, null], [MANY, 52]]) {
    await from(text);
    if (sq !== null) await cp.click(`.csq[data-sq="${sq}"]`);
    cuts.push(await cutAt("#chess-help"));
  }
  check("the words under the board break between phrases", cuts.every(c => !c), cuts.join("|"));

  await from("e4 e5 Nf3 Nc6 Bc4 Bc5");
  await cp.click('.csq[data-sq="60"]');
  check("castling is offered and explained", /キャスリング/.test(await cp.locator("#chess-help").textContent()));
  await cp.click('.csq[data-sq="62"]');
  check("the king and the rook move together", /自分のキング/.test(await cp.locator('.csq[data-sq="62"]').getAttribute("aria-label")) && /自分のルーク/.test(await cp.locator('.csq[data-sq="61"]').getAttribute("aria-label")));
  await from("e4 a6 e5 d5");
  await cp.click('.csq[data-sq="28"]');
  check("en passant is offered and explained", /アンパッサン/.test(await cp.locator("#chess-help").textContent()));
  await cp.click('.csq[data-sq="19"]');
  check("the pawn that was passed is taken", /空き/.test(await cp.locator('.csq[data-sq="27"]').getAttribute("aria-label")));
  await from("e4 e5 Nc3 Bb4 d3 a6");
  await cp.click('.csq[data-sq="42"]');
  check("a piece that guards the king shows why it cannot move", (await cp.locator(".csq.is-no").count()) > 0 && (await cp.locator(".csq.is-go").count()) === 0 && /キングが取られます/.test(await cp.locator("#chess-help").textContent()));

  // 終わりかた: 勝ち（自分で 最後の 手を 指す）・負け・ステイルメイト・同じ 盤面
  const end = async (sq, to) => { await cp.click(`.csq[data-sq="${sq}"]`); await cp.click(`.csq[data-sq="${to}"]`); await cp.waitForSelector("#chess-over:not(.is-hidden)", { timeout: 20000 }); return cp.locator("#chess-over").textContent(); };
  await from("e4 e5 Bc4 Nc6 Qh5 Nf6");
  check("checkmate wins and is counted", /勝ちました.*チェックメイト.*1勝ち 0負け 0引き分け/.test(await end(31, 13)));
  await cp.reload({ waitUntil: "domcontentloaded" });
  await cp.waitForSelector("#chess-start");
  check("a finished game is not offered again", (await cp.locator("#chess-resume").count()) === 0);
  await from("e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6");
  check("no move but no check is a draw, not a win", /引き分け.*ステイルメイト/.test(await end(2, 20)));
  await from("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1".split(" ").slice(0, 7).join(" "), -1);
  check("the same board three times is a draw", /引き分け.*同じ盤面が3回/.test(await end(21, 6)));
  await cp.click("#chess-see");
  check("you can look at the board when it is over", !(await cp.locator("#chess-over").isVisible()) && await cp.locator("#chess-board").isVisible());

  check("when it is over the line above is short and the reason is below", /^引き分け/.test(await cp.locator("#chess-status").textContent()) && /同じ盤面が3回/.test(await cp.locator("#chess-help").textContent()));
  check("and you can play again from there", await cp.locator("#chess-next").isVisible() && !(await cp.locator("#chess-resign").isVisible()));

  // 1 局を 2 回 数えない・窓から Tab で 抜けない・ほかの 画面で 決まっても もどると 見せる
  await from("e4 e5 Bc4 Nc6 Qh5 Nf6");
  await end(31, 13);
  const inside = [];
  for (let i = 0; i < 3; i++) { await cp.keyboard.press("Tab"); inside.push(await cp.evaluate(() => !!document.activeElement.closest("#chess-over"))); }
  check("Tab stays inside the result window", inside.every(Boolean));
  await cp.click("#chess-see");
  await cp.click("#chess-undo");
  check("taking back a won game and winning again counts once", /1勝ち 0負け 0引き分け/.test(await end(31, 13)));
  await cp.evaluate(() => { location.hash = "#/"; });
  await cp.waitForSelector("#view-pick:not(.is-hidden)");
  await cp.evaluate(() => { location.hash = "#/chess"; });
  check("the result is still there when you come back", await cp.waitForSelector("#chess-over:not(.is-hidden)", { timeout: 5000 }).then(() => true, () => false));
  await from("e4 a6 e5 d5");
  await cp.click('.csq[data-sq="28"]');
  check("a picked piece says what to tap next, in words and for a screen reader", /緑の丸/.test(await cp.locator("#chess-status").textContent()) && /選んだ駒/.test(await cp.locator('.csq[data-sq="28"]').getAttribute("aria-label")) && /行けます/.test(await cp.locator('.csq[data-sq="19"]').getAttribute("aria-label")));
  await cp.click('.csq[data-sq="28"]');
  await cp.focus("#chess-hint");
  await cp.keyboard.press("Enter");
  await cp.waitForSelector(".csq.is-hint", { timeout: 30000 });
  check("the hint button keeps the keyboard focus", (await cp.evaluate(() => document.activeElement.id)) === "chess-hint");

  // こわれた 保存でも 始められる
  await cp.evaluate(() => localStorage.setItem("chess.game.v1", JSON.stringify({ level: 2, me: 1, moves: [1, 2, 3] })));
  await cp.reload({ waitUntil: "domcontentloaded" });
  await cp.click("#chess-resume");
  check("a broken saved game leads back to the start", await cp.locator("#chess-start").isVisible() && (await cp.locator("#chess-resume").count()) === 0);
  // 黒を えらぶと、相手が 先に 動かし、自分の 駒は 下に 来る
  await cp.click('#chess-setup [data-side="-1"]');
  await cp.click("#chess-start");
  await moved(1);
  check("as black the opponent moves first and your pieces are below", (await cp.locator("#chess-moves li").count()) === 1 && /^d8 自分のクイーン/.test(await cp.locator(".csq").nth(60).getAttribute("aria-label")));
  // 考えて いる 間に やめても、あとから 手が 入らない
  await cp.click("#chess-flip");
  await cp.locator(".csq.is-go").count();
  await cp.click('.csq[data-sq="12"]');
  await cp.click('.csq[data-sq="28"], .csq[data-sq="20"]');
  await cp.click("#chess-quit");
  await cp.waitForTimeout(900);
  check("leaving while the opponent thinks brings no stray move", await cp.locator("#chess-start").isVisible());
  await cx.close();
}

// ---- 12. そら ---------------------------------------------------------------

{
  // そらは 端末の 時計で 日時を 読む。時間帯を きめないと、走らせる 場所（CI は UTC）で
  // 「21:00」が 横浜の 昼に なり、星の 出ない 空を 見て 落ちる。
  const sky = await newPage(430, 940, { timezoneId: "Asia/Tokyo" });
  const sp = sky.page;
  await sp.goto(BASE, { waitUntil: "networkidle" });
  check("the top screen offers six things", (await sp.locator("#view-pick .pick-card").count()) === 6);
  check("one of them goes to the sky", (await sp.locator('a[href="#/sky"]').count()) === 1);

  // えらぶ画面にも コントラストの 総なめを かける
  // （新しい カードを 足したら そこにも かける。かけて いない 画面は「未測定」）
  const pickLight = await contrastSweep(sp);
  check("every text on the choosing screen is readable in the light theme",
    pickLight.length === 0, pickLight.slice(0, 6).join(" "));
  await tool(sp, "#theme-toggle");
  const pickDark = await contrastSweep(sp);
  check("every text on the choosing screen is readable in the dark theme",
    pickDark.length === 0, pickDark.slice(0, 6).join(" "));
  await tool(sp, "#theme-toggle");

  await sp.goto(BASE + "#/sky");
  await sp.reload();
  await sp.waitForSelector("#sky-canvas");
  await sp.waitForFunction(() => document.getElementById("sky-canvas").dataset.picks !== undefined);

  // 見る 場所と 日時を きめて、どの 回でも おなじ 空に する
  await sp.selectOption("#sky-place", "yokohama");
  await sp.fill("#sky-date", "2026-08-19T21:00");
  await sp.dispatchEvent("#sky-date", "change");
  await sp.click("#sky-reset");
  await sp.waitForTimeout(150);

  check("the sky faces south after resetting",
    (await sp.locator("#sky-canvas").getAttribute("data-az")) === "180.0");
  check("the clock shows the chosen moment",
    (await sp.locator("#sky-when").textContent()).includes("2026年8月19日"),
    await sp.locator("#sky-when").textContent());
  check("it says which way you are facing",
    (await sp.locator("#sky-where").textContent()).includes("南の空"),
    await sp.locator("#sky-where").textContent());

  const painted = await sp.evaluate(() => {
    const c = document.getElementById("sky-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add(d[i] + "," + d[i + 1] + "," + d[i + 2]);
    return seen.size;
  });
  check("the sky is really drawn", painted > 40, String(painted) + " colours");

  const picks = Number(await sp.locator("#sky-canvas").getAttribute("data-picks"));
  check("plenty of things can be pressed", picks > 100, String(picks));

  // 指で なぞると 向きが 変わる。
  // ボタンを 押すと ブラウザが そこまで 巻きあげるので、指の 位置を 出す 前に 上へ もどす。
  const canvasBox = async () => {
    await sp.evaluate(() => window.scrollTo(0, 0));
    await sp.waitForTimeout(60);
    return sp.locator("#sky-canvas").boundingBox();
  };
  // 描き直しは 次の 1 枚で 起きる。時間で 待たずに、その 1 枚を 待つ。
  const nextFrame = () => sp.evaluate(() => new Promise(r =>
    requestAnimationFrame(() => requestAnimationFrame(r))));
  const waitAttr = (name, before) => sp.waitForFunction(
    ([n, b]) => document.getElementById("sky-canvas").dataset[n] !== b, [name, before]);

  let box = await canvasBox();
  await sp.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await sp.mouse.down();
  await sp.mouse.move(box.x + box.width / 2 - 90, box.y + box.height / 2, { steps: 6 });
  await sp.mouse.up();
  await waitAttr("az", "180.0");
  const az2 = Number(await sp.locator("#sky-canvas").getAttribute("data-az"));
  check("dragging turns the view", Math.abs(az2 - 180) > 5, String(az2));

  await sp.click("#sky-reset");
  await waitAttr("az", String(az2.toFixed(1)));

  // ちかづく / はなれる
  const fov0str = await sp.locator("#sky-canvas").getAttribute("data-fov");
  const fov0 = Number(fov0str);
  await sp.click("#sky-in");
  await waitAttr("fov", fov0str);
  const fov1str = await sp.locator("#sky-canvas").getAttribute("data-fov");
  const fov1 = Number(fov1str);
  check("pressing plus moves closer", fov1 < fov0, `${fov0} -> ${fov1}`);
  await sp.click("#sky-out");
  await waitAttr("fov", fov1str);
  const fov2 = Number(await sp.locator("#sky-canvas").getAttribute("data-fov"));
  check("pressing minus moves back", Math.abs(fov2 - fov0) < 0.2, `${fov0} -> ${fov2}`);

  // いちばん 明るい ところを 押すと 名前が 出る
  check("nothing is named before anything is pressed",
    await sp.locator("#sky-tip").evaluate(el => el.classList.contains("is-hidden")));
  box = await canvasBox();
  const spot = await sp.evaluate(() => {
    const c = document.getElementById("sky-canvas");
    const ratio = c.width / c.clientWidth;
    const top = Math.round(70 * ratio), bottom = Math.round(c.clientHeight * 0.70 * ratio);
    const d = c.getContext("2d").getImageData(0, top, c.width, bottom - top).data;
    let best = -1, bx = 0, by = 0;
    for (let i = 0; i < d.length; i += 4) {
      const lum = d[i] + d[i + 1] + d[i + 2];
      if (lum > best) {
        best = lum;
        const px = (i / 4) % c.width;
        bx = px; by = top + Math.floor((i / 4) / c.width);
      }
    }
    return { x: bx / ratio, y: by / ratio, lum: best };
  });
  await sp.mouse.click(box.x + spot.x, box.y + spot.y);
  await sp.waitForSelector("#sky-tip:not(.is-hidden)", { timeout: 5000 }).catch(() => {});
  check("pressing the brightest thing tells you what it is",
    !(await sp.locator("#sky-tip").evaluate(el => el.classList.contains("is-hidden"))));
  const tipText = (await sp.locator("#sky-tip").textContent()).trim();
  check("the name comes with how high it is", tipText.includes("高さ"), tipText);
  check("the name comes with a number", /[0-9]/.test(tipText), tipText);

  // 目が 見えない 人は 絵を 受け取れない。矢印で 見まわすたびに
  // 「どこを 見ているか」を ことばで 出しているかを 見る（#sky-read は role="status"）。
  const readText = () => sp.locator("#sky-read").textContent();
  check("the sky tells you in words where you are looking",
    (await readText()).includes("の空"), await readText());
  check("the words say how high you are looking",
    (await readText()).includes("高さ"), await readText());
  check("the words are only for the screen reader",
    await sp.locator("#sky-read").evaluate(el => el.getBoundingClientRect().width <= 1));

  await sp.focus("#sky-canvas");
  const readBefore = await readText();
  const azBeforeKey = await sp.locator("#sky-canvas").getAttribute("data-az");
  await sp.keyboard.press("ArrowLeft");
  await waitAttr("az", azBeforeKey);
  await sp.waitForFunction(
    b => document.getElementById("sky-read").textContent !== b, readBefore);
  // 方角の ことばは 22.5 度ごとなので、矢印 1 回では 変わらない ことが 多い。
  // 度の 数が 動いて いる ことまで 見る（動いた ことが 耳で 分かる 条件）
  const degreesIn = txt => Number((txt.match(/（([0-9]+)度）/) || [0, -1])[1]);
  const readAfter = await readText();
  check("the arrow key moves the direction the words say",
    degreesIn(readAfter) >= 0 && degreesIn(readAfter) !== degreesIn(readBefore),
    readBefore + " -> " + readAfter);

  // まんなかに 何が あるかは 見る 向きで 変わるので、
  // 「名前の ふきだし」と「ことば」が いつも 同じ ことを 言うかを 見る
  await sp.keyboard.press("Enter");
  await nextFrame();
  const named = !(await sp.locator("#sky-tip")
    .evaluate(el => el.classList.contains("is-hidden")));
  const words = await readText();
  check("pressing enter reads the middle, and the bubble and the words agree",
    named ? /真ん中に近いのは/.test(words) : /ありません/.test(words),
    (named ? "named: " : "empty: ") + words);

  const azAfterKeys = await sp.locator("#sky-canvas").getAttribute("data-az");
  await sp.click("#sky-reset");
  await waitAttr("az", azAfterKeys);

  // 出すものの 切り替えが 絵に きいて いる
  const sign = () => sp.evaluate(() => {
    const c = document.getElementById("sky-canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4 * 61) sum += d[i] + d[i + 1] + d[i + 2];
    return sum;
  });
  const withLines = await sign();
  await sp.click("#sky-lines");
  await nextFrame();
  check("turning the constellation lines off is remembered",
    (await sp.locator("#sky-lines").getAttribute("aria-pressed")) === "false");
  const withoutLines = await sign();
  check("turning the lines off really changes the picture", withLines !== withoutLines,
    `${withLines} -> ${withoutLines}`);
  await sp.click("#sky-lines");
  await nextFrame();

  await sp.click("#sky-milky");
  await nextFrame();
  const withoutMilky = await sign();
  check("turning the milky way off really changes the picture", withoutMilky !== withLines,
    String(withoutMilky));
  await sp.click("#sky-milky");
  await nextFrame();

  // 「いま」で 端末の 時計に もどる
  await sp.click("#sky-now");
  await sp.waitForTimeout(200);
  check("the now button comes back to the real clock",
    (await sp.locator("#sky-shift-label").textContent()).trim() === "今");
  const nowYear = new Date().getFullYear();
  check("the clock shows this year",
    (await sp.locator("#sky-when").textContent()).startsWith(String(nowYear)),
    await sp.locator("#sky-when").textContent());

  // 出典の 表示は 配って いる 実ファイルで 守る（圧縮器の 気まぐれに 頼らない）
  const notice = await sp.evaluate(async () => {
    const r = await fetch("/THIRD-PARTY-NOTICES.txt");
    return { status: r.status, text: await r.text() };
  });
  check("出典の ファイルが 配られて いる", notice.status === 200, String(notice.status));
  check("星表の 出典が 入って いる",
    notice.text.includes("Yale Bright Star Catalogue") && notice.text.includes("Hoffleit"));
  check("星座と 天の川の 表示（BSD 3-Clause 全文）が 入って いる",
    notice.text.includes("Copyright (c) 2015, Olaf Frohn")
    && notice.text.includes("Redistributions in binary form must reproduce")
    && notice.text.includes("THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS"));
  check("プログラミングの 絵（MIT）と 部品（Apache 2.0）の 表示も 全文 入って いる",
    notice.text.includes("Copyright (c) Microsoft Corporation") && notice.text.includes("The above copyright notice and this permission notice")
    && notice.text.includes("Blockly (Copyright Google LLC, Apache License 2.0)") && notice.text.includes("END OF TERMS AND CONDITIONS"));
  check("画面からも たどれる",
    (await sp.locator('a[href="/THIRD-PARTY-NOTICES.txt"]').count()) === 1);

  // 見た ものは どこにも 送らない。のこるのは 向きと 出すものだけ
  const stored = await sp.evaluate(() => localStorage.getItem("sky.state.v1"));
  check("only the view is kept on the device", stored && !stored.includes("when"), String(stored));

  // 時間を 送る
  await sp.click('#sky-speed .seg-btn[data-sec="3600"]');
  const before = await sp.locator("#sky-when").textContent();
  await sp.waitForTimeout(1200);
  const after = await sp.locator("#sky-when").textContent();
  check("running time forward moves the clock", before !== after, `${before} -> ${after}`);
  await sp.click('#sky-speed .seg-btn[data-sec="0"]');

  // 新しい 画面にも コントラストの 総なめを かける
  const skyLight = await contrastSweep(sp);
  check("every text on the sky screen is readable in the light theme",
    skyLight.length === 0, skyLight.slice(0, 6).join(" "));
  await tool(sp, "#theme-toggle");
  const skyDark = await contrastSweep(sp);
  check("every text on the sky screen is readable in the dark theme",
    skyDark.length === 0, skyDark.slice(0, 6).join(" "));
  await tool(sp, "#theme-toggle");

  for (const width of [320, 360, 390, 430, 768, 1024, 1280]) {
    await sp.setViewportSize({ width, height: 900 });
    await sp.evaluate(() => window.scrollTo(0, 0));
    await sp.waitForTimeout(120);
    const over = await sp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`the sky screen does not spill sideways at ${width}px`, over <= 0, String(over));
  }

  await sky.context.close();
}

// ---- 13. あそび（幼児向け）--------------------------------------------------

{
  // 3 さいの 子が さわる ところ。読めなくても 進めることを 数で 確かめる
  const kid = await newPage(390, 860, { timezoneId: "Asia/Tokyo" });
  const kp = kid.page;
  const count = async () => (await kp.locator(".as-count").textContent()).trim();

  await kp.goto(BASE + "#/asobi", { waitUntil: "networkidle" });
  check("the play screen offers six games",
    (await kp.locator(".as-game").count()) === 6, String(await kp.locator(".as-game").count()));

  for (const id of ["mogura", "fuusen", "kotoba", "sakana", "oekaki", "oto"]) {
    await kp.goto(BASE + "#/asobi/" + id, { waitUntil: "domcontentloaded" });
    await kp.waitForSelector(".as-title", { timeout: 20000 });
    const title = (await kp.locator(".as-title").textContent()).trim();
    const back = await kp.locator('.as-back[href="#/asobi"]').count();
    if (!title || back !== 1) check(`${id} opens with a title and a way back`, false, `${title} / ${back}`);
  }
  check("every game opens with a title and a way back", true);

  // もぐら: 出て いる ものを さわった ときだけ 進む（外しても とがめない）
  await kp.goto(BASE + "#/asobi/mogura", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-mole.is-up", { timeout: 20000 });
  check("a mole comes up by itself", true);
  await kp.locator(".as-mole:not(.is-up)").first().dispatchEvent("pointerdown");
  await kp.waitForTimeout(150);
  check("tapping an empty hole costs nothing", (await count()).startsWith("0"), await count());
  await kp.locator(".as-mole.is-up").first().dispatchEvent("pointerdown");
  await kp.waitForTimeout(200);
  check("tapping a mole counts", (await count()).startsWith("1"), await count());

  // 目が 見えない 人は 読み上げ（TalkBack の 2 回たたき）か キーボードで 押す。
  // どちらも click しか 出さないので、pointerdown だけを 見て いると 何も 起きない。
  // el.click() は detail が 0＝機械が 起こした click＝その 道すじの 再現。
  check("an empty hole says it is a hole",
    (await kp.locator(".as-mole:not(.is-up)").first().getAttribute("aria-label")) === "穴",
    await kp.locator(".as-mole:not(.is-up)").first().getAttribute("aria-label"));
  check("a mole that came up says it is a mole",
    (await kp.locator(".as-mole.is-up").first().getAttribute("aria-label")) === "もぐら",
    await kp.locator(".as-mole.is-up").first().getAttribute("aria-label"));
  await kp.locator(".as-mole.is-up").first().evaluate(el => el.click());
  await kp.waitForTimeout(200);
  check("the screen reader way of pressing counts too", (await count()).startsWith("2"), await count());

  // 指の タップは pointerdown と click の 両方が 出る。二重に 数えて いないか
  await kp.waitForSelector(".as-mole.is-up", { timeout: 20000 });
  const box = await kp.locator(".as-mole.is-up").first().boundingBox();
  await kp.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await kp.waitForTimeout(250);
  check("one tap counts once, not twice", (await count()).startsWith("3"), await count());

  // ふうせん: ひとりでに 上がって いき、さわると 割れる
  await kp.goto(BASE + "#/asobi/fuusen", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-balloon", { timeout: 20000 });
  const top1 = await kp.locator(".as-balloon").first().evaluate(el => el.getBoundingClientRect().top);
  await kp.waitForTimeout(900);
  const top2 = await kp.locator(".as-balloon").first().evaluate(el => el.getBoundingClientRect().top);
  check("balloons drift upward", top2 < top1 - 4, `${Math.round(top1)} -> ${Math.round(top2)}`);
  await kp.locator(".as-balloon").first().dispatchEvent("pointerdown");
  await kp.waitForTimeout(200);
  check("popping one counts", (await count()).startsWith("1"), await count());

  // 画面を 出たら 止める（もぐらの タイマー・ふうせんの 描画を 置き去りに しない）
  await kp.click(".as-back");
  await kp.waitForTimeout(400);
  check("leaving a game clears it away",
    (await kp.locator(".as-sky").count()) === 0
    && (await kp.locator(".as-sky .as-balloon").count()) === 0
    && (await kp.locator(".as-game").count()) === 6);

  // ことば: 絵と 文字が そろって いて、さわると 数が 進み、絵が 入れ替わる
  await kp.goto(BASE + "#/asobi/kotoba", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-word", { timeout: 20000 });
  const cards = await kp.locator(".as-word").count();
  const drawn = await kp.locator(".as-word .as-illust svg").count();
  const named = (await kp.locator(".as-word-name").allTextContents()).filter(one => one.trim().length > 0);
  check("every word card has a picture and a word",
    cards === 4 && drawn === 4 && named.length === 4, `${cards} / ${drawn} / ${named.join(",")}`);
  check("the words are all different", new Set(named).size === named.length, named.join(","));
  const firstWord = named[0];
  await kp.locator(".as-word").first().dispatchEvent("pointerdown");
  await kp.waitForTimeout(250);
  check("tapping a word counts", (await count()).startsWith("1"), await count());
  await kp.waitForTimeout(1100);
  const after = await kp.locator(".as-word-name").first().textContent();
  check("the tapped picture is replaced by a new one", after.trim() !== firstWord, `${firstWord} -> ${after}`);
  // ことばも 読み上げ・キーボードの 押しかたで 進む
  await kp.locator(".as-word").first().evaluate(el => el.click());
  await kp.waitForTimeout(250);
  check("the words game answers the screen reader way of pressing too",
    (await count()).startsWith("2"), await count());

  // さかな: はじめから 泳いで いて、時間で 場所が 動き、さわると 減る
  await kp.goto(BASE + "#/asobi/sakana", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-fish", { timeout: 20000 });
  check("the tank is not empty when it opens", (await kp.locator(".as-fish").count()) >= 3,
    String(await kp.locator(".as-fish").count()));
  // 魚の 見かけの 速さは コマ数で 変わる（frameStep の dt は 1 コマ 0.05 秒で 頭打ちなので、
  // 混んだ 機械で コマが 間引かれると その ぶん 進まない）。決まった 時間で 測ると
  // 泳いで いても 落ちるので、"動くまで 待つ" 形にする。同じ 1 ぴきを 見る。
  const fish = await kp.locator(".as-fish").first().elementHandle();
  const fishX1 = await fish.evaluate(el => el.getBoundingClientRect().left);
  const swam = await kp.waitForFunction(
    ([el, x0]) => el.isConnected && Math.abs(el.getBoundingClientRect().left - x0) > 6,
    [fish, fishX1], { timeout: 15000 }).then(() => true).catch(() => false);
  const fishX2 = await fish.evaluate(el => el.getBoundingClientRect().left).catch(() => fishX1);
  check("the fish swim", swam, `${Math.round(fishX1)} -> ${Math.round(fishX2)}`);
  await kp.locator(".as-fish").first().dispatchEvent("pointerdown");
  await kp.waitForTimeout(250);
  check("scooping one counts", (await count()).startsWith("1"), await count());

  // おえかき: なぞった ところに 色が のこる（何も 描いて いない ときは 白い まま）
  await kp.goto(BASE + "#/asobi/oekaki", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-canvas", { timeout: 20000 });
  const inked = async () => kp.$eval(".as-canvas", el => {
    const g = el.getContext("2d");
    const data = g.getImageData(0, 0, el.width, el.height).data;
    let on = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) on += 1;
    return on;
  });
  check("the paper starts blank", (await inked()) === 0);
  const pad = await kp.locator(".as-canvas").boundingBox();
  await kp.mouse.move(pad.x + 40, pad.y + 60);
  await kp.mouse.down();
  for (let i = 1; i <= 12; i++) await kp.mouse.move(pad.x + 40 + i * 12, pad.y + 60 + i * 6);
  await kp.mouse.up();
  const painted = await inked();
  check("drawing leaves a line", painted > 500, String(painted));
  await kp.locator(".as-clear").dispatchEvent("pointerdown");
  await kp.waitForTimeout(200);
  check("clearing wipes it", (await inked()) === 0);
  const inks = await kp.locator(".as-ink").count();
  check("there are colours to choose from", inks === 6, String(inks));

  // 色の 番号（#38bdf8）が そのまま 読まれない ように 名前を 付けて ある
  const inkNames = await kp.$$eval(".as-ink", els => els.map(el => el.getAttribute("aria-label")));
  check("the colours are named, not written as codes",
    inkNames.every(n => n && !n.startsWith("#")), inkNames.join(" / "));

  // おと: たたく ところが そろって いて、押すと 見た目が 返る
  await kp.goto(BASE + "#/asobi/oto", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-key", { timeout: 20000 });
  check("there are six keys", (await kp.locator(".as-key").count()) === 6,
    String(await kp.locator(".as-key").count()));
  await kp.locator(".as-key").first().dispatchEvent("pointerdown");
  check("a key answers when tapped", (await kp.locator(".as-key.is-hit").count()) === 1);
  // おとも 読み上げ・キーボードの 押しかたで 光る（＝鳴る）
  await kp.waitForTimeout(260);
  await kp.locator(".as-key").nth(1).evaluate(el => el.click());
  check("a key answers the screen reader way of pressing too",
    (await kp.locator(".as-key.is-hit").count()) >= 1);
  // 6 枚とも 同じ 名前だと 読み上げでは どれが どれか 分からない
  const keyNames = await kp.$$eval(".as-key", els => els.map(el => el.getAttribute("aria-label")));
  check("each key has its own name", new Set(keyNames).size === 6, keyNames.join(" / "));
  const keyTall = await kp.$$eval(".as-key",
    els => els.map(el => el.getBoundingClientRect().height).filter(h => h < 44).length);
  check("the keys are big enough to hit", keyTall === 0, String(keyTall));

  // ---- 音そのもの。スピーカーの 代わりに OfflineAudioContext へ 出させ、サイトが 組んだ 音を 数える ----
  // 2026-09-02 まで 音を 見て いる 検査は 0 件だった。許容は 2026-09-14 に 実測して 決めた
  //（6 音 522.7〜879.7 Hz・0.2382〜0.2387 秒・ピーク 0.1775〜0.1793、ことばの 音 0.1493 秒・0.1564）
  const AUDIO_TAP = `
    window.__ctxs = [];
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    function Offline() {
      const c = new OAC(1, 44100 * 2, 44100);
      c.resume = () => Promise.resolve();
      window.__ctxs.push(c);
      return c;
    }
    window.AudioContext = Offline;
    window.webkitAudioContext = Offline;
  `;
  // 読み上げの 代わり。どの 声を 持つかを きめ、speak に 渡された 中身を 残す。
  // later: 声は 検査が window.__deliverVoices() を 呼ぶ まで 届かない（時計に たよらない）
  // quiet: 届いても voiceschanged を 出さない（Safari 15 以前と 同じ）
  const fakeSpeech = ({ voices, arriveAfter, later, quiet, none }) => {
    if (none) {
      Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
      return;
    }
    const heard = new Set();
    const waiting = Boolean(arriveAfter || later);
    let list = waiting ? [] : voices.map(lang => ({ lang, name: lang }));
    window.__spoken = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => list,
        addEventListener: (type, fn) => { if (type === "voiceschanged") heard.add(fn); },
        removeEventListener: (type, fn) => { heard.delete(fn); },
        cancel: () => {},
        speak: line => { window.__spoken.push({ text: line.text, lang: line.lang, rate: line.rate }); },
      },
    });
    window.__deliverVoices = () => {
      list = voices.map(lang => ({ lang, name: lang }));
      if (!quiet) heard.forEach(fn => fn(new Event("voiceschanged")));
    };
    if (arriveAfter) setTimeout(window.__deliverVoices, arriveAfter);
  };
  const openWith = async (hash, { lang = "ja", audio = false, speech = null, soundOff = false, width = 390 } = {}) => {
    const one = await newPage(width, 860, { lang, timezoneId: "Asia/Tokyo" });
    if (soundOff) await one.context.addInitScript(() => localStorage.setItem("drill.sound", "off"));
    if (audio) await one.context.addInitScript(AUDIO_TAP);
    if (speech) await one.context.addInitScript(fakeSpeech, speech);
    await one.page.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await one.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    return one;
  };
  const rendered = page => page.evaluate(async () => {
    const c = window.__ctxs[0];
    if (!c) return { made: false };
    const d = (await c.startRendering()).getChannelData(0);
    let peak = 0;
    let first = -1;
    let last = -1;
    for (let i = 0; i < d.length; i++) {
      const v = Math.abs(d[i]);
      if (v > peak) peak = v;
      if (v > 0.005) {
        if (first < 0) first = i;
        last = i;
      }
    }
    let cross = 0;
    for (let i = Math.max(first, 0) + 1; i <= last; i++) if ((d[i - 1] < 0) !== (d[i] < 0)) cross++;
    const seconds = (last - first) / c.sampleRate;
    return { made: true, peak, seconds, hz: seconds > 0.02 ? cross / 2 / seconds : 0 };
  });

  // おとの 6 枚。1 枚ごとに 開き直す（オフラインの 時計は 進まず、続けて 押すと 音が 重なる）
  const SCALE_HZ = [523.25, 587.33, 659.25, 698.46, 783.99, 880];
  const keySounds = [];
  for (let i = 0; i < SCALE_HZ.length; i++) {
    const one = await openWith("#/asobi/oto", { audio: true });
    await one.page.waitForSelector(".as-key", { timeout: 20000 });
    await one.page.locator(".as-key").nth(i).evaluate(el => el.click());
    keySounds.push(await rendered(one.page));
    await one.context.close();
  }
  const keyText = keySounds.map(s => s.made ? `${s.hz.toFixed(1)}Hz ${s.seconds.toFixed(3)}s ${s.peak.toFixed(3)}` : "silent").join(" / ");
  check("each key plays its own note of the scale",
    keySounds.every((s, i) => s.made && Math.abs(s.hz - SCALE_HZ[i]) / SCALE_HZ[i] < 0.01), keyText);
  // 音は 0.5 秒 かけて 消えて いくので、聞こえる 大きさ（0.005 超）で いる のは 約 0.24 秒
  check("each note stays audible for about a quarter of a second",
    keySounds.every(s => s.made && s.seconds > 0.22 && s.seconds < 0.26), keyText);
  check("each note is played at the same gentle volume",
    keySounds.every(s => s.made && s.peak > 0.16 && s.peak < 0.2), keyText);

  // ことば: さわると 音が 鳴り、読み上げには その 絵の ことばを その 国の 声で ゆっくり 頼む
  for (const [lang, voiceLang] of [["ja", "ja-JP"], ["en", "en-US"]]) {
    const one = await openWith("#/asobi/kotoba", { lang, audio: true, speech: { voices: ["ja-JP", "en-US"] } });
    await one.page.waitForSelector(".as-word", { timeout: 20000 });
    const word = (await one.page.locator(".as-word-name").first().textContent()).trim();
    await one.page.locator(".as-word").first().evaluate(el => el.click());
    const sound = await rendered(one.page);
    const spoken = await one.page.evaluate(() => window.__spoken);
    check(`a word makes its sound (${lang})`,
      sound.made && sound.seconds > 0.13 && sound.seconds < 0.17 && sound.peak > 0.14 && sound.peak < 0.17,
      sound.made ? `${sound.seconds.toFixed(3)}s ${sound.peak.toFixed(3)}` : "silent");
    check(`a word asks the voice to read that word slowly (${lang})`,
      spoken.length === 1 && spoken[0].text === word && spoken[0].lang === voiceLang && Math.abs(spoken[0].rate - 0.8) < 0.01,
      `${word} -> ${JSON.stringify(spoken)}`);
    await one.context.close();
  }

  // 音を 切ったら 音の 部品すら 作らない
  {
    const one = await openWith("#/asobi/oto", { audio: true, soundOff: true });
    await one.page.waitForSelector(".as-key", { timeout: 20000 });
    await one.page.locator(".as-key").first().evaluate(el => el.click());
    check("turning sound off keeps the keys silent", !(await rendered(one.page)).made);
    await one.context.close();
  }

  // 声を 持たない 端末では、ことばの 画面に「声が ない」と 一行 出す。声が あれば 出さない。
  // 声の 一覧は あとから 届く 端末が あるので 1.5 秒 待ってから きめ、遅れて 届いたら 消す。
  // 「出て いる」は クラスでは なく、文字が 入って いて 実際に 描かれて いるかで 見る
  const noteState = page => page.evaluate(() => {
    const n = document.querySelector(".as-voice-note");
    if (!n) return "missing";
    const box = n.getBoundingClientRect();
    const drawn = getComputedStyle(n).display !== "none" && box.height > 0;
    return n.textContent.trim().length > 0 && drawn ? "shown" : "hidden";
  });
  const noteIs = (page, want, timeout) => page.waitForFunction(w => {
    const n = document.querySelector(".as-voice-note");
    if (!n) return false;
    const shown = n.textContent.trim().length > 0 && getComputedStyle(n).display !== "none"
      && n.getBoundingClientRect().height > 0;
    return (w === "shown") === shown;
  }, want, { timeout }).then(() => true, () => false);
  const VOICE_CASES = [
    ["no voices on the device", { speech: { voices: [] } }, "shown"],
    ["no speech at all", { speech: { none: true } }, "shown"],
    ["only a voice for another language", { speech: { voices: ["en-US"] } }, "shown"],
    ["a Japanese voice", { speech: { voices: ["ja-JP"] } }, "hidden"],
    ["a Japanese voice written ja_JP", { speech: { voices: ["ja_JP"] } }, "hidden"],
    ["a Japanese voice that arrives before the wait ends", { speech: { voices: ["ja-JP"], arriveAfter: 500 } }, "hidden"],
    ["English screen with only a Japanese voice", { lang: "en", speech: { voices: ["ja-JP"] } }, "shown"],
    ["English screen with an English voice", { lang: "en", speech: { voices: ["en-GB"] } }, "hidden"],
  ];
  for (const [label, opts, want] of VOICE_CASES) {
    const one = await openWith("#/asobi/kotoba", opts);
    await one.page.waitForSelector(".as-word", { timeout: 20000 });
    await one.page.waitForTimeout(2200);
    const state = await noteState(one.page);
    const words = (await one.page.locator(".as-voice-note").textContent()).trim();
    const role = await one.page.locator(".as-voice-note").getAttribute("role");
    const wantText = want === "hidden" ? /^$/ : (opts.lang || "ja") === "en" ? /no English voice/ : /日本語の声がない/;
    check(`the no-voice line: ${label}`,
      state === want && role === "status" && wantText.test(words),
      `${state} / ${role} / ${words.slice(0, 24)}`);
    await one.context.close();
  }

  // 待った あとに 声が 届いたら 消える（届ける 時刻は 検査が きめる＝読み込みの 速さに よらない）
  {
    const one = await openWith("#/asobi/kotoba", { speech: { voices: ["ja-JP"], later: true } });
    await one.page.waitForSelector(".as-word", { timeout: 20000 });
    const shownFirst = await noteIs(one.page, "shown", 8000);
    await one.page.evaluate(() => window.__deliverVoices());
    const goneAfter = await noteIs(one.page, "hidden", 3000);
    check("the no-voice line goes away when a voice arrives late", shownFirst && goneAfter,
      `shown first ${shownFirst} / gone after ${goneAfter}`);
    await one.context.close();
  }
  // 声が 届いても 知らせが 来ない 端末（Safari 15 以前）でも、絵を さわれば 見直して 消える
  {
    const one = await openWith("#/asobi/kotoba", { speech: { voices: ["ja-JP"], later: true, quiet: true } });
    await one.page.waitForSelector(".as-word", { timeout: 20000 });
    const shownFirst = await noteIs(one.page, "shown", 8000);
    await one.page.evaluate(() => window.__deliverVoices());
    await one.page.waitForTimeout(400);
    const stillShown = (await noteState(one.page)) === "shown";
    await one.page.locator(".as-word").first().evaluate(el => el.click());
    const goneAfterTap = await noteIs(one.page, "hidden", 3000);
    check("without a voiceschanged event, tapping a word re-checks the voice",
      shownFirst && stillShown && goneAfterTap,
      `shown first ${shownFirst} / still shown before tap ${stillShown} / gone after tap ${goneAfterTap}`);
    await one.context.close();
  }
  // 出て いる 一行も 明暗 どちらでも 読める 色で、せまい 画面で はみ出さない
  {
    const one = await openWith("#/asobi/kotoba", { lang: "en", width: 320, speech: { voices: [] } });
    await one.page.waitForSelector(".as-word", { timeout: 20000 });
    const shown = await noteIs(one.page, "shown", 8000);
    const light = (await contrastSweep(one.page)).filter(item => item.startsWith("as-voice-note"));
    await tool(one.page, "#theme-toggle");
    await one.page.waitForTimeout(200);
    const dark = (await contrastSweep(one.page)).filter(item => item.startsWith("as-voice-note"));
    const over = await one.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check("the no-voice line is readable in both themes and fits a 320px screen",
      shown && light.length === 0 && dark.length === 0 && over <= 0,
      `shown ${shown} / light ${light.join(",") || "ok"} / dark ${dark.join(",") || "ok"} / over ${over}px`);
    await one.context.close();
  }

  // ---- 文章題を 声で 読んで もらう ----------------------------------------
  // 読むのは 端末の きのうなので、**声を 持たない 端末では ボタンを 出さない**。
  // 声の 代わりに 上の 偽物を 入れて、渡した 中身を そのまま 見る。
  const openWordQuiz = async (one, unit) => {
    await one.page.fill("#who-input", "よむ");
    await one.page.click("#who-add");
    await one.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
    await one.page.locator('.cat-tab[data-cat="word"]').click();
    await one.page.locator('.grade-tab[data-grade="2"]').click();
    await one.page.locator(`.unit-card[data-unit="${unit}"]`).click();
    await one.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
  };

  {
    const one = await openWith("#/drill", { speech: { voices: ["ja-JP"] } });
    await openWordQuiz(one, "g2w-money");
    check("a word problem can be read out loud", await one.page.locator("#quiz-read").isVisible());
    const sentence = (await one.page.locator("#quiz-text").textContent()).trim();
    await one.page.click("#quiz-read");
    const spoken = await one.page.evaluate(() => window.__spoken);
    check("it asks the device to read the sentence itself",
      spoken.length === 1 && spoken[0].text === sentence, JSON.stringify(spoken).slice(0, 90));
    // 速さは 端末が 単精度に 丸める（0.8 が 0.800000011920929 で もどる）
    check("it asks in the language of the screen, slowly",
      spoken[0] && spoken[0].lang === "ja-JP" && Math.abs(spoken[0].rate - 0.8) < 0.01,
      JSON.stringify(spoken[0] || {}));

    // 新しい ボタンなので、その 画面で 明暗の 色を 測る
    const readLight = await contrastSweep(one.page);
    check("the read button is readable in the light theme", readLight.length === 0, readLight.slice(0, 4).join(" "));
    await tool(one.page, "#theme-toggle");
    const readDark = await contrastSweep(one.page);
    check("the read button is readable in the dark theme", readDark.length === 0, readDark.slice(0, 4).join(" "));
    await tool(one.page, "#theme-toggle");

    // 計算の 問題は 読む ものが 式なので 出さない
    await one.page.click("#quiz-quit");
    await one.page.waitForSelector("#view-drill:not(.is-hidden)", { timeout: 20000 });
    await one.page.locator('.cat-tab[data-cat="calc"]').click();
    await one.page.locator('.grade-tab[data-grade="1"]').click();
    await one.page.locator('.unit-card[data-unit="g1-add"]').click();
    await one.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
    check("a sum does not offer to be read out loud", await one.page.locator("#quiz-read").isHidden());
    await one.context.close();
  }

  {
    // 声を 持たない 端末＝押しても 何も 起きない ボタンを 見せない
    const one = await openWith("#/drill", { speech: { none: true } });
    await openWordQuiz(one, "g2w-money");
    check("a device with no voice is not shown a dead button",
      await one.page.locator("#quiz-read").isHidden());
    await one.context.close();
  }

  {
    // 英語の 画面では 英語の 声に たのむ
    const one = await openWith("#/drill", { lang: "en", speech: { voices: ["en-US"] } });
    await one.page.fill("#who-input", "read");
    await one.page.click("#who-add");
    await one.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
    await one.page.locator('.cat-tab[data-cat="word"]').click();
    await one.page.locator('.grade-tab[data-grade="2"]').click();
    await one.page.locator('.unit-card[data-unit="g2w-money"]').click();
    await one.page.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
    await one.page.click("#quiz-read");
    const spoken = await one.page.evaluate(() => window.__spoken);
    check("the English screen asks an English voice",
      spoken.length === 1 && spoken[0].lang === "en-US", JSON.stringify(spoken).slice(0, 90));
    await one.context.close();
  }

  // 小さい 画面でも はみ出さない・押す ところは 指の 大きさ
  await kp.setViewportSize({ width: 320, height: 760 });
  for (const hash of ["#/asobi", "#/asobi/mogura", "#/asobi/kotoba", "#/asobi/oekaki", "#/asobi/oto"]) {
    await kp.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await kp.waitForTimeout(300);
    const over = await kp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 0) check(`nothing spills sideways on ${hash}`, false, `${over}px`);
  }
  check("nothing spills sideways on a small screen", true);

  await kp.goto(BASE + "#/asobi", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector(".as-game", { timeout: 20000 });
  const tooSmall = await kp.$$eval("#view-asobi .as-game, #view-asobi .as-back",
    els => els.map(el => el.getBoundingClientRect()).filter(box => box.height < 44).length);
  check("everything you tap is big enough", tooSmall === 0, String(tooSmall));

  // 目が 見えない 人は 名前でしか 見わけられない。さわる ところ 全部に
  // 名前が 付いて いるかを 画面ごとに 総なめする（1 つでも 無ければ そこで 詰む）。
  const NAME_SCREENS = ["#/", "#/drill", "#/kiroku", "#/shogi", "#/chess", "#/sky", "#/asobi",
    "#/asobi/mogura", "#/asobi/fuusen", "#/asobi/kotoba", "#/asobi/sakana",
    "#/asobi/oekaki", "#/asobi/oto", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/shien"];
  let namedTotal = 0;
  const unnamed = [];
  for (const hash of NAME_SCREENS) {
    await kp.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await kp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    await kp.waitForTimeout(400);
    const res = await kp.evaluate(() => {
      const out = { n: 0, bad: [] };
      const sel = 'button, a, input, select, textarea, [tabindex], [role="button"]';
      document.querySelectorAll(sel).forEach(el => {
        const box = el.getBoundingClientRect();
        if (box.width === 0 && box.height === 0) return;
        if (el.closest(".is-hidden, [hidden]")) return;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return;
        out.n += 1;
        const named = (el.getAttribute("aria-label") || "").trim()
          || (el.getAttribute("title") || "").trim()
          || (el.textContent || "").trim()
          || (el.labels && el.labels.length ? el.labels[0].textContent.trim() : "");
        if (!named) out.bad.push(el.tagName.toLowerCase() + (el.id ? "#" + el.id : ""));
      });
      return out;
    });
    namedTotal += res.n;
    if (res.bad.length) unnamed.push(hash + ": " + [...new Set(res.bad)].join(", "));
  }
  check("everything you can touch has a name a screen reader can read",
    unnamed.length === 0, unnamed.join(" / ") || `${namedTotal} 個`);

  // 使いかたが 画面に 書いて ある（読み上げの 人が 最初の 画面で 見つけられる）
  await kp.goto(BASE + "#/", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  check("the top screen says how to use it without sight",
    (await kp.locator(".pick-help").count()) === 1);
  const helpText = await kp.locator(".pick-help").textContent();
  check("the help names the keys", /矢印|エンター/.test(helpText), helpText.slice(0, 60));
  // 読み上げを どこから 始めるのかが 書いて ある（サイトが 喋る わけでは ない）
  check("the help says where the reading aloud comes from",
    /TalkBack/.test(helpText) && /VoiceOver/.test(helpText), helpText.slice(0, 80));
  // 4つ ぜんぶに ふれて いる（さんすうだけ 抜けて いた）
  check("the help covers all four things",
    ["算数", "将棋", "空", "遊び"].every(w => helpText.includes(w)));

  // 日記アプリ（Android だけ）への 導線が 1 本、Play ストアへ 別タブで 出る
  const diary = kp.locator("#view-pick a.pick-adult-link");
  check("the top screen has one link to the diary app", (await diary.count()) === 1);
  check("the diary link goes to its Google Play page",
    (await diary.getAttribute("href")) === "https://play.google.com/store/apps/details?id=com.diary.daily",
    await diary.getAttribute("href"));
  check("the diary link opens in a new tab without handing over this page",
    (await diary.getAttribute("target")) === "_blank" && /noopener/.test(await diary.getAttribute("rel") || ""));
  const diaryText = await diary.textContent();
  const walk = kp.locator("#view-pick a.pick-walk");
  check("the top screen links to the walk around the city, in a new tab",
    (await walk.getAttribute("href")) === "https://yasumorishima.github.io/plateau-3d/walk.html"
    && (await walk.getAttribute("target")) === "_blank" && /noopener/.test(await walk.getAttribute("rel") || ""));
  // アクセス解析は 本番の ホストだけ。CI の ホストでは Google へ 1 本も 出さない
  const gaHits = [];
  kp.on("request", r => { if (/googletagmanager|google-analytics/.test(r.url())) gaHits.push(r.url()); });
  await kp.goto(BASE + "#/support", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await kp.goto(BASE + "#/sky", { waitUntil: "domcontentloaded" });
  await kp.goto(BASE + "#/support", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  check("no analytics request leaves a non-production host", gaHits.length === 0, gaHits.slice(0, 2).join(" "));
  check("nothing named gtag is set up off production",
    await kp.evaluate(() => typeof window.gtag === "undefined" && !document.querySelector('script[src*="googletagmanager"]')));
  const gaBtn = kp.locator("#ga-toggle");
  const gaBefore = await gaBtn.textContent();
  await gaBtn.click();
  const gaAfter = await gaBtn.textContent();
  const gaStored = await kp.evaluate(() => localStorage.getItem("analytics-optout"));
  check("the support page can stop analytics on this device",
    gaBefore !== gaAfter && gaStored === "true" && (await gaBtn.getAttribute("aria-pressed")) === "true",
    `${gaBefore} -> ${gaAfter} / ${gaStored}`);
  await kp.reload({ waitUntil: "domcontentloaded" });
  await kp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  check("the stop is remembered after reload", (await gaBtn.getAttribute("aria-pressed")) === "true");
  await gaBtn.click();
  check("analytics can be turned back on",
    (await kp.evaluate(() => localStorage.getItem("analytics-optout"))) === null
    && (await gaBtn.getAttribute("aria-pressed")) === "false");
  await kp.goto(BASE + "#/", { waitUntil: "domcontentloaded" });
  await kp.waitForSelector("body[data-ready='1']", { timeout: 30000 });

  check("the diary link says it is only for Android", /Android\s*(only|のみ)/.test(diaryText), diaryText);
  // カードの 中や 上に 出さない（見た目の 位置で 測る）
  const lastCard = await kp.locator("#view-pick .pick-card").last().boundingBox();
  const diaryBox = await diary.boundingBox();
  check("the diary link sits below the cards, not among them",
    !!lastCard && !!diaryBox && diaryBox.y >= lastCard.y + lastCard.height,
    JSON.stringify({ card: lastCard, link: diaryBox }));

  await kid.context.close();
}

// ---- 14. ことば ------------------------------------------------------------

{
  const en = await newPage(430, 940, { lang: "en", timezoneId: "Asia/Tokyo" });
  const ep = en.page;

  // 画面ごとに 日本語の のこりを 総なめする（出しわすれは ここで 落ちる）
  for (const [name, hash] of [["choosing", "#/"], ["drill", "#/drill"], ["records", "#/kiroku"],
    ["shogi", "#/shogi"], ["chess", "#/chess"], ["sky", "#/sky"], ["play", "#/asobi"], ["moles", "#/asobi/mogura"],
    ["words", "#/asobi/kotoba"], ["drawing", "#/asobi/oekaki"], ["3D shapes", "#/rittai"], ["programming", "#/program"], ["the robot vacuum", "#/program/robot"], ["making your own", "#/program/free"], ["baseball", "#/program/yakyu"], ["contraptions", "#/program/craft"], ["support", "#/support"]]) {
    await ep.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await ep.reload({ waitUntil: "domcontentloaded" });
    await ep.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    await ep.waitForTimeout(200);
    const left = await japaneseLeftovers(ep);
    check(`nothing is left in Japanese on the ${name} screen in English`,
      left.length === 0, left.slice(0, 6).join(" | "));
  }

  // しょうぎは 対局を 始めて からが 本番（盤の まわりの 文言）
  await ep.goto(BASE + "#/shogi", { waitUntil: "domcontentloaded" });
  await ep.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await ep.click("#shogi-start");
  await ep.waitForSelector("#shogi-play:not(.is-hidden)", { timeout: 15000 });
  await ep.waitForTimeout(300);
  const playing = await japaneseLeftovers(ep);
  check("nothing is left in Japanese once a game is on",
    playing.length === 0, playing.slice(0, 6).join(" | "));

  await ep.goto(BASE + "#/chess", { waitUntil: "domcontentloaded" });
  await ep.click("#chess-start");
  await ep.click('.csq[data-sq="57"]');
  const chessLeft = await japaneseLeftovers(ep);
  check("nothing is left in Japanese once a chess game is on", chessLeft.length === 0, chessLeft.slice(0, 6).join(" | "));

  // ことばを 変えると その場で 書き直る
  await ep.goto(BASE + "#/sky", { waitUntil: "domcontentloaded" });
  await ep.waitForSelector("#sky-canvas");
  await ep.selectOption("#sky-place", "yokohama");
  await ep.fill("#sky-date", "2026-08-19T21:00");
  await ep.dispatchEvent("#sky-date", "change");
  await ep.click("#sky-reset");
  await ep.waitForTimeout(200);
  const whenEn = (await ep.locator("#sky-when").textContent()).trim();
  const whereEn = (await ep.locator("#sky-where").textContent()).trim();
  check("the clock reads in English", /2026-08-19/.test(whenEn) && !/[\u3040-\u30FF]/.test(whenEn), whenEn);
  check("the way you are facing reads in English",
    whereEn === "Yokohama · looking S", whereEn);

  // 星の 名前も 英語（同梱データは 日本語名しか 持って いないので、対応表が きいて いるか）
  await ep.evaluate(() => window.scrollTo(0, 0));
  await ep.waitForTimeout(60);
  const skyBox = await ep.locator("#sky-canvas").boundingBox();
  const spotEn = await ep.evaluate(() => {
    const c = document.getElementById("sky-canvas");
    const ratio = c.width / c.clientWidth;
    const top = Math.round(70 * ratio), bottom = Math.round(c.clientHeight * 0.70 * ratio);
    const d = c.getContext("2d").getImageData(0, top, c.width, bottom - top).data;
    let best = -1, bx = 0, by = 0;
    for (let i = 0; i < d.length; i += 4) {
      const lum = d[i] + d[i + 1] + d[i + 2];
      if (lum > best) { best = lum; bx = (i / 4) % c.width; by = top + Math.floor((i / 4) / c.width); }
    }
    return { x: bx / ratio, y: by / ratio };
  });
  await ep.mouse.click(skyBox.x + spotEn.x, skyBox.y + spotEn.y);
  await ep.waitForSelector("#sky-tip:not(.is-hidden)", { timeout: 5000 }).catch(() => {});
  const tipEn = (await ep.locator("#sky-tip").textContent()).trim();
  // 最輝点は 星とは かぎらない（月や 惑星の ことも ある）ので、
  // 「英語で 名前と 数が 出る」ところまでを 見る
  check("what you press is named in English",
    /[A-Za-z]{3}/.test(tipEn) && /[0-9]/.test(tipEn)
    && !/[\u3040-\u30FF]/.test(tipEn), tipEn);

  // 日本語へ 切り替えると その場で 書き直り、読み込み直しても のこる
  await tool(ep, "#lang-select", "ja");
  await ep.waitForFunction(() => document.documentElement.lang === "ja", null, { timeout: 5000 });
  // 🔴 ここは「ことばの 印が 変わってから 200ms」で 待って いたので、走る 機械が
  //   こんで いると 書き直る 前に 読んで しまう（2026-09-20 に CI で 1 度 落ちた。
  //   手元では 10 回 くりかえしても 再現しなかった＝原因は 掴めて いないが、
  //   **時間の 見こみを 置くのを やめる**）。
  //   ⚠️ 待って から 同じ ことを 調べる ので、待ちきれなかった ときも
  //   例外に せず 先へ 進めて、**実際の 文字を 添えて 落とす**
  await ep.waitForFunction(
    () => /[南北東西]/.test((document.getElementById("sky-where") || {}).textContent || ""),
    null, { timeout: 5000 }).catch(() => {});
  const whereJa = (await ep.locator("#sky-where").textContent()).trim();
  check("switching to Japanese rewrites the screen at once", whereJa.includes("南"), whereJa);
  // ことばを 変えただけで、えらんだ 日時が「いま」へ 戻っては いけない
  const whenJa = (await ep.locator("#sky-when").textContent()).trim();
  check("the moment you picked survives a language change",
    whenJa.includes("2026年8月19日"), whenJa);
  check("the star name follows the language", await ep.evaluate(() => {
    const tip = document.getElementById("sky-tip");
    return tip.classList.contains("is-hidden") || /[\u3040-\u30FF]/.test(tip.textContent);
  }));

  await ep.reload({ waitUntil: "domcontentloaded" });
  await ep.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  check("the chosen language survives a reload",
    (await ep.evaluate(() => document.documentElement.lang)) === "ja");
  check("the language box shows the chosen one",
    (await ep.locator("#lang-select").inputValue()) === "ja");

  // ことばは 2 つ、どの 画面からでも 選べる
  check("both languages are offered", (await ep.locator("#lang-select option").count()) === 2);
  for (const hash of ["#/", "#/drill", "#/kiroku", "#/shogi", "#/chess", "#/sky", "#/asobi", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/support"]) {
    await ep.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await ep.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    // スマホの 幅と、掃除ロボット・野球ロボットでは「⋯」の 中。1 回 押せば 出る
    if (["#/program/robot", "#/program/yakyu", "#/program/craft"].includes(hash)) {
      check(`the language box is folded away on ${hash}`, !(await ep.locator("#lang-select").isVisible()));
    }
    if (await ep.locator("#tools-toggle").isVisible()) await ep.locator("#tools-toggle").click();
    if (!(await ep.locator("#lang-select").isVisible())) {
      check(`the language box is on ${hash}`, false);
    }
  }
  check("the language box is on every screen", true);

  await en.context.close();
}

// ---- 行あたまに 来ては いけない 字（2026-09-21） -------------------------
//
// user「以下からについては、境目が分かるようにしてほしい／くっつきすぎ」の
// 直しの ついでに 実寸を 見たら、説明が「しょうじ / ょうを」と 割れて いた。
// 🔴 目で 見つけるのを やめて、**描いた あとの 行を 機械で 掃く**。
//    文字を 1 つずつ Range で 囲んで 上の 位置を 見て、行が 変わった ところの
//    先頭が 小書きの かな・長音・句読点・とじかっこ なら 落とす。
//
// ⚠️ ここで 分かった こと＝**散文に `word-break: keep-all` を かけては いけない**。
//    入らない ときの 逃げ道（`overflow-wrap: break-word`）が **行あたまの きまりを
//    無視して どこでも 割る**ので かえって 増える（390px で 0 件 → 2 件に なった）。
//    短い 名まえ（単元名・カードの 見出し）には keep-all、散文には `line-break: strict` だけ。

async function lineStarts(width) {
  const one = await newPage(width, 844);
  const out = [];
  for (const hash of ["#/", "#/drill", "#/shogi", "#/chess", "#/asobi", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/support"]) {
    await one.page.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await one.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    if (hash === "#/drill" && (await one.page.locator("#who-input").count())) {
      await one.page.fill("#who-input", "ゆうた");
      await one.page.click("#who-add");
      await one.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
    }
    const bad = await one.page.evaluate(() => {
      const NG = "ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー、。，．・」』）〕｝】〉》！？";
      const found = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walk.nextNode())) {
        const text = node.nodeValue;
        if (!text || text.trim().length < 4) continue;
        const el = node.parentElement;
        if (!el || !el.getClientRects().length) continue;
        const r = document.createRange();
        let lastTop = null;
        for (let i = 0; i < text.length; i += 1) {
          r.setStart(node, i); r.setEnd(node, i + 1);
          const box = r.getBoundingClientRect();
          if (!box.height) continue;
          const top = Math.round(box.top);
          if (lastTop !== null && top > lastTop + 2 && NG.indexOf(text[i]) >= 0) {
            // ⚠️ どの 文か まで 出す。要素の 名前だけだと 走る 機械が ちがった とき
            //    （フォントが ちがって 別の ところが 割れた とき）に 追えない
            found.push((el.id || el.className || el.tagName) + " 「" + text[i] + "」 " +
              text.trim().slice(0, 24));
          }
          lastTop = top;
        }
      }
      return found;
    });
    bad.forEach(b => out.push(hash + " " + b));
  }
  await one.context.close();
  return out;
}

for (const width of [320, 390]) {
  const bad = await lineStarts(width);
  check(`no line begins with a character that may not start one (${width}px)`,
    bad.length === 0, bad.slice(0, 3).join(" | "));
}

// 短い 名まえは **ことばの 切れ目でだけ** 折る（「くり上がりの た / しざん」を 防ぐ）。
// ⚠️ これは **きまりが 当たって いるか**を 見る 検査で、**折れた 結果**は 見て いない。
//    結果で 見ようと すると「とけい /（なんじ・…」の ように 句読点や かっこでの
//    正しい 折り返しまで 拾って しまう（2026-09-21 に 測って 確かめた）ので、
//    ここは 機構の 確認に とどめる。行あたまの きまりの ほうは 上で 結果を 見て いる。
{
  const rules = await newPage(390, 844);
  await rules.page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await rules.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await rules.page.fill("#who-input", "ゆうた");
  await rules.page.click("#who-add");
  await rules.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
  const applied = await rules.page.evaluate(() => {
    const want = [".unit-name", ".challenge-line"];
    return want.map(sel => {
      const el = document.querySelector(sel);
      return sel + "=" + (el ? getComputedStyle(el).wordBreak : "なし");
    });
  });
  check("short names are set to break only between words",
    applied.every(a => a.endsWith("=auto-phrase")), applied.join(" "));
  await rules.context.close();
}

// ---- 画面に 絵文字を 出さない（2026-09-20） ------------------------------
//
// 🔴 実測＝画面に 出して いた 絵文字 23 文字を この 走行機で 1 文字ずつ 描き、
//    「形の 無い 文字（U+FFFF）と 同じ 絵に なるか」で 調べたら
//    **🐻 🐰 🐶 🦊 🐼 🐸 🐧 🏆 🎉 💪 🤝 の 11 文字が 豆腐**だった。
//    絵文字の フォントを 持たない 端末では なまえの となりの かおが □ に なる。
//    ⇒ すべて 自前の SVG へ（`src/faces.js`）。
//    ★ ♪ ✦ ✕ × □ は ふつうの 記号で どこでも 出るので 対象に しない。

{
  const noEmoji = await newPage(420, 900);
  await noEmoji.page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await noEmoji.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await noEmoji.page.fill("#who-input", "ゆうた");
  await noEmoji.page.click("#who-add");
  await noEmoji.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });

  const seen = [];
  for (const hash of ["#/", "#/drill", "#/shogi", "#/chess", "#/asobi", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/kiroku", "#/shoujou"]) {
    await noEmoji.page.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await noEmoji.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    const found = await noEmoji.page.evaluate(() => {
      // 絵の 文字（フォントが 要る もの）だけを 見る。★ ♪ ✦ ✕ は この 範囲に 入らない
      const pict = /[\u{1F300}-\u{1FAFF}\u{1F004}-\u{1F0CF}\u{2694}-\u{2697}]/u;
      const out = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walk.nextNode())) {
        const m = node.nodeValue.match(pict);
        if (!m) continue;
        const el = node.parentElement;
        if (!el || !el.getClientRects().length) continue;   // 出て いない ものは 見ない
        out.push(m[0] + " @" + (el.id || el.className || el.tagName));
      }
      return out;
    });
    if (found.length) seen.push(hash + ": " + found.slice(0, 3).join(" "));
  }
  check("no picture-character is put on the screen where a font might not have it",
    seen.length === 0, seen.slice(0, 3).join(" | "));

  // かおは SVG で 出て いる（テキストでは ない）
  await noEmoji.page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await noEmoji.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
  const drawn = await noEmoji.page.evaluate(() => ({
    かお: document.querySelectorAll("#who-face svg").length,
    えらべる: document.querySelectorAll(".face").length,
  }));
  check("the face next to the name is drawn, not typed",
    drawn.かお === 1, `svg ${drawn.かお} 個`);
  await noEmoji.context.close();
}

// 絵文字で 保存して あった 古い なまえも そのまま 開ける（読みかえる）
{
  const old = await newPage(420, 900);
  await old.context.addInitScript(() => {
    try {
      localStorage.setItem("drill.records.v1", JSON.stringify({
        profiles: [{ id: "p1", name: "むかし", face: "🐻", grade: 1, stars: 3, days: [], units: {} }],
        current: "p1",
      }));
    } catch (error) { /* 使えない 端末も ある */ }
  });
  await old.page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await old.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const got = await old.page.evaluate(() => ({
    名: (document.getElementById("who-name") || {}).textContent || "",
    絵: document.querySelectorAll("#who-face svg").length,
    字: (document.getElementById("who-face") || {}).textContent || "",
  }));
  check("a name saved back when the face was a picture-character still opens",
    got.名.indexOf("むかし") >= 0, got.名);
  check("and its face is drawn now instead of typed",
    got.絵 === 1 && got.字.trim() === "", `svg ${got.絵} / 字 "${got.字.trim()}"`);
  await old.context.close();
}

// ---- ふりがな（漢字かな交じり文に ルビ） ----------------------------------
//
// 持ち主の 指示「ひらがなすぎて逆にみづらい。漢字で書いて、ルビにすれば？」。
// 辞書の 読みぬけは tests/ruby.test.mjs が 見る。ここは **画面に 出た 漢字の すべてに
// 読みが 見えて いるか**（ルビを 通さない 出しかたを した 所が 無いか）を 見る。

{
  const rb = await newPage(390, 844);
  const rp = rb.page;
  await rp.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await rp.fill("#who-input", "ゆうた");
  await rp.click("#who-add");
  await rp.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });

  const look = () => rp.evaluate(() => {
    // 盤と 棋譜の 字・絵としての 王・ボタンの 絵は 文では ない。<option> には <ruby> を 置けない
    const SKIP = "#shogi-board, .hand-row, .board-files, .board-ranks, #shogi-kifu-list, .pick-koma, .ruby-btn, select, script, style";
    const out = { bare: [], marks: [], shown: 0 };
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode())) {
      const el = node.parentElement;
      if (!el || !el.getClientRects().length || el.closest(SKIP)) continue;
      if (/[《》｜]/.test(node.nodeValue)) out.marks.push(node.nodeValue.trim().slice(0, 20));
      if (!/[一-龥々]/.test(node.nodeValue)) continue;
      // ブロックの 字は SVG なので <ruby> を 置けない。読みは 同じ 所に 別の 字（.pg-yomi）で 置く
      if (el.closest("svg")) {
        const n = el.parentNode.querySelectorAll(":scope > .pg-yomi").length;
        if (n > 0 && [...el.parentNode.querySelectorAll(":scope > .pg-yomi")].every(y => /^[ぁ-ん]+$/.test(y.textContent))) out.shown += 1;
        else out.bare.push("svg " + node.nodeValue.trim().slice(0, 20));
        continue;
      }
      const rt = el.tagName === "RUBY" ? el.querySelector("rt") : null;
      const yomi = rt ? getComputedStyle(rt, "::before").content : "";
      if (rt && /[ぁ-ん]/.test(yomi) && rt.getBoundingClientRect().height > 0) out.shown += 1;
      else out.bare.push(node.nodeValue.trim().slice(0, 20));
    }
    return out;
  });

  const bare = [];
  const marks = [];
  const few = [];
  const see = async name => {
    const got = await look();
    if (got.bare.length) bare.push(name + ": " + got.bare.slice(0, 3).join(" / "));
    if (got.marks.length) marks.push(name + ": " + got.marks.slice(0, 3).join(" / "));
    if (got.shown === 0) few.push(name);
  };
  for (const hash of ["#/", "#/drill", "#/shogi", "#/chess", "#/sky", "#/asobi", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/kiroku", "#/shoujou", "#/support"]) {
    await rp.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    await rp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    await rp.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
    await see(hash);
  }
  await rp.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  for (const cat of ["calc", "word"]) {
    for (let g = 1; g <= 6; g += 1) {
      await rp.click(`.cat-tab[data-cat="${cat}"]`);
      await rp.click(`.grade-tab[data-grade="${g}"]`);
      await see(`${cat} ${g}年`);
      await rp.locator(".unit-card").last().click();
      await rp.waitForSelector("#view-quiz:not(.is-hidden)", { timeout: 30000 });
      if (await rp.locator("#quiz-keypad").isVisible()) await rp.click(".pad-ok");
      await see(`${cat} ${g}年の問題`);
      await rp.click("#quiz-quit");
    }
  }
  // 押したあとに だけ 出る 文も 見る（チャレンジの さいちゅう・しょうじょう・将棋の ヒント）
  await rp.click('[data-challenge="month"]');
  await rp.waitForSelector('[data-challenge="stop"]', { timeout: 30000 });
  await see("30日チャレンジ中");
  check("the challenge under way is named, with readings",
    (await rp.locator(".challenge-title").textContent()) === "30日チャレンジ"
      && (await rp.locator(".challenge-title rt").count()) > 0,
    await rp.locator(".challenge-title").textContent());
  await rp.goto(`${BASE}#/shoujou`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("#view-award:not(.is-hidden)", { timeout: 30000 });
  await see("30日の賞状");
  await rp.goto(`${BASE}#/shogi`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("#shogi-setup:not(.is-hidden)", { timeout: 30000 });
  await rp.click("#shogi-start");
  await rp.waitForSelector("#shogi-play:not(.is-hidden)", { timeout: 30000 });
  await see("将棋の対局");
  await rp.click("#shogi-hint");
  await rp.waitForFunction(() => document.getElementById("shogi-help").textContent.includes("どうかな"), null, { timeout: 30000 });
  await see("将棋のヒント");
  await rp.goto(`${BASE}#/chess`, { waitUntil: "domcontentloaded" });
  await rp.click("#chess-start");
  await rp.waitForSelector(".csq");
  await rp.click('.csq[data-sq="57"]');
  await see("チェスの対局");
  await rp.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });

  // 夏休みの ほうは 8月の 時計で 始める（将棋の 考える 時間に ひびくので、別の 画面で）
  const summer = await newPage(390, 844, { timezoneId: "Asia/Tokyo" });
  await summer.context.clock.setFixedTime(new Date("2026-08-01T03:00:00Z"));
  await openDrill(summer.page);
  await summer.page.fill("#who-input", "なつ");
  await summer.page.click("#who-add");
  await summer.page.click('[data-challenge="summer"]');
  await summer.page.waitForSelector('[data-challenge="stop"]', { timeout: 30000 });
  const summerTitle = summer.page.locator(".challenge-title");
  check("the summer challenge under way is named, with readings",
    (await summerTitle.textContent()) === "夏休みチャレンジ" && (await summerTitle.locator("rt").count()) > 0,
    await summerTitle.textContent());
  await summer.context.close();

  check("every kanji on the screen carries its reading", bare.length === 0, bare.slice(0, 4).join(" | "));
  check("the way readings are written in the dictionary never shows", marks.length === 0, marks.slice(0, 4).join(" | "));
  check("readings are shown on every screen", few.length === 0, few.join(" "));

  // 読みは 字としては 入れない（読み上げが 2 回 読まない・写した 文に 混ざらない）
  check("the reading is not mixed into the text itself",
    (await rp.locator('.cat-tab[data-cat="calc"]').textContent()) === "計算");
  check("a screen reader is not given the reading twice",
    await rp.evaluate(() => [...document.querySelectorAll("rt")].every(r => r.getAttribute("aria-hidden") === "true")));

  // いちばん せまい 端末で、ふりがな付きの 名前が カードから はみ出さないか
  await rp.setViewportSize({ width: 320, height: 700 });
  const spill = [];
  const inCard = async (card, text, name) => {
    const n = await rp.evaluate(([c, t]) => [...document.querySelectorAll(c)].flatMap(box => {
      const edge = box.getBoundingClientRect();
      return [...box.querySelectorAll(t)].filter(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        return r.left < edge.left - 0.5 || r.right > edge.right + 0.5;
      }).map(el => el.textContent.trim());
    }), [card, text]);
    if (n.length) spill.push(name + ": " + n.join(" / "));
    const over = await rp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 0) spill.push(name + ": 横 " + over + "px");
  };
  for (const cat of ["calc", "word"]) {
    for (let g = 1; g <= 6; g += 1) {
      await rp.click(`.cat-tab[data-cat="${cat}"]`);
      await rp.click(`.grade-tab[data-grade="${g}"]`);
      await inCard(".unit-card", ".unit-name", `${cat} ${g}年`);
    }
  }
  await rp.goto(`${BASE}#/`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("#view-pick:not(.is-hidden)", { timeout: 30000 });
  await inCard("#view-pick .pick-card", ".pick-name, .pick-note", "トップ");
  check("names with readings stay inside their cards at 320px", spill.length === 0, spill.slice(0, 4).join(" | "));
  await rp.setViewportSize({ width: 390, height: 844 });
  await rp.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await rp.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });

  await tool(rp, "#ruby-toggle");
  const off = await look();
  check("the readings can be turned off", off.shown === 0 && off.bare.length > 0, `${off.shown} / ${off.bare.length}`);
  await rp.reload({ waitUntil: "domcontentloaded" });
  await rp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  check("turning the readings off survives a reload",
    (await look()).shown === 0 && (await rp.getAttribute("#ruby-toggle", "aria-pressed")) === "false");
  await tool(rp, "#ruby-toggle");
  check("and they come back", (await look()).shown > 0);
  await tool(rp, "#lang-select", "en");
  await rp.click("#tools-toggle"); // たたんだ ままだと、いつでも「無い」に 見える
  check("the English screen has no reading button and no readings",
    (await rp.locator("#lang-select").isVisible()) && !(await rp.locator("#ruby-toggle").isVisible()) && (await look()).shown === 0);
  await rb.context.close();
}

// 配備の 直後は、sw.js が 前の index.html と 新しい index.js を 組に して 出す ことが ある。
// 新しい ボタンが 無い 画面でも 動きだすか
{
  const old = await newPage(390, 844);
  // 起動する 前（DOMContentLoaded より 先）に ボタンを 抜く。route で HTML を 差しかえると、
  // Chromium が ローカルの replica への 通信を 止めて しまい、別の わけで 動かない
  await old.page.addInitScript(() => {
    new MutationObserver(() => document.getElementById("ruby-toggle")?.remove())
      .observe(document, { childList: true, subtree: true });
  });
  await old.page.goto(BASE, { waitUntil: "domcontentloaded" });
  const ready = await old.page.waitForSelector("body[data-ready='1']", { timeout: 15000 }).then(() => true, () => false);
  check("the new script still starts on the page from before the reading button",
    ready && (await old.page.locator("#ruby-toggle").count()) === 0);
  await old.context.close();
}

// よそで 作られた 記録を 読みこんでも、画面の HTML に ならないか
{
  const im = await newPage(390, 844);
  await im.page.goto(`${BASE}#/kiroku`, { waitUntil: "domcontentloaded" });
  await im.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const bad = '"><img class="injected" src="x">';
  await im.page.setInputFiles("#kiroku-file", {
    name: "kiroku.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ current: "p1", profiles: [
      { id: "p1", name: "ゆうた", stars: 3, days: [], units: { "g1-add": { tried: bad, right: 8, last: 80, best: bad } } },
      { id: "p2" + bad, name: bad, units: {} },
    ] })),
  });
  await im.page.waitForFunction(() => document.querySelectorAll(".person").length === 2, null, { timeout: 30000 });
  check("a record file made elsewhere cannot put tags on the page",
    (await im.page.locator(".injected").count()) === 0 && (await im.page.locator(".kiroku-table tbody tr").count()) === 1);
  await im.context.close();
}

// ---- トップが スマホの 1 画面に 入るか（2026-09-20） ----------------------
//
// 🔴 実測で 見つけた 穴＝**スマホでは「あそび」が どの 機種でも 1 画面目に
//    1 ピクセルも 出て いなかった**（360x640 / 390x844 / 412x915 とも
//    上から 1092〜1106px ＝ 2 回 スクロールしないと 届かない）。
//    このサイトで **文字が 読めない 子が 使えるのは「あそび」だけ**なので、
//    唯一の 入り口が 3 さいには できない 操作の 向こうに あった。

async function topOn(width, height) {
  const one = await newPage(width, height);
  await one.page.goto(BASE, { waitUntil: "domcontentloaded" });
  await one.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const got = await one.page.evaluate(vh => {
    const cards = [...document.querySelectorAll("#view-pick .pick-card")];
    const rows = new Map();
    cards.forEach(c => {
      const top = Math.round(c.getBoundingClientRect().top);
      const name = c.querySelector(".pick-name").getBoundingClientRect();
      (rows.get(top) || rows.set(top, []).get(top)).push(Math.round(name.bottom));
    });
    return {
      枚数: cards.length,
      列: new Set(cards.map(c => Math.round(c.getBoundingClientRect().left))).size,
      // 1 画面目に どれだけ 見えて いるか（いちばん 下の カードで 見る）
      見え: cards.map(c => {
        const r = c.getBoundingClientRect();
        return Math.round(Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / r.height * 100);
      }),
      // となりの カードと 名前の 高さが そろって いるか
      ずれ: Math.max(...[...rows.values()].map(v => Math.max(...v) - Math.min(...v))),
      // 押す 所は カード 全体（中の ボタンは 2026-12-28 に やめた）
      押す所: Math.min(...cards.map(c => Math.round(Math.min(c.getBoundingClientRect().height, c.getBoundingClientRect().width)))),
      あふれ: document.documentElement.scrollWidth - window.innerWidth,
    };
  }, height);
  await one.context.close();
  return got;
}

const phone = await topOn(390, 844);
check("all six things to do fit on one phone screen",
  phone.枚数 === 6 && phone.見え.every(v => v === 100), phone.見え.join("/") + "%");
check("the cards are laid out two by two",
  phone.列 === 2, `${phone.列} 列`);
check("the names line up with the one next to them",
  phone.ずれ === 0, `${phone.ずれ}px`);
check("even on a phone every card is big enough to tap",
  phone.押す所 >= 100, `${phone.押す所}px`);
for (const [w, h, rows] of [[820, 1106, 2], [1180, 820, 3]]) {
  const tablet = await topOn(w, h);
  check(`all six fit on a ${w}x${h} tablet`, tablet.見え.every(v => v === 100) && tablet.列 === rows && tablet.ずれ === 0 && tablet.あふれ <= 0, JSON.stringify(tablet));
}

// 絵と 遊ぶ 所を 大きく、よけいな ものは 出さない（持ち主の 決まり。2026-12-28）
{
  const one = await newPage(390, 740), sp = one.page;
  await openDrill(sp);
  check("before you have a name the strip for changing people stays away", !(await sp.locator(".drill-top").isVisible()));
  const gap = await sp.evaluate(() => document.getElementById("who-add").getBoundingClientRect().top - document.getElementById("who-input").getBoundingClientRect().bottom);
  check("the start button does not touch the name box", gap >= 12, `${gap}px`);
  await sp.goto(`${BASE}#/kiroku`);
  await sp.waitForSelector("#view-kiroku:not(.is-hidden)");
  check("with no records there is nothing to save, but you can still load",
    !(await sp.locator("#kiroku-export").isVisible()) && (await sp.locator("#kiroku-import").isVisible()));
  await sp.goto(`${BASE}#/shoujou`);
  await sp.waitForSelector("#view-award:not(.is-hidden)");
  check("with no award there is nothing to print", !(await sp.locator("#award-print").isVisible()));
  await openDrill(sp);
  await sp.fill("#who-input", "はる");
  await sp.click("#who-add");
  await sp.locator(".unit-card").first().click();
  await sp.waitForSelector("#view-quiz:not(.is-hidden)");
  const ok = await sp.evaluate(() => Math.round(document.querySelector(".pad-ok").getBoundingClientRect().bottom));
  check("a phone shows the question and the answer button at once", ok <= 740, `${ok}px`);
  const lit = await sp.evaluate(() => {
    const lum = c => c.map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const rgb = text => [...text.matchAll(/rgba?\(([^)]+)\)/g)].map(m => m[1].split(",").slice(0, 3).map(Number));
    const back = rgb(getComputedStyle(document.querySelector(".pick-sky")).backgroundImage).map(lum);
    return Math.min(...[".pick-name", ".pick-note"].flatMap(q => back.map(b => (lum(rgb(getComputedStyle(document.querySelector(".pick-sky " + q)).color)[0]) + 0.05) / (b + 0.05))));
  });
  check("the words on the sky card can be read on every shade behind them", lit >= 4.5, lit.toFixed(1));
  await one.context.close();

  const wide = await newPage(1180, 820), wp = wide.page;
  await openDrill(wp);
  await wp.fill("#who-input", "はる");
  await wp.click("#who-add");
  await wp.locator(".unit-card").first().click();
  await wp.waitForSelector("#view-quiz:not(.is-hidden)");
  const low = await wp.evaluate(() => Math.round(document.querySelector(".pad-ok").getBoundingClientRect().bottom));
  check("a tablet on its side shows them at once too", low <= 820, `${low}px`);
  // 答え合わせで 数字の ボタンが 動かない（続けて 押す 指が ずれる）
  const padAt = () => wp.evaluate(() => document.querySelector(".pad").getBoundingClientRect().top + scrollY);
  await wp.setViewportSize({ width: 768, height: 1024 });
  const padBefore = await padAt();
  await wp.click('.pad[data-pad="1"]');
  await wp.click(".pad-ok");
  await wp.waitForFunction(() => document.getElementById("quiz-feedback").textContent !== "");
  const padAfter = await wp.evaluate(() => { const w = document.getElementById("quiz-why"); w.classList.add("is-hidden"); return document.querySelector(".pad").getBoundingClientRect().top + scrollY; });
  check("the number keys stay put when the answer is marked", Math.abs(padAfter - padBefore) < 1, `${padBefore} -> ${padAfter}`);
  // 将棋: 盤も ボタンも 送らずに 見える（横は 左に 盤、右に ボタン）
  const cut = [];
  for (const [w, h] of [[1024, 768], [1180, 820], [768, 1024], [820, 1106]]) {
    await wp.setViewportSize({ width: w, height: h });
    await wp.goto(`${BASE}#/shogi`);
    if (await wp.locator("#shogi-start").isVisible()) await wp.click("#shogi-start");
    await wp.waitForSelector("#shogi-play:not(.is-hidden)");
    await wp.waitForTimeout(200);
    const low = await wp.evaluate(() => Math.round(Math.max(...["shogi-board", "shogi-resign"].map(id => document.getElementById(id).getBoundingClientRect().bottom))));
    if (low > h) cut.push(`${w}x${h}: ${low}px`);
  }
  check("on a tablet the whole shogi board and its buttons are in sight", cut.length === 0, cut.join(" / "));
  const cut2 = [];
  for (const [w, h] of [[1024, 768], [1180, 820], [768, 1024], [820, 1106]]) {
    await wp.setViewportSize({ width: w, height: h });
    await wp.goto(`${BASE}#/chess`);
    if (await wp.locator("#chess-start").isVisible().catch(() => false) || !(await wp.locator("#chess-board").count())) await wp.click("#chess-start");
    await wp.waitForSelector("#chess-board");
    await wp.waitForTimeout(200);
    const low = await wp.evaluate(() => Math.round(Math.max(...["chess-board", "chess-resign"].map(id => document.getElementById(id).getBoundingClientRect().bottom))));
    if (low > h) cut2.push(`${w}x${h}: ${low}px`);
  }
  check("on a tablet the whole chess board and its buttons are in sight", cut2.length === 0, cut2.join(" / "));
  await wp.goto(`${BASE}#/kiroku`);
  await wp.waitForSelector(".person-use");
  check("the records show your face, not its code name",
    (await wp.locator(".person-use svg").count()) === 1 && !(await wp.locator(".person-use").textContent()).includes("bear"));
  await wide.context.close();

  const tab = await newPage(820, 1106), tp = tab.page;
  await tp.goto(BASE);
  await tp.waitForSelector("body[data-ready='1']");
  const extra = () => tp.evaluate(() => [".site-footer", ".season-float"].map(q => getComputedStyle(document.querySelector(q)).display !== "none").join());
  check("the support link and the falling snow are on the top screen", (await extra()) === "true,true", await extra());
  const small = [];
  for (const [toy, stage] of [["mogura", ".as-holes"], ["fuusen", ".as-sky"], ["kotoba", ".as-words"], ["sakana", ".as-tank"], ["oekaki", ".as-pad"], ["oto", ".as-keys"]]) {
    await tp.goto(`${BASE}#/asobi/${toy}`);
    await tp.waitForSelector(stage);
    const box = await tp.locator(stage).boundingBox();
    const over = await tp.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    if (box.height < 1106 * 0.55 || over > 0) small.push(`${toy} ${Math.round(box.height)}px +${over}`);
    if ((await extra()) !== "false,false") small.push(`${toy} よけいな もの`);
  }
  check("every toy fills the tablet and nothing else is on the screen", small.length === 0, small.join(" / "));
  // 描いた 絵は、端末を 横に しても 残る
  await tp.goto(`${BASE}#/asobi/oekaki`);
  await tp.waitForTimeout(200);
  const pad = await tp.locator(".as-canvas").boundingBox();
  await tp.mouse.move(pad.x + 60, pad.y + 60);
  await tp.mouse.down();
  await tp.mouse.move(pad.x + 160, pad.y + pad.height - 30, { steps: 5 }); // 横に すると 見えなく なる 下の ほうまで
  await tp.mouse.up();
  const inked = () => tp.evaluate(() => { const c = document.querySelector(".as-canvas"); const from = innerHeight > innerWidth ? c.height - 60 : 0; return c.getContext("2d").getImageData(0, from, c.width, c.height - from).data.some(v => v); });
  const drew = await inked();
  await tp.setViewportSize({ width: 1180, height: 820 });
  await tp.waitForTimeout(200);
  const across = await inked();
  await tp.setViewportSize({ width: 820, height: 1106 });
  await tp.waitForTimeout(200);
  check("a drawing survives turning the tablet, and turning it back", drew && across && (await inked()));
  await tab.context.close();
}

// 立体は トップから 1 回で 入れて、来た 所へ もどる（算数ドリルの 奥に しか 入口が 無く、持ち主も 見つけられなかった。2026-12-28）
{
  const one = await newPage(390, 844), sp = one.page;
  await sp.goto(BASE, { waitUntil: "domcontentloaded" });
  await sp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await sp.locator('#view-pick a[href="#/rittai"]').click();
  await sp.waitForSelector("#view-rittai:not(.is-hidden)");
  await sp.locator("#solid-back").click();
  await sp.waitForSelector("#view-pick:not(.is-hidden)");
  await sp.evaluate(() => { location.hash = "#/drill"; });
  await sp.waitForSelector("#view-pick.is-hidden", { state: "attached" });
  await sp.evaluate(() => { location.hash = "#/rittai"; });
  await sp.waitForSelector("#view-rittai:not(.is-hidden)");
  check("the 3D shapes open from the top screen, and going back returns to where you came from", (await sp.locator("#solid-back").getAttribute("href")) === "#/drill");
  await one.context.close();
}

// 広い 画面は 3 つずつ 2 段で、名前は そろう（2026-12-28 に 2 つずつから 変えた。6 枚が 1 画面に 入る）
const wide = await topOn(1280, 900);
check("three cards side by side on a big screen, names lined up",
  wide.列 === 3 && wide.ずれ === 0, `${wide.列} 列 / ずれ ${wide.ずれ}px`);

// せまい 端末でも 横へ こぼれない（この サイトが 前から 見て いる 320px）
const tiny = await topOn(320, 568);
check("nothing spills sideways on the smallest phone",
  tiny.あふれ === 0 && phone.あふれ === 0 && wide.あふれ === 0,
  `320=${tiny.あふれ}px 390=${phone.あふれ}px 1280=${wide.あふれ}px`);

// ---- ドリルの トップは 単元が 先（2026-09-20） ---------------------------
//
// user「きょうの 1まい / タイムアタック / チャレンジ … これらは、以下より 下の 方が
// よくない？ メインは 以下なんだから」。
// 🔴 実測＝この 3 枚が 上に あると 390x844 で **単元の 一覧が 上から 889px**＝
//    1 画面目に 1 つも 出なかった（3 枚で 381px）。⇒ 単元の あとへ 移した。

{
  const drillTop = await newPage(390, 844);
  await drillTop.page.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
  await drillTop.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await drillTop.page.fill("#who-input", "ゆうた");
  await drillTop.page.click("#who-add");
  await drillTop.page.waitForSelector("#drill-main:not(.is-hidden)", { timeout: 30000 });
  // 名前を 足すと 画面が 動く ことが ある。1 画面目を 見たいので 上へ 戻す
  await drillTop.page.evaluate(() => window.scrollTo(0, 0));
  const where = await drillTop.page.evaluate(() => {
    const at = id => {
      const el = document.getElementById(id);
      return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : -1;
    };
    const names = [...document.querySelectorAll(".unit-name")];
    return {
      単元: at("unit-grid"),
      きょう: at("daily-card"),
      タイム: at("time-card"),
      画面: window.innerHeight,
      はみ出し: names.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent.trim()),
      横あふれ: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check("the list of things to practise comes before the extras",
    where.単元 < where.きょう && where.単元 < where.タイム,
    `単元 ${where.単元} / きょう ${where.きょう} / タイム ${where.タイム}`);
  check("the list of things to practise starts on the first screen",
    where.単元 < where.画面, `${where.単元}px < ${where.画面}px`);
  check("no unit name spills out of its card",
    where.はみ出し.length === 0 && where.横あふれ === 0,
    where.はみ出し.slice(0, 2).join(" / ") + ` 横 ${where.横あふれ}px`);
  await drillTop.context.close();
}

// ---- きせつ（2026-09-20） --------------------------------------------------
//
// user 指示「背景をシーズンごとに変える／もっとテンション上がるように／
// アニメーション加えるとか、子供が喜ぶつくりに」。
//
// 🔴 きせつは 端末の 時計の 月だけで 決まるので、検査は `clock.setFixedTime` で
//    4 つの 日に 置いて 見る。見るのは **4 つが たがいに ちがう** ことと
//    **色と 絵が 入れ替わる** こと（なつやすみの 検査と 同じ 流儀）。

const SEASON_DAYS = [
  ["2026-04-10", "spring"],
  ["2026-07-20", "summer"],
  ["2026-10-15", "autumn"],
  ["2026-01-20", "winter"],
];

async function seasonOn(dateKey, theme) {
  const fake = await newPage(420, 900, { timezoneId: "Asia/Tokyo" });
  await fake.context.clock.setFixedTime(new Date(`${dateKey}T03:00:00Z`));
  if (theme === "dark") {
    await fake.context.addInitScript(() => {
      try { localStorage.setItem("site.theme", "dark"); } catch (error) { /* 使えない 端末も ある */ }
    });
  }
  await fake.page.goto(BASE, { waitUntil: "domcontentloaded" });
  await fake.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const got = await fake.page.evaluate(() => {
    const root = document.documentElement;
    const float = document.getElementById("season-float");
    const scene = document.getElementById("season-scene");
    const bits = [...float.querySelectorAll(".sn-bit")];
    const sun = scene.querySelector(".sn-day");
    const moon = scene.querySelector(".sn-night");
    return {
      season: root.dataset.season,
      bg: getComputedStyle(root).getPropertyValue("--bg").trim(),
      themeColor: document.querySelector('meta[name="theme-color"]').content.trim(),
      bits: bits.length,
      // 並びは 番号から 決まる（乱数を 使わない）ので、開きなおしても 同じに なる
      layout: bits.map(b => b.getAttribute("style")).join("|"),
      art: bits.length ? bits[0].innerHTML : "",
      rise: float.dataset.rise,
      scene: scene.innerHTML,
      sceneSvgs: scene.querySelectorAll("svg").length,
      sunShown: sun ? getComputedStyle(sun).display : "missing",
      moonShown: moon ? getComputedStyle(moon).display : "missing",
      floatAria: float.getAttribute("aria-hidden"),
      sceneAria: scene.getAttribute("aria-hidden"),
      // 点々の 色は 明暗で 決め直して いる（明るい ほうが 夜でも 勝つ 事故を 防ぐ）
      dots: getComputedStyle(root).getPropertyValue("--dots").trim(),
      // 舞うものは かならず 本文の 後ろ
      floatZ: getComputedStyle(float).zIndex,
      // 🔴 ページの 横あふれでは 見ない＝`position: fixed` の 層の あふれは
      //   スクロール量に ならないので、overflow を visible に しても 数字が 動かない
      //   （2026-09-20 に 変異で 実測＝落ちない assert だった）。
      // 🔴🔴 実際の ますぶんを `getBoundingClientRect()` で 測るのも だめ＝
      //   `.sn-art` は 横に ゆれて いる ので、**測る 瞬間で 値が 変わる**。
      //   手元では 左ふち −0.1 だったのに CI では −2 に なって 落ちた（2026-09-20）。
      //   →「アニメーションを 固定時間で 測る 検査は 書かない」
      //   ⇒ 見るのは **置き場所そのもの**（`left` の %）。ゆれは その まわりの 演出で、
      //     置き場所の 式が 壊れたら（画面の 外に 置いたら）これが 落ちる
      ...(() => {
        const at = [...float.querySelectorAll(".sn-bit")]
          .map(el => parseFloat(el.style.left))
          .filter(v => Number.isFinite(v));
        return {
          onScreen: at.length > 0 && at.every(v => v >= 0 && v <= 100),
          leftMost: at.length ? Math.min(...at).toFixed(1) : "-",
          rightMost: at.length ? Math.max(...at).toFixed(1) : "-",
        };
      })(),
      // 文字が 地に 沈んで いないか（きせつ x 明暗 の 8 通りで 見る）
      readable: (() => {
        const lum = text => {
          const [r, g, b] = (text.match(/[0-9.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
          return [r, g, b]
            .map(v => v / 255)
            .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        };
        const body = getComputedStyle(document.body);
        const a = lum(body.backgroundColor);
        const b = lum(body.color);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      })(),
    };
  });
  await fake.context.close();
  return got;
}

const seasons = [];
for (const [day, name] of SEASON_DAYS) seasons.push({ name, ...(await seasonOn(day, "light")) });

check("each season the clock lands in gets its own name",
  new Set(seasons.map(s => s.season)).size === 4, seasons.map(s => s.season).join(" "));
check("the month decides which season it is",
  seasons.every(s => s.season === s.name), seasons.map(s => `${s.name}->${s.season}`).join(" "));
check("the background colour changes with the season",
  new Set(seasons.map(s => s.bg)).size === 4, seasons.map(s => s.bg).join(" "));
check("the browser bar is told the same colour the page uses",
  seasons.every(s => s.themeColor === s.bg), seasons.map(s => `${s.themeColor}/${s.bg}`).join(" "));
check("something is floating about in every season",
  seasons.every(s => s.bits >= 10), seasons.map(s => s.bits).join(" "));
check("what floats about is drawn differently each season",
  new Set(seasons.map(s => s.art)).size === 4);
const summerOnly = seasons.find(s => s.season === "summer");
check("the bubbles of summer go up while everything else comes down",
  seasons.filter(s => s.rise === "1").length === 1 && summerOnly?.rise === "1",
  seasons.map(s => `${s.season}=${s.rise}`).join(" "));
check("the top of the page shows a different scene each season",
  new Set(seasons.map(s => s.scene)).size === 4 && seasons.every(s => s.sceneSvgs === 1));
check("the seasonal picture is not read out as if it were words",
  seasons.every(s => s.floatAria === "true" && s.sceneAria === "true"));
check("what floats about always stays behind the words",
  seasons.every(s => Number(s.floatZ) < 0), seasons.map(s => `${s.season}=${s.floatZ}`).join(" "));
check("every floating thing is placed somewhere on the screen",
  seasons.every(s => s.onScreen), seasons.map(s => `${s.season}=${s.leftMost}%..${s.rightMost}%`).join(" "));
check("by day the sun is out and the moon is away",
  seasons.every(s => s.sunShown === "block" && s.moonShown === "none"),
  seasons.map(s => `${s.season}:${s.sunShown}/${s.moonShown}`).join(" "));

// 🔴 夜は はる だけ 見て いた（2026-09-20 の 監査で 判明）。
//   きせつの 色は 明るい ほうと 夜で **同じ 強さ**なので、夜の ぶんを 1 行 落とすと
//   明るい ほうの 値が 夜に 勝つ（実際 --dots が そう なって いた）。4 つとも 開く。
const nights = [];
for (const [day] of SEASON_DAYS) nights.push(await seasonOn(day, "dark"));

check("at night the moon comes out instead of the sun",
  nights.every(n => n.sunShown === "none" && n.moonShown === "block"),
  nights.map(n => `${n.season}:${n.sunShown}/${n.moonShown}`).join(" "));
check("every season has its own dark colour, not the light one",
  nights.every((n, i) => n.bg !== seasons[i].bg) && new Set(nights.map(n => n.bg)).size === 4,
  nights.map((n, i) => `${n.season} ${seasons[i].bg}->${n.bg}`).join(" "));
check("the browser bar follows the season at night too",
  nights.every(n => n.themeColor === n.bg), nights.map(n => `${n.themeColor}/${n.bg}`).join(" "));
// 🔴 値を くらべても 落ちない（夜の 指定を 消すと 明るい ほうが 勝って **同じ 値**に なる）。
//   見たいのは「決めて 書いて ある」ことなので、CSSOM で 宣言そのものを 読む。
//   2026-09-20 に この 形に した＝変異（夜の --dots を 1 行 消す）で 赤に なることを 確かめた。
const darkRules = await (async () => {
  const one = await newPage(420, 900);
  await one.page.goto(BASE, { waitUntil: "domcontentloaded" });
  await one.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const got = await one.page.evaluate(() => {
    const seen = [];
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch (error) { continue; }
      for (const rule of rules) {
        const sel = rule.selectorText || "";
        // 1 つの きせつだけを 指す 夜の 規則（--blob-opacity の 並べ書きは 除く）
        if (!/^:root\[data-theme="dark"\]\[data-season="\w+"\]$/.test(sel.trim())) continue;
        if (!rule.style.getPropertyValue("--bg").trim()) continue;
        seen.push({ sel: sel.trim(), dots: rule.style.getPropertyValue("--dots").trim() });
      }
    }
    return seen;
  });
  await one.context.close();
  return got;
})();
check("every dark season decides its own dots instead of inheriting the light ones",
  darkRules.length === 4 && darkRules.every(r => r.dots.length > 0),
  darkRules.map(r => `${r.sel.replace(/:root|\[data-theme="dark"\]/g, "")}=${r.dots || "(なし)"}`).join(" "));
check("the dots differ from season to season",
  new Set(seasons.map(s => s.dots)).size === 4, seasons.map(s => s.dots).join(" "));
check("the words stay readable in every season, light and dark",
  [...seasons, ...nights].every(s => s.readable >= 4.5),
  [...seasons, ...nights].map(s => s.readable.toFixed(1)).join(" "));

// 同じ きせつを 開きなおしても 並びが 変わらない＝見た目の 検査が ぶれない
const springAgain = await seasonOn("2026-04-10", "light");
check("opening the same season again lays it out the same way",
  springAgain.layout === seasons[0].layout && springAgain.layout.length > 0);

// カードに ふれた ときの 拡大。
// 🔴 1 回 ふれて 大きさを 測る 形では 歯が 無い＝`animation-play-state: paused` でも
//   位相に よっては 1.10 近くが 出る（2026-09-20 実測 1.0032〜1.0998・12 回）。
//   ゆらがない 形＝**ふれて いる あいだ 動きが 名前ごと 外れて いる**かで 見る。
{
  const hover = await newPage(1280, 900);
  await hover.page.goto(BASE, { waitUntil: "domcontentloaded" });
  await hover.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const idle = await hover.page.locator(".pick-drill .pick-face")
    .evaluate(el => getComputedStyle(el).animationName);
  await hover.page.locator(".pick-drill").hover();
  await hover.page.waitForTimeout(400);
  const held = await hover.page.locator(".pick-drill .pick-face").evaluate(el => ({
    name: getComputedStyle(el).animationName,
    scale: Number((getComputedStyle(el).transform.match(/[-0-9.]+/g) || [0])[0]),
  }));
  check("the cards bob on their own", idle === "sn-bob", idle);
  check("touching a card gives the same nudge every time, not whatever the bobbing was doing",
    held.name === "none" && Math.abs(held.scale - 1.1) < 0.001, `${held.name} scale=${held.scale}`);
  await hover.context.close();
}

// 動きを 減らす 設定の 端末では 舞わせない（色だけ きせつの まま）
{
  const calm = await newPage(420, 900, { reducedMotion: "reduce", timezoneId: "Asia/Tokyo" });
  await calm.context.clock.setFixedTime(new Date("2026-01-20T03:00:00Z"));
  await calm.page.goto(BASE, { waitUntil: "domcontentloaded" });
  await calm.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  const quiet = await calm.page.evaluate(() => ({
    float: getComputedStyle(document.getElementById("season-float")).display,
    breathe: getComputedStyle(document.querySelector(".sn-breathe")).animationName,
    face: getComputedStyle(document.querySelector(".pick-face")).animationName,
    season: document.documentElement.dataset.season,
    bg: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
  }));
  check("nothing flies about when the device asks for less movement",
    quiet.float === "none", quiet.float);
  // 景色の 中の 動きと カードの 上下は `.season-float` の 外に ある＝
  // display:none では 止まらない。別に 見る
  check("the picture and the cards hold still too",
    quiet.breathe === "none" && quiet.face === "none", `${quiet.breathe} / ${quiet.face}`);
  check("the season still colours the page when movement is off",
    quiet.season === "winter" && quiet.bg === seasons[3].bg, `${quiet.season} ${quiet.bg}`);
  await calm.context.close();
}

// ---- 立体 ------------------------------------------------------------------

{
  const one = await newPage(390, 844, { timezoneId: "Asia/Tokyo" });
  const sp = one.page;
  const data = () => sp.$eval("#solid-canvas", el => ({ ...el.dataset }));
  // 描くのは 次の コマ。決まった 時間を 待つと こんで いる 機械で 間に 合わないので、コマを 数える
  const settle = () => sp.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
  // 絵の 中に 何色 あるか。まっ白な 画面を「描けた」と 数えない
  const inks = () => sp.$eval("#solid-canvas", el => {
    const px = el.getContext("2d").getImageData(0, 0, el.width, el.height).data;
    const seen = new Set();
    for (let i = 0; i < px.length; i += 4 * 37) if (px[i + 3] === 255) seen.add(px[i] + "," + px[i + 1] + "," + px[i + 2]);
    return seen.size;
  });

  await sp.goto(BASE + "#/drill", { waitUntil: "domcontentloaded" });
  await sp.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await sp.fill("#who-input", "ゆうた");
  await sp.click("#who-add");
  await sp.click('a.solid-card[href="#/rittai"]');
  await sp.waitForSelector("#view-rittai:not(.is-hidden)", { timeout: 30000 });
  await settle();
  check("the 3D shapes open from the drill and something is drawn", (await inks()) >= 3, String(await inks()));

  const before = await data();
  const box = await sp.locator("#solid-canvas").boundingBox();
  await sp.mouse.move(box.x + 150, box.y + 120);
  await sp.mouse.down();
  await sp.mouse.move(box.x + 230, box.y + 150, { steps: 4 });
  await sp.mouse.up();
  await settle();
  const dragged = await data();
  check("a finger turns the shape",
    Math.abs(dragged.yaw - before.yaw - 48) < 1 && Math.abs(dragged.pitch - before.pitch - 18) < 1,
    JSON.stringify([before, dragged]));
  await sp.focus("#solid-canvas");
  await sp.keyboard.press("ArrowLeft");
  await settle();
  check("the arrow keys turn it too", Math.abs((await data()).yaw - dragged.yaw + 12) < 0.2);
  const tilt = Number((await data()).pitch);
  await sp.click("#solid-down");
  await settle();
  const lower = Number((await data()).pitch);
  await sp.click("#solid-up");
  await settle();
  check("the shape can be tilted without dragging",
    Math.abs(lower - tilt - 15) < 0.2 && Math.abs(Number((await data()).pitch) - tilt) < 0.2, `${tilt} ${lower}`);
  await sp.click("#solid-reset");
  await settle();
  check("the view can be put back", (await data()).yaw === before.yaw && (await data()).pitch === before.pitch);

  for (const shape of ["cube", "cuboid", "prism", "cylinder"]) {
    await sp.click(`[data-shape="${shape}"]`);
    await sp.click("#solid-toggle");
    await sp.waitForFunction(() => document.getElementById("solid-canvas").dataset.open === "1.00", null, { timeout: 5000 });
    const open = await inks();
    await sp.click("#solid-toggle");
    await sp.waitForFunction(() => document.getElementById("solid-canvas").dataset.open === "0.00", null, { timeout: 5000 });
    check(`the ${shape} unfolds and folds again`, open >= 3 && (await inks()) >= 3, String(open));
  }

  // ひらいて いる 途中で 回したり ことばを 変えたり しても、ボタンの ことばは 次に 起きる ことを 言う
  const toggle = () => sp.$eval("#solid-toggle", el => el.textContent);
  await sp.click("#solid-toggle");
  await sp.locator("#solid-canvas").click({ position: { x: 60, y: 60 } });
  await tool(sp, "#lang-select", "en");
  await sp.waitForFunction(() => document.getElementById("solid-canvas").dataset.open === "1.00", null, { timeout: 5000 });
  const named = [await toggle()];
  await tool(sp, "#lang-select", "ja");
  await sp.click("#solid-toggle");
  await sp.waitForFunction(() => document.getElementById("solid-canvas").dataset.open === "0.00", null, { timeout: 5000 });
  named.push(await toggle());
  check("the unfold button always says what it will do", named.join() === "Fold,開く", named.join());

  await sp.click('[data-mode="volume"]');
  for (const [id, v] of [["depth", 5], ["width", 3], ["height", 4]]) {
    await sp.locator("#solid-" + id).fill(String(v));
  }
  await settle();
  const sums = await sp.$$eval(".solid-sum p", els => els.map(el => el.textContent));
  check("the volume is worked out from the cubes",
    /5 × 3 = 15/.test(sums[0]) && /15 × 4 = 60/.test(sums[1]) && /5 × 3 × 4 = 60cm3/.test(sums[2]), sums.join(" | "));
  // 60 個 つまった 箱を ななめから 見ると、見えるのは 上 15・前 12・横 20 の 47 面
  check("a full box shows only its outside", (await data()).faces === "47", (await data()).faces);
  await sp.locator("#solid-put").fill("1");
  await settle();
  check("the cubes can be put in one at a time", (await data()).faces === "3", (await data()).faces);
  const put = () => sp.$eval("#solid-put-now", el => el.textContent);
  const puts = [];
  await sp.click('[data-step="put"][data-by="1"]'); puts.push(await put());
  await sp.click("#solid-layer-put"); puts.push(await put());
  for (let i = 0; i < 3; i += 1) await sp.click("#solid-layer-put");
  puts.push(await put());
  await sp.click("#solid-layer-put"); puts.push(await put());
  check("cubes go in by one and by a layer, and the box can be emptied",
    puts.join(" ") === "2個（2cm3） 15個（15cm3） 60個（60cm3） 0個（0cm3）", puts.join(" "));

  // いま 0 個。端まで 来ても ボタンから 焦点が 外れず、それより 先へは 行かない
  await sp.click('[data-step="put"][data-by="1"]');
  await sp.focus('[data-step="put"][data-by="-1"]');
  await sp.keyboard.press("Enter");
  await sp.keyboard.press("Enter");
  const held = await sp.evaluate(() => document.activeElement.dataset.step + document.activeElement.dataset.by);
  check("a step button keeps the focus at the end and goes no further",
    held === "put-1" && (await put()) === "0個（0cm3）", held + " " + (await put()));
  // 合計は 積み木を 動かしても 変わらない。書き直すと 読み上げが 毎回 くり返す
  const spoken = await sp.evaluate(async () => {
    let n = 0;
    const watch = new MutationObserver(list => { n += list.length; });
    watch.observe(document.querySelector(".solid-sum"), { childList: true, subtree: true, characterData: true });
    document.querySelector('[data-step="put"][data-by="1"]').click();
    await new Promise(ok => setTimeout(ok, 0));
    const still = n;
    document.querySelector('[data-step="height"][data-by="-1"]').click();
    await new Promise(ok => setTimeout(ok, 0));
    return [still, n];
  });
  check("the sums are read out only when they change", spoken[0] === 0 && spoken[1] > 0, spoken.join());

  for (const width of [320, 390, 768, 1280]) {
    await sp.setViewportSize({ width, height: 844 });
    for (const mode of ["shape", "volume"]) {
      await sp.click(`[data-mode="${mode}"]`);
      await settle();
      const got = await sp.evaluate(() => ({
        over: document.documentElement.scrollWidth - window.innerWidth,
        small: [...document.querySelectorAll("#view-rittai button, #view-rittai a, #view-rittai input")]
          .filter(el => el.getClientRects().length && el.getBoundingClientRect().height < 44).length,
        // 枠は はみ出しを かくすので、ページの 幅では 気づけない。1 つずつ 枠と くらべる
        out: (() => {
          const frame = document.querySelector(".solid-panel").getBoundingClientRect();
          return [...document.querySelectorAll(".solid-panel button, .solid-panel a, .solid-panel input, .solid-panel p, .solid-panel b")]
            .filter(el => el.getClientRects().length)
            .filter(el => { const r = el.getBoundingClientRect(); return r.left < frame.left + 8 || r.right > frame.right - 8 || el.scrollWidth > el.clientWidth + 1 && el.tagName === "BUTTON"; })
            .map(el => el.id || el.textContent);
        })(),
      }));
      check(`the 3D ${mode} screen fits ${width}px and is easy to press`, got.over <= 0 && got.small === 0 && got.out.length === 0, JSON.stringify(got));
    }
  }

  // ことばと 文字の 大きさを 変えても、ボタンの 字が ふちに さわらない
  await sp.setViewportSize({ width: 320, height: 844 });
  const tight = [];
  for (const lang of ["ja", "en"]) {
    await tool(sp, "#lang-select", lang);
    for (const size of ["m", "l", "xl"]) {
      for (const mode of ["shape", "volume"]) {
        await sp.evaluate(s => { document.documentElement.dataset.size = s; }, size);
        await sp.click(`[data-mode="${mode}"]`);
        tight.push(...(await sp.$$eval(".solid-panel button, .solid-panel a", els => els
          .filter(el => el.getClientRects().length)
          .filter(el => {
            const box = el.getBoundingClientRect(), range = document.createRange();
            range.selectNodeContents(el);
            const text = range.getBoundingClientRect();
            return text.left < box.left + 3 || text.right > box.right - 3;
          }).map(el => el.textContent))).map(text => `${lang} ${size} ${text}`));
      }
    }
  }
  check("the words fit inside the 3D buttons at every text size in both languages", tight.length === 0, tight.join(" | "));
  await one.context.close();
}

// ---- 細い スマホ x ことば x 文字の 大きさ -------------------------------
//
// 横あふれは これまで 日本語・標準の 文字で だけ 見て いた。英語の「Grade 1」は
// 標準の 文字でも 72px こぼれて いた（2026-12-25 に スマホの 設定で 本番を 見て 気づいた）。

{
  const wide = [];
  const look = async (lang, size, width) => {
    const one = await newPage(width, 700, { lang });
    const p = one.page;
    await p.addInitScript(s => localStorage.setItem("drill.size", s), size);
    const see = async name => {
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) wide.push(`${lang} ${size} ${width}px ${name} +${over}`);
      // ページは 広がらなくても、カードの 枠を はみ出す ことが ある
      const out = await p.evaluate(() => [...document.querySelectorAll(".drill-top, .challenge, .daily-card, .time-card, .unit-card, .grade-tab, .cat-tab, .pick-card, .panel")]
        .filter(card => card.getClientRects().length)
        .flatMap(card => {
          const edge = card.getBoundingClientRect().right;
          return [...card.querySelectorAll("button, a, p, b, span, ruby-text")]
            .filter(el => el.getClientRects().length && !el.closest(".sr-only") && el.getBoundingClientRect().right > edge - 1)
            .map(el => (card.id || card.className) + " > " + (el.id || el.className || el.textContent.slice(0, 12)));
        }));
      if (out.length) wide.push(`${lang} ${size} ${width}px ${name} ${out[0]}`);
    };
    for (const hash of ["#/", "#/drill", "#/rittai", "#/program", "#/program/robot", "#/program/free", "#/program/yakyu", "#/program/craft", "#/shogi", "#/chess", "#/sky", "#/asobi", "#/asobi/kotoba", "#/kiroku", "#/support"]) {
      await p.goto(BASE + hash, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("body[data-ready='1']", { timeout: 30000 });
      // この 2 つは 開いた ときに 読む 別ファイル。出る 前に 測ると、はみ出しを 見のがす（2026-12-29 に 見のがした）
      if (/robot|yakyu/.test(hash)) await p.waitForSelector(".view:not(.is-hidden) .cl-ctl button", { timeout: 30000 });
      if (/craft/.test(hash)) await p.waitForSelector("#craft-body .cr-nav button", { timeout: 30000 });
      await see(hash);
    }
    await p.goto(`${BASE}#/drill`, { waitUntil: "domcontentloaded" });
    await p.fill("#who-input", "ゆうた");
    await p.click("#who-add");
    for (const cat of ["calc", "word"]) {
      for (let g = 1; g <= 6; g += 1) {
        await p.click(`.cat-tab[data-cat="${cat}"]`);
        await p.click(`.grade-tab[data-grade="${g}"]`);
        await see(`${cat} ${g}年`);
      }
    }
    await p.locator(".unit-card").first().click();
    await see("問題");
    await one.context.close();
  };
  for (const width of [320, 390]) {
    for (const lang of ["ja", "en"]) await Promise.all(["m", "l", "xl"].map(size => look(lang, size, width)));
  }
  check("nothing spills sideways on a phone at any text size in either language", wide.length === 0, wide.slice(0, 6).join(" | "));

  // 支援の ID の 欄。広い 画面では 1 行、スマホでは ID が 切れない（折り返しを 足した ときに 崩した。2026-12-25）
  const idRows = [];
  for (const width of [320, 390, 1100]) {
    const one = await newPage(width, 800);
    await one.page.goto(`${BASE}#/support`, { waitUntil: "domcontentloaded" });
    await one.page.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    await one.page.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
    idRows.push(...await one.page.evaluate(w => ["backend", "frontend"].map(name => {
      const input = document.getElementById(`${name}-id`);
      const a = input.getBoundingClientRect(), b = document.getElementById(`copy-${name}`).getBoundingClientRect();
      const ok = input.value.length > 20 && input.scrollWidth <= input.clientWidth && (w < 1000 || b.top < a.bottom);
      return ok ? "" : `${w}px ${name} 幅${Math.round(a.width)} 中身${input.scrollWidth} 段差${Math.round(b.top - a.top)}`;
    }), width));
    await one.context.close();
  }
  check("the canister ids are readable, with the copy button beside them on a wide screen", idRows.every(x => !x), idRows.filter(Boolean).join(" | "));
}

// ---- 低い 横長（8 インチの タブレットを 横に）で、する ことが 1 画面に 入る ----
//
// 持ち主の 依頼（2027-01-01）。「答える」も、まちがえた ときの「こう解くよ」も 画面の 外で、3 秒で 次へ 行って いた。
{
  const low = await newPage(960, 415), lp = low.page;
  // 見えて いて、画面の 外に 出て いる もの。1 つも 無い ときは「無い」と 書く（消えた ことに 気づく ため）
  const outside = list => lp.evaluate(list => list.flatMap(sel => {
    const all = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length);
    if (!all.length) return [sel + " が 無い"];
    return all.filter(e => { const r = e.getBoundingClientRect(); return r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1; }).map(e => `${sel} +${Math.round(e.getBoundingClientRect().bottom - innerHeight)}`);
  }), list);
  const fits = async (name, ...list) => { const bad = await outside(list); check("fits a low wide tablet: " + name, bad.length === 0, bad.slice(0, 4).join(" / ")); };
  const go = async (hash, ready) => { await lp.goto("about:blank"); await lp.goto(BASE + hash, { waitUntil: "domcontentloaded" }); await lp.waitForSelector("body[data-ready='1']", { timeout: 30000 }); await lp.waitForSelector(ready); await lp.evaluate(() => scrollTo(0, 0)); await lp.waitForTimeout(250); };
  await go("#/drill", "#who-add");
  await fits("choosing a name", "#who-input", "#who-add", "#face-row");
  await lp.fill("#who-input", "さくらこちゃんあいうえお");
  await lp.click("#who-add");
  await lp.waitForSelector(".unit-card");
  await fits("choosing what to practise", ".who", ".cat-tab", ".grade-tab", ".unit-card");
  const overlap = await lp.evaluate(() => { const r = [".who", ".level-row", ".who-right"].map(s => document.querySelector(s).getBoundingClientRect()); return [r[0].right - r[1].left, r[1].right - r[2].left].map(Math.round); });
  check("a long name does not run into the level on a low wide tablet", overlap.every(n => n <= 0), overlap.join(" "));
  const bad = [];
  for (const grade of [1, 4, 5, 6]) {
    await go("#/drill", ".unit-card");
    await lp.click(`[data-grade="${grade}"]`);
    await lp.click('[data-cat="word"]');
    for (let i = 0; i < await lp.locator(".unit-card").count(); i++) {
      if (i) { await lp.click("#quiz-quit"); await lp.waitForSelector("#view-drill:not(.is-hidden)"); }
      await lp.locator(".unit-card").nth(i).click();
      await lp.waitForSelector("#view-quiz:not(.is-hidden)");
      if (!(await lp.locator(".pad-ok").isVisible())) continue;
      bad.push(...(await outside(["#quiz-text", "#quiz-answer", ".pad-ok"])).map(x => `${grade}年 ${i}: ${x}`));
      for (let n = 0; n < 3; n++) await lp.locator("#quiz-keypad .pad", { hasText: /^9$/ }).click();
      await lp.click(".pad-ok");
      bad.push(...(await outside(["#quiz-text", "#quiz-answer", "#quiz-feedback", "#quiz-why"])).map(x => `${grade}年 ${i} まちがい: ${x}`));
    }
  }
  check("the question, the answer and how to solve it all fit a low wide tablet", bad.length === 0, bad.slice(0, 4).join(" / "));
  await go("#/drill", ".unit-card");
  await lp.click('[data-grade="1"]');
  await lp.click('[data-cat="calc"]');
  await lp.click('[data-unit="g1-clock"]');
  await fits("reading the clock", "#quiz-clock", ".choice");
  await go("#/asobi", ".as-game");
  await fits("choosing a game", ".as-game");
  for (const [id, what] of [["mogura", ".as-hole"], ["fuusen", ".as-sky"], ["kotoba", ".as-word"], ["sakana", ".as-tank"], ["oekaki", ".as-ink"], ["oto", ".as-key"]]) {
    await go("#/asobi/" + id, what);
    await fits(id, ".as-stage", what);
  }
  await go("#/rittai", "#solid-toggle");
  await fits("shapes", "#solid-canvas", "#solid-toggle", "#solid-shape-box .seg-btn", ".solid-turns button");
  await lp.click('[data-mode="volume"]');
  await fits("volume", "#solid-canvas", "#solid-layer-put", "#solid-volume", ".solid-turns button");
  await go("#/sky", "#sky-shift");
  await fits("the sky", "#sky-canvas", "#sky-now", "#sky-shift");
  await go("#/shogi", "#shogi-setup .cta");
  await fits("starting shogi", "#shogi-setup .shogi-seg", "#shogi-setup .cta");
  await lp.click("#shogi-setup .cta");
  await lp.waitForSelector("#shogi-board .sq");
  await fits("playing shogi", "#shogi-board", "#shogi-play .hand-row", "#shogi-hint", "#shogi-undo");
  await go("#/chess", "#chess-start");
  await fits("starting chess", "#chess-setup .game-tabs", "#chess-setup .shogi-seg", "#chess-start");
  await lp.click("#chess-start");
  await lp.waitForSelector(".csq");
  await lp.click('.csq[data-sq="57"]');
  await fits("playing chess", "#chess-board", "#chess-play .hand-row", "#chess-help", "#chess-hint", "#chess-resign");
  // 数手 指して やめる。「続きから」が 下に かくれると、気づかずに 始めて 前の 対局を 消して しまう
  await lp.click(".csq.is-go");
  await lp.waitForFunction(() => document.querySelectorAll("#chess-moves li").length > 1);
  await lp.click("#chess-quit");
  await fits("going on with a chess game", "#chess-resume", "#chess-start");
  await lp.evaluate(() => localStorage.setItem("shogi.game.v1", JSON.stringify({ level: 1, me: 1, moves: [1] })));
  await go("#/shogi", "#shogi-setup .cta");
  await fits("going on with a shogi game", "#shogi-resume", "#shogi-start");
  await low.context.close();
}

// 文字「大」「とても大きい」でも 同じ（持ち主の 依頼。2027-01-01）。しかけ作りは、標準の 文字でも 手順の 文が「次へ」の 下に かくれて いた
await Promise.all(["m", "l", "xl"].map(async size => {
  const one = await newPage(960, 415), p = one.page, bad = [];
  await one.context.addInitScript(z => { if (location.protocol.startsWith("http")) localStorage.setItem("drill.size", z); }, size);
  const go = async (hash, ready) => { await p.goto("about:blank"); await p.goto(BASE + hash, { waitUntil: "domcontentloaded" }); await p.waitForSelector("body[data-ready='1']", { timeout: 30000 }); await p.waitForSelector(ready); await p.waitForTimeout(250); };
  const see = async (name, ...list) => bad.push(...(await p.evaluate(list => list.flatMap(sel => {
    const all = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length);
    if (!all.length) return [sel + " が 無い"];
    return all.filter(e => { const r = e.getBoundingClientRect(); return r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || (e.matches("b, button") && e.scrollWidth > e.clientWidth + 2); }).map(() => sel);
  }), list)).map(x => `${name}: ${x}`));
  if (size !== "m") {
    await go("#/", "#view-pick .pick-card");
    await see("top", "#view-pick .pick-card");
    await go("#/drill", "#who-add");
    await p.fill("#who-input", "さくらこちゃんあいうえお");
    await p.click("#who-add");
    await p.waitForSelector(".unit-card");
    await see("drill", ".who-text b", ".cat-tab", ".grade-tab", ".unit-card");
    await p.click("#who-open");
    await see("people", "#who-panel");
    await go("#/asobi/kotoba", ".as-word");
    await see("words", ".as-stage");
    await go("#/rittai", "#solid-toggle");
    await p.click('[data-mode="volume"]');
    await see("volume", "#solid-canvas", "#solid-layer-put", "#solid-volume", ".solid-turns button");
    await go("#/chess", "#chess-start");
    await see("starting chess", "#chess-setup .shogi-seg");
    await p.click("#chess-start");
    await p.click('.csq[data-sq="57"]');
    await see("chess", "#chess-board", "#chess-help", "#chess-hint", "#chess-resign", "#chess-flip");
    await go("#/program/free", ".pg-guide");
    await see("free", ".pg-guide");
    for (const [hash, name] of [["#/program/robot", "robot"], ["#/program/yakyu", "baseball"]]) {
      await go(hash, ".cl .cl-ctl");
      await see(name, ".cl-top", ".cl-stage", ".cl-guide", ".cl-shelf", ".cl-prog", ".cl-ctl", ".cl-ctl .cl-btn", ".cl-extra");
      await p.locator(".cl-shelf .cl-add").first().click();
      await p.locator('.cl [data-act="start"]').click();
      await p.waitForSelector('.cl[data-mode]:not([data-mode="edit"])');
      await see(name + " running", ".cl-stage", ".cl-guide", ".cl-prog", ".cl-ctl", ".cl-ctl .cl-btn", ".cl-name");
    }
    check(`with text size ${size}, what you do still fits a low wide tablet`, bad.length === 0, bad.slice(0, 6).join(" / "));
  }
  // しかけの 手順を 全部。「できた」の 画面は 読む だけなので、入らない ぶんは 動かして 読む
  const { SETS: kits } = await import("../src/todo_app_frontend/src/craft-sets.mjs");
  const under = [], screens = kits.reduce((n, k) => n + k.steps.length + 2, 0) - 1;
  await go("#/program/craft", ".cr-nav");
  let steps = 0;
  for (let i = 0; i < screens; i += 1) {
    const got = await p.evaluate(() => {
      const nav = document.querySelector(".cr-nav"), r = nav.getBoundingClientRect(), text = nav.previousElementSibling.getBoundingClientRect();
      return { step: !!document.querySelector(".cr-dots"), read: !!document.querySelector(".cr-text.is-small"), over: Math.round(text.bottom - r.top), out: r.bottom > innerHeight + 1, tabs: document.querySelector(".cr-groups").scrollWidth - document.querySelector(".cr-groups").clientWidth, name: document.querySelector('.cr-tabs [aria-current="true"]').textContent };
    });
    if (got.step) steps += 1;
    if (got.out || got.tabs > 2 || (!got.read && got.over > 2)) under.push(`${got.name} ${i}: ${got.over} ${got.tabs}`);
    const next = p.locator(".cr-nav .is-main");
    if (!(await next.count())) break;
    await next.click();
  }
  check(`no step of a contraption hides under the next button on a low wide tablet (text size ${size})`, under.length === 0 && steps === kits.reduce((n, k) => n + k.steps.length, 0), `${steps} steps / ${under.slice(0, 5).join(" / ")}`);
  await one.context.close();
}));

// ---- プログラミングの 入口は 3 つ、ロボットと 野球と しかけ作り ----
{
  const { context, page: p } = await newPage(820, 1106, { hasTouch: true });
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("body[data-ready='1']", { timeout: 30000 });
  await p.locator('#view-pick a[href="#/program"]').tap();
  const doors = p.locator("#view-program-pick .pick-card");
  check("programming opens into three doors, the robot, baseball and contraptions",
    (await doors.allTextContents()).map(x => /掃除ロボット|野球|しかけ作り/.exec(x)?.[0]).join() === "掃除ロボット,野球,しかけ作り");
  await doors.nth(0).tap();
  await p.waitForSelector("#clean-body .cl-ctl", { timeout: 30000 });
  check("the robot door leads to the robot vacuum", await p.locator(".cl-room").isVisible());
  // 何も 押さなければ、何も 動かない
  const pose = () => p.evaluate(() => [...document.querySelectorAll(".cl-bot, .cl-turn, .cl-dust")].map(e => getComputedStyle(e).transform + getComputedStyle(e).opacity).join());
  const before = await pose();
  await p.waitForTimeout(2500);
  check("the robot vacuum waits until you press start", before === (await pose()));
  await p.locator('#clean-body [data-act="rooms"]').tap();
  await p.locator('#clean-body a[href="#/program/free"]').tap();
  await p.waitForSelector("#pg-guide:not(.is-hidden)", { timeout: 30000 });
  check("making your own with the robot is one press away", (await p.locator("#pg-canvas").isVisible()) && !(await p.locator(".cl-room").isVisible()));
  await p.goBack();
  await p.goBack();
  await doors.nth(1).tap();
  await p.waitForSelector("#ball-body .cl-ctl", { timeout: 30000 });
  check("the baseball door leads to the baseball robot, and the other robots are put away", (await p.locator("#ball-body .ba-field").isVisible()) && !(await p.locator("#pg-canvas").isVisible()) && !(await p.locator("#clean-body").isVisible()));
  const players = () => p.evaluate(() => [...document.querySelectorAll("#ball-body .ba-move")].map(e => getComputedStyle(e).transform).join());
  const still = await players();
  await p.waitForTimeout(2500);
  check("the baseball players wait until you press start", still === (await players()));
  await context.close();
}

// ---- ふりがなが 上の 行に 重なって いない ----
{
  // 持ち主の 端末で、カードの 説明の 2 行目の ふりがなが 1 行目に 重なって いた（2026-12-28）。字の 見える 所どうしを くらべる
  const over = () => {
    const seen = (e, q) => {
      if (!e.checkVisibility({ visibilityProperty: true })) return false;
      // 下に 貼り付いた ボタンの 帯の うしろに かくれて いる 字は、目に 見えない
      const over = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2);
      for (let a = over; a && a !== document.body; a = a.parentElement) if (/sticky|fixed/.test(getComputedStyle(a).position)) { if (!a.contains(e)) return false; break; }
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        if (getComputedStyle(a).overflowY === "visible") continue;
        const v = a.getBoundingClientRect();
        if (q.bottom > v.bottom + 1 || q.top < v.top - 1) return false;
      }
      return true;
    };
    const words = [], out = new Set(), walk = document.createTreeWalker(document.body, 4), range = document.createRange();
    while (walk.nextNode()) {
      const n = walk.currentNode, e = n.parentElement;
      if (!n.data.trim() || e.closest("rt, rp, .sr-only, svg, option, script, style") || !e.offsetParent) continue;
      const size = parseFloat(getComputedStyle(e).fontSize);
      range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        if (!seen(e, q)) continue;
        const mid = (q.top + q.bottom) / 2;
        words.push({ l: q.left, r: q.right, t: mid - size * 0.42, b: mid + size * 0.42, d: n.data.trim(), e });
      }
    }
    for (const e of document.querySelectorAll("rt")) {
      const q = e.getBoundingClientRect(), size = parseFloat(getComputedStyle(e).fontSize);
      if (!q.width || !seen(e, q)) continue;
      // 読みは 0.3em 上に ずらして 描いて いる（style.css の rt::before）
      const mid = (q.top + q.bottom) / 2 - size * 0.3, top = mid - size * 0.45, bottom = mid + size * 0.45;
      // 重なる ところに、貼り付いた 帯（プログラムの 見出しなど）が 片方だけを かくして いるなら、目には 重なって 見えない
      const covered = x => [[e, x.e], [x.e, e]].some(([on, under]) => {
        const px = (Math.max(x.l, q.left) + Math.min(x.r, q.right)) / 2, py = (Math.max(x.t, top) + Math.min(x.b, bottom)) / 2;
        let a = on;
        while (a && !/sticky|fixed/.test(getComputedStyle(a).position)) a = a.parentElement;
        if (!a || a.contains(under) || getComputedStyle(a).backgroundColor === "rgba(0, 0, 0, 0)") return false;
        const r = a.getBoundingClientRect();
        return px > r.left && px < r.right && py > r.top && py < r.bottom;
      });
      for (const x of words) if (x.r > q.left + 1 && x.l < q.right - 1 && x.b > top + 0.5 && x.t < bottom - 0.5 && !covered(x)) out.add(`${e.dataset.r}×${x.d.slice(0, 10)}`);
    }
    return [...out];
  };
  const hits = [];
  let before = 0;
  for (const [w, big] of [[412, false], [320, false], [412, true], [820, false]]) {
    const { context, page: p } = await newPage(w, 800, { hasTouch: true });
    await p.goto(BASE, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("body[data-ready='1']", { timeout: 30000 });
    if (big) await tool(p, "#size-toggle");
    for (const hash of ["#/", "#/drill", "#/shogi", "#/chess", "#/sky", "#/asobi", "#/rittai", "#/program/robot", "#/program/yakyu", "#/program/craft", "#/kiroku", "#/support", "#/program"]) {
      await p.evaluate(h => { location.hash = h; }, hash);
      // 掃除ロボット: いちばん 混む 部屋に 答えを 入れて、部屋の 一覧も 開いて 見る
      if (/robot/.test(hash)) {
        await p.locator("#clean-body .cl-ctl").waitFor({ timeout: 30000 });
        hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} ${x}`));
        await p.locator('#clean-body [data-act="rooms"]').click();
        hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} 一覧 ${x}`));
        await p.locator('#clean-body [data-room="9"]').click();
        await p.locator('#clean-body [data-act="hint"]').click();
        hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} ヒント ${x}`));
        await p.locator('#clean-body [data-act="answer"]').click();
      }
      // 野球ロボット: 守備と バッティングの いちばん 混む 場面
      if (/yakyu/.test(hash)) {
        await p.locator("#ball-body .cl-ctl").waitFor({ timeout: 30000 });
        hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} ${x}`));
        for (const n of [5, 11]) {
          await p.locator('#ball-body [data-act="rooms"]').click();
          hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} 一覧 ${x}`));
          await p.locator(`#ball-body [data-room="${n}"]`).click();
          await p.locator('#ball-body [data-act="hint"]').click();
          hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} はじめの ヒント ${n} ${x}`));
          await p.locator('#ball-body [data-act="hint"]').click();
          hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} ヒント ${n} ${x}`));
          await p.locator('#ball-body [data-act="answer"]').click();
          hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} 答え ${n} ${x}`));
        }
      }
      await p.waitForTimeout(300);
      hits.push(...(await p.evaluate(over)).map(x => `${w} ${hash} ${x}`));
    }
    // 見張りが 本当に 見つけられるか: 前の つまった 行間に もどすと、かならず 見つかる
    // （広い 画面では 説明が 1 行に 入って 重なりようが 無いので、2 行に 折って から 見る）
    await p.addStyleTag({ content: ":root .pick-card .pick-note { line-height: 1.5 !important; max-width: 8em !important; }" });
    before += (await p.evaluate(over)).length > 0 ? 1 : 0;
    await context.close();
  }
  check("no reading overlaps the line above it on any screen", hits.length === 0, hits.slice(0, 6).join(" | "));
  check("the overlap check does find the old, tight lines", before === 4, `${before} / 4`);
}

// ---- しかけ作り（マイクラ） ----
{
  const { context, page: p } = await newPage(1024, 768, { hasTouch: true });
  await p.goto(`${BASE}#/program/craft`, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("#craft-body .cr-nav button", { timeout: 30000 });
  const said = () => p.locator("#craft-body").evaluate(e => e.textContent);
  const pic = () => p.locator("#cr-pic").innerHTML();
  const next = () => p.locator("#craft-body .cr-nav .is-main").tap();
  const kanji = [], tall = [], small = [];
  const see = async where => {
    const got = await p.evaluate(() => {
      const root = document.getElementById("craft-body"), main = root.querySelector(".cr-nav").getBoundingClientRect(), text = root.querySelector(".cr-card :is(.cr-text, h3)").getBoundingClientRect();
      return {
        kanji: [...root.querySelectorAll("*")].flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3 && /[一-龥]/.test(n.data) && e.tagName !== "RUBY" && !e.closest(".sr-only")).map(n => n.data)),
        fits: text.top >= 0 && text.bottom <= main.top + 1 && main.bottom <= innerHeight && (root.querySelector("[data-play]")?.getBoundingClientRect().bottom ?? 0) <= innerHeight - 8 && document.documentElement.scrollWidth <= innerWidth,
        small: [...root.querySelectorAll("button, summary")].filter(e => e.offsetWidth && (e.offsetWidth < 44 || e.offsetHeight < 44)).map(e => e.textContent),
      };
    });
    kanji.push(...got.kanji);
    if (!got.fits) tall.push(where);
    small.push(...got.small);
  };
  const { SETS, GROUPS, ORDER } = await import("../src/todo_app_frontend/src/craft-sets.mjs");
  const names = SETS.map(s => s.id), count = SETS.map(s => s.steps.length), ran = [], last = ORDER.at(-1), short = [];
  for (const i of ORDER) {
    if (i) {
      // 見る 画面: 押すまで 動かない。押すと 動く
      await see(names[i] + " 見る");
      const still = await pic();
      await p.waitForTimeout(700);
      const waits = still === (await pic());
      await p.locator("#craft-body [data-play]").tap();
      ran.push(waits && await p.waitForFunction(was => document.getElementById("cr-pic").innerHTML !== was, still, { timeout: 10000 }).then(() => true, () => false));
      await next();
    }
    const seen = new Set();
    for (let n = 1; n <= count[i]; n += 1) {
      await see(`${names[i]} ${n}`);
      seen.add(await p.locator(".cr-text").textContent());
      if (n === count[i] && !(seen.size === count[i] && (await p.locator('.cr-dots [aria-current="step"]').textContent()) === String(n))) short.push(names[i]);
      await next();
    }
    await see(names[i] + " できた");
    // いまの しかけに「できた」の しるしが 付き、「次の しかけへ」で まとまりを またいで すすむ
    if (!(await p.locator(`.cr-tabs [data-set="${i}"][aria-current="true"] .cr-tick`).count())) short.push(names[i] + " しるし");
    if (i !== last) await next();
  }
  check("every step of every contraption says something new, the last one ends it, and it is marked as done", short.length === 0, short.join());
  check("every contraption is reached by pressing on, and each group shows how many are done", ran.length === SETS.length - 1 && (await p.locator(".cr-groups small").allTextContents()).join() === GROUPS.map(g => `${g.sets.length}/${g.sets.length}`).join());
  check("each contraption waits until you press, then moves", ran.every(Boolean), ORDER.slice(1).filter((_, k) => !ran[k]).map(i => names[i]).join());
  // まとまりを 選ぶと、その 中の しかけに 入れかわる
  await p.locator('#craft-body [data-group="1"]').tap();
  check("choosing a group shows the contraptions in it", (await p.locator(".cr-tabs button").count()) === GROUPS[1].sets.length && (await p.locator(`.cr-tabs [data-set="${GROUPS[1].sets[0]}"][aria-current="true"]`).count()) === 1);
  await p.locator(`#craft-body [data-group="${GROUPS.length - 1}"]`).tap();
  check("on a tablet the picture, the step and the next button are on one screen at every step", tall.length === 0, tall.join());
  check("every kanji on the contraptions page has its reading", kanji.length === 0, kanji.join("/"));
  check("everything to press on the contraptions page is at least 44px", small.length === 0, small.join());

  // 命令は 1 文字も ちがっては いけない（スペースの しるしが 本物の スペースに なって いるか）
  await p.locator('#craft-body [data-set="5"]').tap();
  await next();
  const cmds = [];
  for (let n = 1; n <= 7; n += 1) { cmds.push(...await p.locator(".cr-cmd").allTextContents()); if (n < 7) await next(); }
  check("the commands are written exactly as they must be typed", cmds.join("|") === "/give @s command_block|summon fireworks_rocket ~ ~1 ~", cmds.join("|"));
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForSelector("#craft-body .cr-nav button", { timeout: 30000 });
  check("the step is still there after opening the page again", (await p.locator('.cr-dots [aria-current="step"]').textContent()) === "7" && (await said()).includes("ロケットが飛び上がる"));
  await p.evaluate(() => localStorage.setItem("craft.v1", '{"at":99,"steps":"x"}'));
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForSelector("#craft-body .cr-nav button", { timeout: 30000 });
  check("a broken contraptions record starts afresh", (await p.locator('.cr-tabs [aria-current="true"]').textContent()) === "準備");
  await context.close();

  // スマホでは「次へ」が いつも 見え、手順の 文の はじまりが かくれない
  for (const [w, h] of [[390, 664], [320, 568]]) {
    const one = await newPage(w, h, { hasTouch: true }), sp = one.page, out = [];
    await sp.goto(`${BASE}#/program/craft`, { waitUntil: "domcontentloaded" });
    await sp.waitForSelector("#craft-body .cr-nav button", { timeout: 30000 });
    for (const i of ORDER) {
      if (!(await sp.locator(`#craft-body [data-set="${i}"]`).count())) await sp.locator(`#craft-body [data-group="${GROUPS.findIndex(g => g.sets.includes(i))}"]`).click();
      await sp.locator(`#craft-body [data-set="${i}"]`).first().click();
      for (let n = i ? 0 : 1; n <= count[i]; n += 1) {
        const ok = await sp.evaluate(() => {
          const nav = document.querySelector(".cr-nav").getBoundingClientRect(), text = document.querySelector(".cr-card :is(.cr-text, h3)").getBoundingClientRect();
          const cmd = document.querySelector(".cr-card .cr-cmd")?.getBoundingClientRect(), long = document.querySelector(".cr-help");
          if (long) long.open = true;
          const wide = document.documentElement.scrollWidth > innerWidth;
          if (long) long.open = false;
          return !wide && (!cmd || cmd.bottom <= nav.top) && scrollY === 0 && nav.bottom <= innerHeight + 1 && text.top + 30 <= nav.top && document.documentElement.scrollWidth <= innerWidth;
        });
        if (!ok) out.push(`${names[i]} ${n}`);
        await sp.locator("#craft-body .cr-nav .is-main").tap();
      }
      if (await sp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) out.push(`${names[i]} できた`);
    }
    check(`on a ${w}px phone the next button, the command and the start of the step are in view at every step`, out.length === 0, out.join());
    await one.context.close();
  }
  // 縦の タブレットで、使う 物・注意・命令が 下に 止まる「作り始める」「次へ」に かくれない（2026-12-29 に 4 つ目の 使う 物が かくれて いた）
  {
    const { context, page: p } = await newPage(768, 1024, { hasTouch: true }), out = [];
    for (const [at, n] of [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [4, 7], [5, 2], [5, 5], [10, 0], [20, 0], [17, 7], [21, 2], [24, 5], [25, 0], [25, 4], [25, 8]]) {
      await p.goto(`${BASE}#/`, { waitUntil: "domcontentloaded" });
      await p.evaluate(([i, k]) => { const steps = []; steps[i] = k; localStorage.setItem("craft.v1", JSON.stringify({ at: i, steps, done: [] })); }, [at, n]);
      await p.goto(`${BASE}?c=${at}${n}#/program/craft`, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#cr-pic svg", { timeout: 30000 });
      const under = () => p.evaluate(() => { const nav = document.querySelector(".cr-nav"), top = getComputedStyle(nav).position === "sticky" ? nav.getBoundingClientRect().top : Infinity; return [...document.querySelectorAll(".cr-card :is(h3, .cr-text, .cr-cmd, .cr-adult, .cr-items li, .cr-use)")].filter(e => e.getBoundingClientRect().bottom > top + 4).length; });
      await p.waitForFunction(() => document.fonts.status === "loaded");
      if (await under()) out.push(`${at}-${n}`);
    }
    check("on an upright tablet nothing to read hides behind the button that goes on", out.length === 0, out.join());
    await context.close();
  }
}

// ---- 野球ロボット（守備と バッティングの 動きを プログラムする）----
{
  const KEY = "ball-robot.v1", PLAYS = ["front", "side", "far", "which", "home", "every", "timing", "high", "slow", "speed", "aim", "eye", "second", "third", "slant", "deep", "reach", "column", "both", "around", "choose", "three", "touch", "touchfirst", "double", "doubles", "name", "myself", "doublemix", "wide", "master", "low", "drop", "rise", "arrive", "ready", "chase", "leave", "toright", "toleft", "empty", "fields", "spot", "bname", "bfollow", "bmyself", "change", "pick", "bfull", "bmaster", "relay", "fromthird", "loaded", "wherefirst", "triple", "tripleh", "triplemix"];
  const open = async (w, h, was = {}, more = {}) => {
    const one = await newPage(w, h, { hasTouch: true, ...more });
    await one.context.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, typeof was === "string" ? was : JSON.stringify({ speed: 4, ...was })]);
    if (more.clock) await one.page.clock.install();
    await one.page.goto(`${BASE}#/program/yakyu`, { waitUntil: "domcontentloaded" });
    await one.page.waitForSelector("#ball-body .cl-ctl", { timeout: 30000 });
    return one;
  };
  const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const words = (p, q = "#ba-guide") => p.locator(q).evaluate(e => { const c = e.cloneNode(true); c.querySelectorAll("rt, rp").forEach(x => x.remove()); return c.textContent; });
  const press = (p, what) => p.locator(`#ball-body [data-act="${what}"]`).first().click();
  const add = (p, ...keys) => keys.reduce((was, k) => was.then(() => p.locator(`#ball-body [data-add="${k}"]`).click()), Promise.resolve());
  const mode = p => p.locator("#ball-body").getAttribute("data-mode");
  const finish = async p => { for (let i = 0; i < 400 && (await mode(p)) === "run"; i += 1) await p.clock.runFor(1000); };
  const tryIt = async (p, ...keys) => { if (await p.locator('#ball-body [data-act="back"]').count()) await press(p, "back"); if (await p.locator("#ball-body .cl-block").count()) await press(p, "clear"); await add(p, ...keys); await press(p, "start"); await finish(p); return words(p); };
  const where = p => p.evaluate(() => [...document.querySelectorAll("#ball-body .ba-move, #ball-body .ba-swing")].map(e => e.style.transform).join());
  // ボタンの ことばと 矢印の とおりに、画面の 中で 動く（守備は 上下左右、バットは 高い・低い）
  {
    const names = { up: ["上へ", 0, -1], down: ["下へ", 0, 1], right: ["右へ", 1, 0], left: ["左へ", -1, 0], higher: ["上", 0, -1], lower: ["下", 0, 1] }, wrong = [];
    for (const [stage, who, keys] of [[5, "me", ["up", "down", "right", "left"]], [7, "bat", ["higher", "lower"]]]) {
      const { context, page: p } = await open(1180, 820, { at: stage, speed: 1 });
      const spot = () => settled(p.locator(`#ball-body [data-w="${who}"]`));
      for (const k of keys) {
        if (await p.locator('#ball-body [data-act="back"]').count()) await press(p, "back"); // 動かした あとの「全部消す」は、組む 画面に もどって から
        if (await p.locator("#ball-body .cl-block").count()) await press(p, "clear");
        const label = await words(p, `#ball-body [data-add="${k}"]`), was = await spot();
        await add(p, k);
        await press(p, "step");
        const now = await spot(), way = [Math.sign(Math.round(now[0] - was[0])), Math.sign(Math.round(now[1] - was[1]))];
        if (!label.includes(names[k][0]) || way[0] !== names[k][1] || way[1] !== names[k][2]) wrong.push(`${k} ${label} ${way}`);
      }
      await context.close();
    }
    check("every direction button moves the fielder and the bat the way it says", !wrong.length, wrong.join(" / "));
  }
  // 投げる 塁と、打ち分ける 方も、ことばの とおりの 所へ 球が 飛ぶ（場面の お手本を 最後まで 動かし、球の 止まった 所を 見る）
  {
    const { PLAYS: ALL } = await import("../src/todo_app_frontend/src/ball-plays.mjs");
    const flat = k => ALL.findIndex(s => s.best.at(-1) === k && s.best.every(x => typeof x === "string"));
    const { page: p, context } = await open(1180, 820, { speed: 4 });
    const end = {}, wrong = [];
    for (const [k, word, which] of [["to1", "一塁"], ["to2", "二塁"], ["to3", "三塁"], ["toH", "ホーム"], ["swingL", "左へ"], ["swingR", "右へ"]]) {
      // 本塁だけの 場面は 無いので、ランナーが 一塁へ 行く 場面で わざと 本塁へ 投げて みる
      const at = k === "toH" ? ALL.findIndex(s => s.id === "home") : flat(k), best = k === "toH" ? ["right", "right", "right", "catch", "toH"] : ALL[at].best;
      await p.evaluate(([key, at]) => localStorage.setItem(key, JSON.stringify({ at, speed: 4 })), [KEY, at]);
      await p.reload();
      await p.waitForSelector("#ball-body .cl-ctl button");
      if (!(await words(p, `#ball-body [data-add="${k}"]`)).includes(word)) wrong.push(`${k} is not ${word}`);
      if (await p.locator("#ball-body .cl-block").count()) await press(p, "clear");
      await add(p, ...best);
      for (let i = 0; i < best.length; i += 1) await press(p, "step");
      await p.waitForTimeout(900);
      end[k] = await p.locator(`#ball-body [data-w="${k.startsWith("to") ? "ball" : "map"}"]`).evaluate(e => { const m = new DOMMatrix(getComputedStyle(e).transform); return [Math.round(m.e), Math.round(m.f)]; });
    }
    const { to1, to2, to3, toH, swingL, swingR } = end;
    if (!(to1[0] > to2[0] && to3[0] < to2[0] && to2[1] < to1[1] && toH[1] > to1[1])) wrong.push("bases " + JSON.stringify(end));
    if (!(swingL[0] < swingR[0])) wrong.push("swing " + JSON.stringify(end));
    check("the ball flies to the base or the side that the block names", !wrong.length, wrong.join(" / "));
    await context.close();
  }
  // 場面の 名前が 折れて、絵を つぶさない（タブレットの 縦。2026-12-29。1 文字ずつ 縦に 折れて いた）
  {
    const { context, page: p } = await open(768, 1024, { at: 0 });
    const tall = [];
    for (let i = 0; i < 50; i += 1) {
      const [name, pic] = await p.evaluate(() => [".cl-name", ".cl-pic"].map(x => document.querySelector("#ball-body " + x).offsetHeight));
      if (name > 60 || pic < 200) tall.push(`${i}: ${name} ${pic}`);
      if (await p.locator('#ball-body [data-act="next"]').isEnabled()) await press(p, "next");
    }
    check("on an upright tablet no play name folds and squeezes the picture", !tall.length, tall.join(" / "));
    await context.close();
  }
  const byLight = async p => {
    let taps = 0, last = "";
    for (; taps < 20 && last !== "start"; taps += 1) {
      const at = p.locator("#ball-body .is-hint");
      if ((await at.count()) !== 1) break;
      last = (await at.getAttribute("data-act")) || "";
      await at.click();
    }
    await finish(p);
    return taps;
  };

  for (const [name, w, h] of [["an upright tablet", 820, 1106], ["a tablet on its side", 1180, 740]]) for (const at of [5, 11]) {
    const { context, page: p } = await open(w, h, { at });
    const see = await p.evaluate(() => [".cl-tabs", ".cl-room", ".cl-guide", ".cl-shelf", ".cl-prog", ".cl-ctl"].filter(q => { const r = document.querySelector("#ball-body " + q).getBoundingClientRect(); return !(r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth); }));
    check(`on ${name}, the ${at > 5 ? "batting" : "fielding"} picture, the blocks, the program and the buttons fit on one screen`, see.length === 0, see.join());
    await context.close();
  }

  // 持ち主の タブレット（8 インチを 横に。ブラウザの 帯を ひくと 縦は 415px）。スタートが 画面の 外に あり、ボタンの 字が 重なって いた（2027-01-01）
  {
    const { PLAYS: ALL } = await import("../src/todo_app_frontend/src/ball-plays.mjs");
    const { build } = await import("../src/todo_app_frontend/src/code-engine.mjs");
    const { pack } = await import("../src/todo_app_frontend/src/make-sets.mjs");
    const best = id => ALL.find(x => x.id === id).best, code = pack("b", [{ pitch: "222222", gap: "L" }, { pitch: "2222", gap: "R" }], 9);
    const own = { now: ["mine", 0], mine: [{ code, prog: build(best("speed")) }] };
    const inView = qs => qs.filter(q => { const r = document.querySelector("#ball-body " + q).getBoundingClientRect(); return !(r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth); });
    const wrong = [], spill = [], cut = [], hid = [];
    for (const [w, h] of [[960, 415], [1180, 740], [820, 1106]]) for (const [id, was] of [["own", own], ...["aim", "master", "bmaster"].map(id => [id, { at: ALL.findIndex(x => x.id === id), prog: { [id]: build(best(id)) } }])]) {
      const { context, page: p } = await open(w, h, { ...was, speed: 1 }), here = `${id} ${w}`;
      wrong.push(...(await p.evaluate(inView, [".cl-tabs", ".cl-top", ".cl-stage", ".cl-guide", ".cl-shelf", ".cl-prog", ".cl-ctl"])).map(x => here + x));
      spill.push(...(await p.evaluate(() => [...document.querySelectorAll("#ball-body :is(.cl-top, .cl-tabs, .cl-ctl, .cl-tidy) .cl-btn")].filter(b => {
        const range = document.createRange(); range.selectNodeContents(b);
        const t = range.getBoundingClientRect(), r = b.getBoundingClientRect();
        return t.left < r.left - 1 || t.right > r.right + 1;
      }).map(b => b.textContent))).map(x => here + x));
      // 組んで いる 間も、組んだ もの 全部が スクロール なしで 見える（持ち主の 指摘。2027-01-01「全体が 見えないのが 困る」）
      const whole = () => p.locator("#ball-body .cl-prog").evaluate(e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1 && e.querySelector(".cl-body").scrollWidth <= e.querySelector(".cl-body").clientWidth + 1);
      if (!(await whole())) hid.push(here);
      await press(p, "start");
      await p.waitForSelector("#ball-body .cl-block.is-on");
      wrong.push(...(await p.evaluate(inView, [".cl-stage", ".cl-guide", ".cl-prog", ".cl-ctl", ".cl-block.is-on .cl-main"])).map(x => `${here} running ${x}`));
      // 動いて いる 間は、プログラム 全部が スクロール なしで 見える
      if (!(await whole())) cut.push(here);
      await context.close();
    }
    check("on a low tablet and on taller ones, everything from the picture to the start button is on one screen", !wrong.length, wrong.join(" / "));
    check("no button label runs out of its button", !spill.length, spill.join(" / "));
    check("while it runs, the whole program is in view at once", !cut.length, cut.join(" / "));
    check("while you build, the whole program is in view at once", !hid.length, hid.join(" / "));

    // 流れ: 済んだ ものに しるし、いまの 番号は 文にも 出る。まだの ものは 番号の まま
    const { context, page: p } = await open(960, 415, { at: ALL.findIndex(x => x.id === "triple"), prog: { triple: build(["left", "catch", "to3", "to2", "to1"]) }, speed: 1 });
    const flow = () => p.evaluate(() => [...document.querySelectorAll("#ball-body .cl-prog .cl-block")].map(b => (b.classList.contains("is-done") ? "done" : b.classList.contains("is-on") ? "now" : "next") + b.querySelector(".cl-main").dataset.no).join());
    const built = await flow();
    for (let i = 0; i < 3; i += 1) await press(p, "step");
    const mid = await flow(), no = await p.locator("#ball-body .cl-guide [data-no]").getAttribute("data-no");
    check("the program is numbered, and shows what is done, what runs now and what comes next", built === "next1,next2,next3,next4,next5" && mid === "done1,done2,now3,next4,next5" && no === "3", `${built} / ${mid} / ${no}`);
    await context.close();

    // くり返しや もしの ある プログラム: 最初の 1 手から 最後の 1 手までが はじめから 全部 ならぶ
    const loops = await open(960, 415, { at: ALL.findIndex(x => x.id === "speed"), prog: { speed: build(best("speed")) }, speed: 3 }), q = loops.page;
    const cells = () => q.evaluate(() => { const n = c => document.querySelectorAll("#ball-body .cl-flow .cl-cell" + c).length; return [document.querySelectorAll("#ball-body .cl-flow .cl-turn-row").length, n(""), n(".is-past") + n(".is-now")]; });
    await press(q, "step");
    const first = await cells();
    await press(q, "go");
    await q.waitForSelector("#ball-body .cl-guide.is-good", { timeout: 60000 });
    const last = await cells();
    check("the whole flow is laid out from the first move, one row per ball, and fills up to the last move", first[0] === 3 && first[1] > 6 && first[2] <= 1 && last[1] === first[1] && last[2] === last[1], `${first} / ${last}`);
    await loops.context.close();

    // しくじった 所は、もどしても、つぎに 組みかえるまで 赤い まま
    const bad = await open(960, 415, { at: ALL.findIndex(x => x.id === "triple"), prog: { triple: build(["catch", "to3"]) }, speed: 3 }), b = bad.page, reds = () => b.locator("#ball-body .cl-block.is-bad").count();
    await press(b, "start");
    await b.waitForSelector("#ball-body .cl-block.is-bad", { timeout: 20000 });
    await press(b, "back");
    const kept = [await reds(), (await b.locator("#ball-body .cl-guide").textContent()).length > 5];
    await b.locator("#ball-body [data-add]").first().click();
    check("the block that failed stays marked after going back, until the program changes", kept[0] === 1 && kept[1] && (await reds()) === 0, `${kept} ${await reds()}`);
    await bad.context.close();
  }

  // はじめての 子: 光って いる 所を 押して いくだけで、守備も バッティングも できる
  const { context, page: p } = await open(390, 740, {}, { clock: true });
  check("baseball first asks how to program this play", (await words(p)).includes("この場面、どう組む？"));
  const shown = await p.evaluate(() => { const c = document.querySelector("#ball-body").cloneNode(true); c.querySelectorAll("rt, rp").forEach(e => e.remove()); return c.textContent; });
  check("nothing on the page says the robot may not do as programmed", !/プログラムどおりには|失敗することも|成功率/.test(shown));
  const start = await where(p);
  await p.clock.runFor(5000);
  check("the ball and the runner wait until you press start", start === (await where(p)) && (await mode(p)) === "edit");
  let taps = await byLight(p);
  check("following the light alone gets the first out", taps === 5 && (await words(p)).includes("プログラムの通りに動いたね") && (await saved(p)).best.front === 2, `${taps} ${await words(p)}`);
  await p.locator('#ball-body [data-tab="bat"]').click();
  check("the batting button opens the first batting play", (await words(p, "#ball-body .cl-name")).includes("1タイミング"), await words(p, "#ball-body .cl-name"));
  taps = await byLight(p);
  check("following the light alone gets the first hit", taps === 5 && (await saved(p)).best.timing === 2, `${taps} ${await words(p)}`);

  // しくじりは、わけを 言って、その ブロックを 赤く する
  const red = () => p.locator("#ball-body .cl-block.is-bad").count();
  check("swinging too early says so on the block", (await tryIt(p, "wait", "swing")).includes("振るのが早い") && (await red()) === 1, await words(p));
  check("not swinging says the ball went by", (await tryIt(p, "wait", "wait", "wait", "wait")).includes("球が通りすぎた"), await words(p));
  await p.locator('#ball-body [data-tab="field"]').click();
  check("going back to fielding opens the next play not done yet", (await words(p, "#ball-body .cl-name")).includes("2横のゴロ"), await words(p, "#ball-body .cl-name"));
  check("reaching for a ball that is not there says so on the block", (await tryIt(p, "right", "catch")).includes("ここにボールはない") && (await red()) === 1, await words(p));
  check("throwing without the ball says so", (await tryIt(p, "to1")).includes("ボールを持っていない"), await words(p));
  check("being late says the runner got there first", (await tryIt(p, "left", "right", "right", "right", "down", "catch", "left", "to1")).includes("間に合わなかった"), await words(p));

  // 同じ プログラムは、何回 やっても 同じ（100%）
  const ends = new Set();
  for (let i = 0; i < 5; i += 1) { await tryIt(p, "right", "down", "right", "catch", "to1"); ends.add((await words(p)) + (await where(p))); }
  check("the same program does exactly the same every time", ends.size === 1 && [...ends][0].includes("できた！"), String(ends.size));

  // 出された 答えで 全部の 場面が できる。答えでは 星は つかない
  const poor = [];
  for (let i = 0; i < PLAYS.length; i += 1) {
    if (["front", "side", "timing"].includes(PLAYS[i])) continue;
    await press(p, "rooms");
    await p.locator(`#ball-body [data-room="${i}"]`).click();
    await press(p, "hint");
    await press(p, "hint");
    await press(p, "answer");
    await press(p, "start");
    await finish(p);
    if (!(await words(p)).includes("これが答え")) poor.push(PLAYS[i] + (await words(p)));
  }
  // ダブルプレー: どこへ 投げるかを 自分で 選べる（持ち主の 指摘。2027-01-01）。棚が 2 列の 低い タブレットでも 切れない
  {
    const { context, page: lp } = await open(960, 415, { at: PLAYS.indexOf("relay"), speed: 1 });
    const cut = await lp.evaluate(() => { const v = document.querySelector("#ball-body .cl-shelf").getBoundingClientRect(); return [...document.querySelectorAll('#ball-body [data-add^="to"]')].filter(e => /^to[123H]$/.test(e.dataset.add)).map(e => { const r = e.getBoundingClientRect(), x = e.querySelector("span").getBoundingClientRect(); return [e.dataset.add, r.right <= v.right + 1 && x.right <= r.right + 1 && r.bottom <= v.bottom + 1]; }); });
    check("all four bases to throw to are in sight for a double play", cut.length === 4 && cut.every(x => x[1]), JSON.stringify(cut));
    const play = async (...keys) => {
      if (await lp.locator('#ball-body [data-act="back"]').count()) await press(lp, "back");
      if (await lp.locator("#ball-body .cl-block").count()) await press(lp, "clear");
      await add(lp, ...keys);
      await lp.evaluate(() => { window.said = []; const g = document.querySelector("#ba-guide"); new MutationObserver(() => window.said.push(g.textContent)).observe(g, { childList: true, subtree: true, characterData: true }); });
      await press(lp, "start");
      await lp.waitForSelector('#ball-body[data-mode="end"]', { timeout: 20000 });
      return [await words(lp), await lp.evaluate(() => window.said.filter(x => /[a-z]_[a-z]/.test(x)).length)];
    };
    const good = await play("left", "catch", "to2", "to1"), order = await play("left", "catch", "to1", "to2"), edge = await lp.evaluate(() => innerWidth - document.querySelector("#ball-body .cl-prog").getBoundingClientRect().right), none = await play("left", "catch", "toH");
    check("throwing to second and on to first gets two outs, and a wrong base is explained", good[0].includes("できた") && order[0].includes("いちばん前") && none[0].includes("走っているランナーはいない"), [good, order, none].join(" / "));
    await press(lp, "rooms");
    await lp.locator(`#ball-body [data-room="${PLAYS.indexOf("triple")}"]`).click();
    const three = await play("left", "catch", "to3", "to2", "to1"), back = await play("left", "catch", "to3", "to1", "to2");
    check("a triple play gets three outs from the front, and the order is explained", three[0].includes("できた") && back[0].includes("前から順に"), [three, back].join(" / "));
    check("the program fills the width after a mistake on a low tablet", edge < 40, String(edge));
    check("no raw word key flashes when a move fails", three[1] + back[1] + good[1] + order[1] + none[1] === 0);
    await context.close();
  }
  check("every play works with the answer it offers, and an answer earns no star", poor.length === 0 && Object.keys((await saved(p)).best).sort().join() === "front,side,timing", poor.join(" | "));

  // ヒントは 考え方 → 組み方 → 答え の 順
  await press(p, "rooms");
  await p.locator('#ball-body [data-room="8"]').click();
  await press(p, "clear");
  await press(p, "hint");
  const one = await words(p);
  await press(p, "hint");
  const two = await words(p);
  check("the first hint is about how to think, the next about how to build", one.includes("数えてみよう") && !one.includes("7") && two.includes("数を7に") && (await p.locator('#ball-body [data-act="answer"]').count()) === 1, one + " / " + two);
  check("trying to pick up the ball at every step is explained", await (async () => { await p.locator('#ball-body [data-tab="field"]').click(); await press(p, "rooms"); await p.locator('#ball-body [data-room="2"]').click(); return (await tryIt(p, "repeat", "left", "catch")).includes("1歩動くたびに"); })(), await words(p));

  // センサーの 問いと 答え、数の 決め打ちは 2 球目で しくじる
  await press(p, "rooms");
  await p.locator('#ball-body [data-room="9"]').click();
  await press(p, "step");
  check("the batting sensor says what it found", (await words(p)) === "球が目の前に来た？ → いいえ", await words(p));
  await press(p, "back");
  check("a loop with nothing in it asks for a block this page has", (await tryIt(p, "forever")).includes("青いブロックを入れよう"), await words(p));
  const guess = await tryIt(p, "wait", "wait", "wait", "swing");
  check("counting works for the first ball only, and it says which ball went wrong", guess.startsWith("2球目：") && guess.includes("振るのが早い"), guess);

  const small = await p.evaluate(() => [...document.querySelectorAll("#ball-body :is(button, a)")].filter(e => e.offsetWidth && (e.offsetWidth < 44 || e.offsetHeight < 44)).map(e => e.className));
  check("everything to press on the baseball page is at least 44px on a phone", small.length === 0, small.join());
  const kanji = await p.evaluate(() => [...document.querySelectorAll("#ball-body *")].flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3 && /[一-龥]/.test(n.data) && e.tagName !== "RUBY" && !e.closest(".sr-only")).map(n => n.data)));
  check("every kanji on the baseball page has its reading", kanji.length === 0, kanji.join("/"));
  await context.close();

  // 光って いる 所は、スクロールしなくても いつも 見える
  for (const [name, w, h] of [["a phone", 390, 740], ["an upright tablet", 820, 1106]]) for (const at of [3, 9]) {
    const { context, page: p } = await open(w, h, { at });
    const lost = [];
    for (let i = 0; i < 20; i += 1) {
      const light = p.locator("#ball-body .is-hint");
      if ((await light.count()) !== 1) break;
      await p.waitForTimeout(600);
      if (!(await light.evaluate(e => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint((r.left + r.right) / 2, r.bottom - 5)); }))) lost.push(i);
      if ((await light.getAttribute("data-act")) === "start") { lost.push(...(i >= 4 ? [] : ["短い"])); break; }
      await light.evaluate(e => e.click());
    }
    check(`on ${name}, whatever is lit is in view (${at > 5 ? "batting" : "fielding"})`, lost.length === 0, lost.join());
    await context.close();
  }

  // 前の 場面で 作った 形から 始まり、足りない 所が 次に 入る 所に なって いる
  const next = await open(820, 1106, { at: 4 });
  check("the play after “Right or left?” starts from what was built there", (await next.page.locator("#ball-body .cl-block").count()) === 6 && (await next.page.locator("#ball-body .cl-block .cl-slot.is-here").count()) > 0);
  await next.context.close();

  // スマホ: 動かして いる 間は 1 画面。ほかの 画面から もどると 止まって 待つ。ことばを 変えても 開き直しても 残る
  const phone = await open(390, 664, { at: 5, speed: 1 }), sp = phone.page;
  await press(sp, "hint");
  await press(sp, "hint");
  await press(sp, "answer");
  await press(sp, "start");
  await sp.waitForTimeout(1500);
  const out = await sp.evaluate(() => [".cl-room", ".cl-guide", ".cl-prog", ".cl-ctl", ".cl-block.is-on .cl-main"].filter(q => { const e = document.querySelector("#ball-body " + q), r = e?.getBoundingClientRect(); return e && !(r.top >= 0 && r.bottom <= innerHeight); }));
  check("on a phone the field, the program and the buttons are all in view while it runs", out.length === 0, out.join());
  await sp.evaluate(() => { location.hash = "#/program"; });
  await sp.waitForTimeout(300);
  await sp.evaluate(() => { location.hash = "#/program/yakyu"; });
  await sp.waitForSelector("#view-ball:not(.is-hidden)");
  const held = await where(sp);
  await sp.waitForTimeout(1500);
  check("coming back finds the baseball robot where it was, waiting", (await mode(sp)) === "pause" && held === (await where(sp)));
  await press(sp, "go");
  await sp.waitForTimeout(1500);
  check("pressing go on carries the baseball robot on", held !== (await where(sp)));
  await tool(sp, "#lang-select", "en");
  check("changing the language halfway keeps the baseball program", (await words(sp, "#ball-body .cl-prog header h3")) === "Program" && (await sp.locator("#ball-body .cl-block").count()) === 11);
  await sp.reload({ waitUntil: "domcontentloaded" });
  await sp.waitForSelector("#ball-body .cl-ctl", { timeout: 30000 });
  check("the baseball program is still there after opening the page again", (await sp.locator("#ball-body .cl-block").count()) === 11 && (await mode(sp)) === "edit");
  await phone.context.close();

  // キーボードと 読み上げ
  const keys = await open(1180, 740), kp = keys.page;
  for (const [k, n] of [["down", 2], ["catch", 1], ["to1", 1]]) { await kp.locator(`#ball-body [data-add="${k}"]`).focus(); for (let i = 0; i < n; i += 1) await kp.keyboard.press("Enter"); }
  check("the play is described in words", /ロボットは左から4番目、上から3番目。ボールは左から4番目、上から5番目。ランナーは一塁へ走り、あと6で着く/.test(await kp.locator("#ball-body .cl-room").getAttribute("aria-label")), await kp.locator("#ball-body .cl-room").getAttribute("aria-label"));
  await kp.locator('#ball-body [data-act="start"]').focus();
  await kp.keyboard.press("Enter");
  await kp.waitForSelector('#ball-body[data-mode="end"]', { timeout: 20000 });
  check("a play can be done with the keyboard alone, and the result is announced", (await kp.locator("#ba-guide").getAttribute("role")) === "status" && (await words(kp)).includes("できた！"));
  await keys.context.close();

  // 自分で 打球と 投球を 作って 解く
  for (const [tab, keys] of [["field", ["down", "down", "right", "catch", "to2"]], ["bat", ["wait", "wait", "wait", "wait", "swingR"]]]) {
    const { context: mc, page: mp } = await open(820, 1106);
    if (tab === "bat") await mp.locator('#ball-body [data-tab="bat"]').click();
    await press(mp, "make");
    await mp.locator(`#ball-body [data-opt="${tab === "field" ? "0,1" : "1,3"}"]`).click();
    await press(mp, "done");
    await add(mp, ...keys);
    await press(mp, "start");
    await mp.waitForSelector('#ball-body[data-mode="end"]', { timeout: 20000 });
    await press(mp, "give");
    const link = await mp.locator("#ball-body .cl-link").inputValue();
    check(`a ${tab === "field" ? "fielding" : "batting"} play can be made, solved and given away`, link.endsWith(tab === "field" ? "?q=1f5.32442" : "?q=1b5.22222R"), link);
    await mc.close();
  }

  const broken = await open(390, 664, '{"at":99,"best":"q","speed":99,"prog":{"front":[{"t":"zzz"}]}}');
  check("a broken baseball record starts afresh", (await broken.page.locator("#ball-body .cl-block").count()) === 0 && (await words(broken.page)).includes("この場面、どう組む？"));
  await broken.context.close();
}

// ---- 掃除ロボット ----
{
  const KEY = "clean-robot.v1", ORDER = ["line", "corner", "around", "hall", "square", "stairs", "whole", "wall", "any", "winding", "maze", "house", "zig", "back", "cross", "comb", "ring", "hill", "eight", "flower", "tillwall", "edge", "either", "swirl", "turnback", "sidedoor", "bigstep", "rows", "trail", "trail2", "swirl2", "gap", "three", "name", "detour", "nook", "teeth", "teeth2", "self", "sweep", "lefty", "garden", "library", "inn", "school", "museum", "ship", "station", "castle", "town"];
  const open = async (w, h, was = {}, more = {}) => {
    const one = await newPage(w, h, { hasTouch: true, ...more });
    await one.context.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, typeof was === "string" ? was : JSON.stringify({ speed: 4, ...was })]);
    if (more.clock) await one.page.clock.install();
    await one.page.goto(`${BASE}#/program/robot`, { waitUntil: "domcontentloaded" });
    await one.page.waitForSelector("#clean-body .cl-ctl", { timeout: 30000 });
    return one;
  };
  const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const words = (p, q = "#cl-guide") => p.locator(q).evaluate(e => { const c = e.cloneNode(true); c.querySelectorAll("rt, rp").forEach(x => x.remove()); return c.textContent; });
  const press = (p, what) => p.locator(`#clean-body [data-act="${what}"]`).first().click();
  const add = (p, ...keys) => keys.reduce((was, k) => was.then(() => p.locator(`#clean-body [data-add="${k}"]`).click()), Promise.resolve());
  const mode = p => p.locator("#clean-body").getAttribute("data-mode");
  const finish = async p => { for (let i = 0; i < 400 && (await mode(p)) === "run"; i += 1) await p.clock.runFor(1000); };
  const dust = p => p.locator(".cl-dust:not(.is-gone)").count();

  for (const [name, w, h] of [["an upright tablet", 820, 1106], ["a tablet on its side", 1180, 740]]) {
    const { context, page: p } = await open(w, h, { at: 7 });
    const see = await p.evaluate(() => [".cl-room", ".cl-guide", ".cl-shelf", ".cl-prog", ".cl-ctl"].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return !(r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth); }));
    const shelf = await p.evaluate(() => [...document.querySelectorAll(".cl-add")].every(e => e.getBoundingClientRect().bottom <= document.querySelector(".cl-ctl").getBoundingClientRect().top || innerWidth > 900));
    check(`on ${name}, the room, the blocks, the program and the buttons fit on one screen`, see.length === 0 && shelf, see.join());
    await context.close();
  }

  // はじめての 子: 光って いる 所を 押して いくだけで 1 つめの 部屋が きれいに なる
  const { context, page: p } = await open(390, 740, {}, { clock: true });
  check("it first asks how to program this room", (await words(p)).includes("この部屋、どう組む？"));
  let taps = 0, last = "";
  for (; taps < 20 && last !== "start"; taps += 1) {
    const at = p.locator("#clean-body .is-hint");
    if ((await at.count()) !== 1) break;
    last = (await at.getAttribute("data-act")) || "";
    await at.click();
  }
  await finish(p);
  check("following the light alone cleans the first room", taps === 4 && (await words(p)).includes("全部きれいになった") && (await dust(p)) === 0 && (await saved(p)).best.line === 2, `${taps} ${await words(p)}`);
  await press(p, "next");

  // 矢印の 向き = ほんとうに 動く 向き。絵の 角度と、ロボットが 画面で 動いた 向きを くらべる（2026-12-29。↑ を 押すと 横へ 進んで いた）
  {
    const { context: ac, page: ap } = await open(1180, 820, { at: 2 }, { clock: true });
    const tip = q => ap.locator(q).evaluate(e => { const m = new DOMMatrix(getComputedStyle(e).transform); return [Math.round(m.c) * -1 + 0, Math.round(m.d) * -1 + 0].join(); });
    const spot = () => settled(ap.locator("#clean-body .cl-bot"));
    const plan = ["fwd", "left", "fwd", "fwd", "right", "fwd", "fwd", "right", "fwd", "fwd"], shelf = [], told = [], moved = [];
    for (const k of plan) { shelf.push(await tip(`#clean-body [data-add="${k}"] svg`)); await add(ap, k); }
    for (let i = 0; i < plan.length; i += 1) told.push(await tip(`#clean-body .cl-block >> nth=${i} >> svg`));
    for (let i = 0; i < plan.length; i += 1) {
      const was = await spot();
      await press(ap, "step");
      await ap.clock.runFor(900);
      const now = await spot();
      moved.push([Math.sign(Math.round(now[0] - was[0])), Math.sign(Math.round(now[1] - was[1]))].join());
    }
    const same = plan.every((k, i) => shelf[i] === told[i] && (k !== "fwd" || moved[i] === told[i]));
    check("the arrow on each button points the way the robot really moves", same && new Set(told).size === 3, JSON.stringify({ shelf, told, moved }));
    await ac.close();
  }

  // 足りない・ぶつかる・直す
  await add(p, "fwd", "fwd", "right", "fwd");
  check("nothing moves while the blocks are being put in", (await mode(p)) === "edit" && (await dust(p)) === 4);
  await press(p, "start");
  await finish(p);
  check("when the program ends too soon it says how much dust is left", (await words(p)).includes("ごみがまだ1個ある"), await words(p));
  await press(p, "hint");
  check("the hint comes out after a failed run too", (await words(p)).includes("2マス進む、右に回る"), await words(p));
  await press(p, "back");
  check("going back keeps the program and puts the dust back", (await p.locator(".cl-block").count()) === 4 && (await dust(p)) === 4);
  await press(p, "clear");
  await add(p, "fwd", "fwd", "fwd");
  await press(p, "start");
  await finish(p);
  const red = await p.locator(".cl-block.is-bad").evaluateAll(l => l.map(e => e.dataset.block).join()), third = await p.locator(".cl-block").nth(2).getAttribute("data-block");
  check("bumping stops the robot and marks the block that did it", red === third && (await words(p)).includes("赤いブロック"), red);
  await press(p, "back");
  await p.locator(".cl-block .cl-main").nth(2).click();
  await p.locator(".cl-del").click();
  await add(p, "right", "fwd", "fwd");
  // ここからは 等速（×4 → ×8 → ×1）。速い ままだと、遅い 機械では「止める」を 押す 前に 終わる
  await press(p, "speed");
  await press(p, "speed");
  await press(p, "start");
  await finish(p);
  check("fixing the block cleans the room", (await saved(p)).best.corner === 2, await words(p));

  // 1 つずつ: 押した ぶんだけ 動き、使った ブロックが 1 つだけ 光る
  await press(p, "again");
  // 動いて いる 間に「止める」を 作り直すと、ちょうど 押した ときに 消えて 効かない（2026-12-28 に 見つけた）
  await p.locator('#clean-body [data-act="pause"]').evaluate(e => { e.dataset.same = "1"; });
  const gone0 = await dust(p);
  await p.clock.runFor(900);
  check("the stop button stays the same button while the robot moves, so a press is never lost", (await mode(p)) === "run" && (await p.locator('#clean-body [data-act="pause"][data-same]').count()) === 1, `${gone0} → ${await dust(p)}`);
  await press(p, "pause");
  await press(p, "back");
  await press(p, "step");
  await p.clock.runFor(5000);
  const one = [await p.locator(".cl-block.is-on").count(), await dust(p)];
  await press(p, "step");
  check("one step at a time moves one block per press and lights only that block", one.join() === "1,3" && (await dust(p)) === 2 && (await p.locator(".cl-block.is-on").count()) === 1, one.join());

  // 途中へ 入れる・戻す・中へ 入れる
  await press(p, "back");
  await p.locator(".cl-block .cl-main").first().click();
  await add(p, "left");
  const kinds = () => p.locator(".cl-block").evaluateAll(l => l.map(e => e.className.match(/is-(\w+)/)[1]).join());
  check("a block goes in right after the one you picked", (await kinds()).startsWith("fwd,left,fwd"), await kinds());
  await press(p, "undo");
  await p.locator(".cl-block .cl-main").first().click();
  await p.locator(".cl-prog .cl-before").click();
  await add(p, "left");
  check("a block can also go in before the first one", (await kinds()).startsWith("left,fwd,fwd"), await kinds());
  await press(p, "undo");
  check("undo takes the last block back", (await kinds()) === "fwd,fwd,right,fwd,fwd", await kinds());

  // どの 部屋も、答えを 入れて 動かすと きれいに なる（画面を 通して 全部）
  const poor = [];
  for (let i = 0; i < ORDER.length; i += 1) {
    await press(p, "rooms");
    await p.locator(`[data-room="${i}"]`).click();
    if ((await p.locator('#clean-body [data-act="hint"]').count())) await press(p, "hint");
    await press(p, "answer");
    await press(p, "start");
    await finish(p);
    if (!(await words(p)).includes("これが答え")) poor.push(ORDER[i] + (await words(p)));
  }
  check("every room can be cleaned with the answer it offers, and an answer earns no star", poor.length === 0 && Object.keys((await saved(p)).best).join() === "line,corner", poor.join(" | "));

  // くり返しの 中に 入り、数を 変えられる。長い 組み方でも きれいに なれば 星 1 つ
  await press(p, "rooms");
  await p.locator('[data-room="3"]').click();
  await press(p, "clear");
  await add(p, "repeat", "fwd");
  check("a block goes inside the repeat you just put in", (await p.locator(".cl-block.is-repeat > .cl-arm > .cl-list > .cl-block.is-fwd").count()) === 1);
  for (let i = 0; i < 4; i += 1) await p.locator('.cl-num [data-num="1"]').click();
  await press(p, "step");
  await press(p, "step");
  check("a repeat shows which time round it is", (await words(p, ".cl-say")) === "2回目", await words(p, ".cl-say"));
  await press(p, "back");

  // センサー: はい・いいえが 出る
  await press(p, "rooms");
  await p.locator('[data-room="7"]').click();
  check("opening a “forever” program again puts the next block inside it", (await p.locator(".is-forever .cl-slot.is-here").count()) === 1);
  await press(p, "step");
  check("the sensor says what it found", (await words(p)) === "前は壁？ → いいえ" && (await words(p, ".cl-say.is-no")) === "いいえ", await words(p));
  await press(p, "back");
  await press(p, "clear");
  await add(p, "forever");
  await press(p, "start");
  await finish(p);
  check("an empty loop ends by itself and says why", (await words(p)).includes("動かないまま"), await words(p));
  await press(p, "back");
  await press(p, "clear");
  await add(p, "forever", "if-wall", "fwd");
  await press(p, "start");
  await finish(p);
  check("a sensor whose answer leads nowhere is explained, on the block itself", (await words(p)).includes("「ちがうなら」の中が空") && (await p.locator(".cl-block.is-if.is-bad").count()) === 1, await words(p));
  await press(p, "back");
  await press(p, "clear");
  await add(p, "forever", "right");
  await press(p, "start");
  await finish(p);
  check("going round and round is noticed", (await words(p)).includes("ぐるぐる"), await words(p));

  const small = await p.evaluate(() => [...document.querySelectorAll("#clean-body :is(button, a)")].filter(e => e.offsetWidth && (e.offsetWidth < 44 || e.offsetHeight < 44)).map(e => e.className));
  check("everything to press on the robot vacuum page is at least 44px on a phone", small.length === 0, small.join());
  const kanji = await p.evaluate(() => [...document.querySelectorAll("#clean-body *")].flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3 && /[一-龥]/.test(n.data) && e.tagName !== "RUBY" && !e.closest(".sr-only")).map(n => n.data)));
  check("every kanji on the robot vacuum page has its reading", kanji.length === 0, kanji.join("/"));
  await context.close();

  // スマホで 動かして いる 間は、部屋と プログラムと ボタンが 1 画面に 入る
  const phone = await open(390, 664, { at: 9, speed: 1 }), sp = phone.page;
  await press(sp, "hint");
  await press(sp, "answer");
  await sp.evaluate(() => window.scrollTo(0, 400));
  await press(sp, "start");
  await sp.waitForTimeout(1500);
  const out = await sp.evaluate(() => [".cl-room", ".cl-guide", ".cl-prog", ".cl-ctl", ".cl-block.is-on .cl-main"].filter(q => { const e = document.querySelector(q), r = e?.getBoundingClientRect(); return e && !(r.top >= 0 && r.bottom <= innerHeight); }));
  check("on a phone the room, the program and the buttons are all in view while it runs", out.length === 0, out.join());
  // ほかの 画面へ 行って もどると、止まって 待つ
  await sp.evaluate(() => { location.hash = "#/program"; });
  await sp.waitForTimeout(300);
  await sp.evaluate(() => { location.hash = "#/program/robot"; });
  await sp.waitForSelector("#view-clean:not(.is-hidden)");
  const held = await sp.locator(".cl-bot").getAttribute("style");
  await sp.waitForTimeout(1500);
  check("coming back finds the robot vacuum where it was, waiting", (await mode(sp)) === "pause" && held === (await sp.locator(".cl-bot").getAttribute("style")));
  await press(sp, "go");
  await sp.waitForTimeout(1500);
  check("pressing go on carries the robot vacuum on", held !== (await sp.locator(".cl-bot").getAttribute("style")));
  await tool(sp, "#lang-select", "en");
  check("changing the language halfway keeps the program", (await words(sp, ".cl-prog header h3")) === "Program" && (await sp.locator(".cl-block").count()) === 6);
  await sp.reload({ waitUntil: "domcontentloaded" });
  await sp.waitForSelector("#clean-body .cl-ctl", { timeout: 30000 });
  check("the program is still there after opening the page again", (await sp.locator(".cl-block").count()) === 6 && (await mode(sp)) === "edit");
  await phone.context.close();

  // キーボードだけで 組んで 動かせる
  const keys = await open(1180, 740), kp = keys.page;
  await kp.locator('[data-add="fwd"]').focus();
  for (let i = 0; i < 3; i += 1) await kp.keyboard.press("Enter");
  check("the keyboard stays on the block after adding it", (await kp.locator(".cl-block").count()) === 3 && await kp.evaluate(() => document.activeElement.dataset.add === "fwd"));
  await kp.locator('[data-act="start"]').focus();
  await kp.keyboard.press("Enter");
  await kp.waitForSelector('#clean-body[data-mode="end"]', { timeout: 20000 });
  check("a room can be cleaned with the keyboard alone, and the result is announced", (await kp.locator("#cl-guide").getAttribute("aria-live")) === "polite" && (await words(kp)).includes("全部きれいになった"));
  check("the room is described in words", /ロボットは左から4番目、上から2番目、右向き。残りのごみ0/.test(await kp.locator(".cl-room").getAttribute("aria-label")), await kp.locator(".cl-room").getAttribute("aria-label"));
  await keys.context.close();

  // 自分で 作る → 解く → リンクで 友だちに 出す。中身は サーバーへ 送らない（2026-12-29）
  {
    const { context: mc, page: mp } = await open(1180, 820);
    const sent = [];
    mp.on("request", r => sent.push(r.url() + (r.postData() || "")));
    const spot = (x, y) => mp.locator("#clean-body .cl-pic svg").evaluate((e, [x, y]) => { const q = new DOMPoint(x * 100 + 50, y * 100 + 50).matrixTransform(e.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
    const tiles = () => mp.locator("#clean-body .cl-pic .cl-dust").count();
    await press(mp, "make");
    await press(mp, "rooms");
    check("a room with nothing in it is not kept", (await mp.evaluate(k => JSON.parse(localStorage.getItem(k)).mine.length, KEY)) === 0);
    await mp.locator('#clean-body [data-act="close"]').first().click();
    await press(mp, "make");
    check("making a room explains the three steps", (await words(mp)).includes("自分で解く → 友だちに出す"));
    await press(mp, "done");
    check("a room with no dust cannot be handed on, and it says why", (await words(mp)).includes("ごみを1つは置こう") && (await mp.locator("#clean-body[data-make]").count()) === 1, await words(mp));
    await mp.mouse.move(...await spot(1, 2));
    await mp.mouse.down();
    await mp.mouse.move(...await spot(6, 2), { steps: 20 });
    await mp.mouse.up();
    check("dragging across the room puts dust along the way", (await tiles()) === 6, String(await tiles()));
    await mp.mouse.click(...await spot(6, 2));
    check("tapping the same thing again takes it away", (await tiles()) === 5);
    await mp.locator('#clean-body .cl-pic').focus();
    await mp.keyboard.press("ArrowUp");
    await mp.keyboard.press("Enter");
    check("a room can be drawn with the keyboard, and the cell is described", (await tiles()) === 6 && /左から7番目、上から2番目はごみ/.test(await mp.locator("#clean-body .cl-pic").getAttribute("aria-label")), await mp.locator("#clean-body .cl-pic").getAttribute("aria-label"));
    await press(mp, "done");
    check("a room must be solved before it can be given away", (await mp.locator('#clean-body [data-act="give"]').count()) === 0);
    await add(mp, "until-wall", "fwd");
    await mp.locator("#clean-body .cl-prog .cl-slot").last().click();
    await add(mp, "left", "fwd");
    await press(mp, "start");
    await mp.waitForSelector('#clean-body[data-mode="end"]', { timeout: 20000 });
    check("solving your own room lets you give it to a friend", (await words(mp)).includes("友だちに出せる"), await words(mp));
    await press(mp, "give");
    const link = await mp.locator("#clean-body .cl-link").inputValue();
    check("the link holds only the puzzle", /#\/program\/robot\?q=1c4\.7x5[-orudlTSBPC0-9]+$/.test(link) && (await mp.locator("#clean-body .cl-qr path").getAttribute("d")).length > 1000, link);
    check("nothing about the puzzle is sent anywhere", !sent.some(u => /1c4|7x5/.test(u)), sent.join().slice(0, 200));
    await mc.close();
    const { context: fc, page: fp } = await newPage(820, 1106, { hasTouch: true });
    await fp.goto(BASE + link.slice(link.indexOf("#")), { waitUntil: "domcontentloaded" });
    await fp.waitForSelector("#clean-body .cl-ctl", { timeout: 30000 });
    check("the friend sees the same room, and the link is gone from the address", (await fp.locator("#clean-body .cl-pic .cl-dust").count()) === 6 && (await words(fp)).includes("作った人は4個で解いた") && !fp.url().includes("q="), fp.url());
    await fp.reload({ waitUntil: "domcontentloaded" });
    await fp.waitForSelector("#clean-body .cl-ctl", { timeout: 30000 });
    check("the friend's room is still there after opening the page again", (await words(fp, "#clean-body .cl-name")).includes("友だちの部屋"));
    await fp.evaluate(() => { location.hash = "#/program/robot?q=1c4.<img src=x>"; });
    await fp.waitForTimeout(400);
    check("a broken link is refused", (await words(fp)).includes("リンクがこわれていて") && !fp.url().includes("q="), await words(fp));
    await fc.close();
  }

  // 答えを 見て、もどして、つづきを 組む（2027-01-01。番号が 重なって ちがう ブロックが 消え、星の 付き方も 逆に なって いた）
  {
    const { context: uc, page: up } = await open(960, 415, { speed: 1 }, { clock: true });
    const ids = () => up.locator("#clean-body [data-block]").evaluateAll(list => list.map(e => e.dataset.block));
    const star = async () => (await saved(up)).best.line || 0;
    await add(up, "fwd", "fwd", "fwd", "fwd", "fwd");
    await press(up, "hint"); await press(up, "answer"); await press(up, "undo");
    await add(up, "fwd", "fwd");
    const got = await ids();
    check("after looking at the answer and undoing, every block still has its own number", got.length === 7 && new Set(got).size === 7, got.join());
    await press(up, "clear");
    await press(up, "hint"); await press(up, "answer"); await add(up, "fwd"); await press(up, "undo");
    await press(up, "start"); await finish(up);
    const none = await star();
    await press(up, "back"); await press(up, "undo"); await add(up, "fwd", "fwd", "fwd");
    await press(up, "start"); await finish(up);
    check("the answer itself gives no star, and the child's own program does", none === 0 && (await star()) === 2, `${none} ${await star()}`);
    // 最後の 1 手の すぐ 後に「続ける」→「はじめに戻す」
    await press(up, "back"); await press(up, "clear"); await add(up, "fwd");
    const errors = [];
    up.on("pageerror", e => errors.push(e.message));
    // 1 つずつ 押しに 行くと、その 間に 終わって しまう。同じ 一瞬に 押す
    const tap = (...all) => up.evaluate(list => list.forEach(a => document.querySelector(`#clean-body .cl-ctl [data-act="${a}"]`)?.click()), all);
    await tap("step", "go"); await up.clock.runFor(130); await tap("back"); await up.clock.runFor(2000);
    check("going back right after the last step does not break the page", !errors.length && (await mode(up)) === "edit", errors.join());
    await add(up, "fwd"); await press(up, "start"); await press(up, "rooms");
    check("opening the list of rooms stops the robot until the child continues", (await mode(up)) === "pause", await mode(up));
    await uc.close();
  }

  // 長押しして 横へ 動かすと 消える（持ち主の 依頼。2027-01-01）。ほんとうの 指の 動きで 見る
  {
    const { context: sc, page: sp } = await open(960, 415, { at: 2 });
    const cdp = await sc.newCDPSession(sp), list = () => sp.locator("#clean-body [data-block]").count();
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const slide = async (nth, hold, path) => {
      const r = await sp.locator("#clean-body .cl-main").nth(nth).boundingBox(), x = r.x + 30, y = r.y + r.height / 2;
      await touch("touchStart", x, y);
      await sp.waitForTimeout(hold);
      for (const [dx, dy] of path) { await touch("touchMove", x + dx, y + dy); await sp.waitForTimeout(25); }
      const say = await sp.locator(".cl-swipe").count();
      await touch("touchEnd");
      await sp.waitForTimeout(150);
      return say;
    };
    await add(sp, "fwd", "left", "right");
    await slide(1, 60, [[20, 0], [60, 0], [110, 0]]);
    check("a quick slide without holding removes nothing", (await list()) === 3);
    await slide(1, 500, [[20, 0], [60, 0], [110, 0], [50, 0], [2, 0]]);
    check("sliding a block back before letting go keeps it", (await list()) === 3 && (await sp.locator("#clean-body .is-held, #clean-body .is-picked").count()) === 0);
    const say = await slide(1, 500, [[20, 4], [60, 8], [110, 12]]);
    const left = (await saved(sp)).prog.around.map(b => b.t).join();
    check("holding a block and sliding it sideways removes just that block", say === 1 && (await list()) === 2 && left === "fwd,right", `${say} ${left}`);
    await press(sp, "undo");
    check("a block removed by sliding comes back with undo", (await list()) === 3);
    await sp.locator("#clean-body .cl-main").nth(1).tap();
    check("a tap still picks a block", (await sp.locator("#clean-body .cl-block.is-picked").count()) === 1);
    await sc.close();
  }

  const broken = await open(390, 664, '{"at":99,"best":"q","speed":99,"prog":{"line":[{"t":"zzz"}]}}');
  check("a broken robot vacuum record starts afresh", (await broken.page.locator(".cl-block").count()) === 0 && (await words(broken.page)).includes("この部屋、どう組む？"));
  await broken.context.close();
}

// ---- プログラミング ---------------------------------------------------------
//
// 案内は「光って いる 所を 押す・手が 動く 所まで 引く」だけで 終わりまで 行けるか を、本当に その とおりに 動かして 見る。

{
  const enter = async (one, level, hash = "#/program/free") => {
    await one.page.goto(BASE + hash, { waitUntil: "domcontentloaded" });
    if (level) {
      await one.page.evaluate(l => localStorage.setItem("program.level", l), level);
      await one.page.reload({ waitUntil: "domcontentloaded" });
    }
    await one.page.waitForSelector("#view-program .blocklySvg", { timeout: 30000 });
    await one.page.waitForTimeout(400);
  };

  /** 案内の 光を たどって、練習の n 番目を 終わりまで 進める。slip = その 手順で 1 回ずつ、となりの ブロックを 押して しまう */
  const follow = async (p, n, touch, slip = null, look = null) => {
    const slipped = new Set();
    // 案内の あいだは「作り方」が 出ない。やめて から えらぶ
    if (!await p.locator("#pg-how").isVisible()) await p.locator("#pg-guide button").filter({ hasText: /やめる|このまま|Quit|Play with/ }).first().click();
    await p.click("#pg-how");
    await p.locator(".pg-dialog .pg-card").nth(n).click();
    await p.waitForTimeout(500);
    const hit = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const went = [];
    for (let i = 0; i < 40; i += 1) {
      // 光って いる 所を 押す。棚を 送って いる あいだなど、光って いない ときは 待つ
      await p.waitForFunction(() => /^(end|key|show)/.test(document.querySelector("#pg-guide").dataset.key) || document.querySelector(".pg-ring").classList.contains("is-on"), null, { timeout: 5000 }).catch(() => {});
      const at = await p.evaluate(() => {
        const ring = document.querySelector(".pg-ring").getBoundingClientRect(), hand = document.querySelector(".pg-hand").style;
        return { key: document.querySelector("#pg-guide").dataset.key, said: document.querySelector(".pg-guide-said").innerText,
          x: parseFloat(hand.left), y: parseFloat(hand.top), dx: parseFloat(hand.getPropertyValue("--dx")), dy: parseFloat(hand.getPropertyValue("--dy")),
          cx: ring.x + ring.width / 2, cy: ring.y + ring.height / 2 };
      });
      if (at.key === "end") return "";
      // はじめに できあがりを 見せる。「作ってみる」を 押すと 手順が 始まる
      if (at.key === "show") { await p.locator("#pg-guide .pg-main-btn").click(); await p.waitForTimeout(500); continue; }
      if (look) await look(at.key);
      went.push(at.key);
      if (went.slice(-6).length === 6 && went.slice(-6).every(k => k === at.key)) return went.slice(-9).join(" ");
      if (/^near|^add\d+false/.test(at.key)) {
        await p.mouse.move(at.x, at.y);
        await p.mouse.down();
        await p.mouse.move(at.x + 30, at.y + 4, { steps: 3 });
        await p.mouse.move(at.x + at.dx, at.y + at.dy, { steps: 8 });
        await p.waitForTimeout(60);
        await p.mouse.up();
      } else if (at.key.startsWith("set")) {
        await hit(at.cx, at.cy);
        await p.waitForTimeout(350);
        const number = at.said.match(/[、,] ?\n*(?:to )?(-?\d+)に/), word = at.said.match(/「([^」]+)」を/);
        if (number) {
          const box = p.locator("dialog[open] input");
          if (await box.count()) await box.fill(number[1]);
          else { await p.keyboard.press("Control+A"); await p.keyboard.type(number[1]); }
          await p.keyboard.press("Enter");
        } else if (word) {
          await p.locator(".blocklyDropDownDiv .blocklyMenuItem").filter({ hasText: new RegExp("^\\s*" + word[1] + "\\s*$") }).first().click({ timeout: 5000 });
        }
      } else if (at.key.startsWith("key") && !touch) await p.keyboard.press(/スペ|space/i.test(at.said) ? "Space" : "ArrowRight");
      else if (slip && slip.test(at.key) && !slipped.has(at.key)) { slipped.add(at.key); await hit(at.x, at.y + 100); }
      else await hit(at.x, at.y);
      await p.waitForTimeout(400);
    }
    return went.slice(-9).join(" ");
  };

  // はじめて 開いた 子。段階を 聞かれ、えらぶと 1 つ目の 練習が 始まる
  const first = await newPage(1280, 800);
  const outside = [];
  first.page.on("request", q => {
    // 手元の replica（localhost・127.0.0.1）への 問い合わせは、もとから ある カウンターの もの
    if (/^(data|blob):/.test(q.url()) || /(^|\.)localhost$|^127\.0\.0\.1$/.test(new URL(q.url()).hostname)) return;
    outside.push(q.url());
  });
  await enter(first);
  const fp = first.page;
  // まず「これは 何か」を 動きで 見せる
  const seen = () => fp.evaluate(() => ({ key: document.querySelector("#pg-guide").dataset.key, lit: document.querySelectorAll("#pg-ws .pg-lit").length, picture: document.querySelector("#pg-canvas").toDataURL(), blocks: document.querySelectorAll("#pg-ws .blocklySvg .blocklyBlockCanvas .blocklyDraggable:not(.blocklyShadow)").length }));
  const early = await seen();
  let lit = 0, moving = false;
  for (let i = 0; i < 20 && !(lit && moving); i += 1) { await fp.waitForTimeout(250); const now = await seen(); lit += now.lit; moving = moving || now.picture !== early.picture; }
  check("a first visit starts by showing blocks light up and move the robot", early.key === "intro" && early.blocks >= 5 && lit > 0 && moving, JSON.stringify({ key: early.key, blocks: early.blocks, lit, moving }));
  await fp.locator("#pg-guide .pg-main-btn").click();
  await fp.waitForTimeout(400);
  check("then it asks which grades it is for", (await fp.locator("#pg-guide .pg-guide-level, #pg-guide button").count()) >= 3
    && (await fp.locator("#pg-guide").getAttribute("data-key")) === "ask");
  await fp.locator("#pg-guide").getByText("1・2年生").first().click();
  await fp.waitForTimeout(400);
  check("before making something, a child sees what it will be", (await fp.locator("#pg-guide").getAttribute("data-key")) === "show" && await fp.locator(".pg.is-demo").count() === 1);
  await fp.locator("#pg-guide .pg-main-btn").click();
  await fp.waitForTimeout(700);
  check("what was only shown is not saved as the child's work", (await fp.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("program.item.") && /mo_move|lo_sayfor/.test(localStorage.getItem(k))).length)) === 0);
  check("picking a grade starts the first lesson, and points at the first thing to touch",
    (await fp.evaluate(() => localStorage.getItem("program.level"))) === "low" && await fp.locator(".pg-ring").isVisible());
  let stuck = await follow(fp, 0, false);
  check("on a computer, doing what the light shows finishes a grade 1-2 lesson", stuck === "", stuck);
  check("a finished lesson is remembered",
    (await fp.evaluate(() => JSON.parse(localStorage.getItem("program.done") || "[]").length)) === 1);
  check("nothing on the programming page talks to another server", outside.length === 0, outside.slice(0, 3).join(" "));
  await first.context.close();

  // スマホ。数を 変える・えらぶ・キーを 押すまで ある 練習
  const hand = await newPage(390, 664, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await enter(hand, "mid");
  stuck = await follow(hand.page, 1, true);
  check("on a phone, doing what the light shows finishes a grade 3-4 lesson with menus and keys", stuck === "", stuck);
  await hand.context.close();

  // 1 画面で 終わる: 舞台・案内・始める・ブロックと 棚が いつも 見えて、画面も 動かない（行ったり来たりさせない。2026-12-27）
  for (const [name, w, h, level, n] of [["an upright tablet", 820, 1106, "mid", 1], ["a tablet on its side", 1180, 740, "low", 2], ["a phone", 390, 664, "low", 2]]) {
    const one = await newPage(w, h, { hasTouch: true, isMobile: true });
    await enter(one, level);
    const away = [];
    stuck = await follow(one.page, n, true, null, async key => {
      away.push(...await one.page.evaluate(k => {
        const out = ["#pg-canvas", "#pg-guide", "#pg-flag", "#pg-ws", ".blocklyFlyout", ".blocklyToolbox"].filter(s => {
          const r = document.querySelector(s).getBoundingClientRect();
          return !(r.width && r.height && r.top >= -2 && r.left >= -2 && r.bottom <= innerHeight + 2 && r.right <= innerWidth + 2);
        }).map(s => `${k} ${s}`);
        window.pgAt ??= scrollY;
        if (window.pgAt !== scrollY) out.push(`${k} scrolled`);
        return out;
      }, key));
    });
    check(`on ${name}, a whole lesson fits on one screen that never moves`, stuck === "" && away.length === 0, stuck || away.slice(0, 5).join(" | "));
    await one.context.close();
  }

  // 独立レビューで 見つかった こわれかた（2026-12-27）: 途中で 離れると 案内が 消えた・見せて いる 間に 作品の ボタンが 押せた・棚を 横に なでると ブロックが 出た
  const pad = await newPage(1024, 690, { hasTouch: true, isMobile: true });
  await enter(pad, "low");
  const pp = pad.page, guideKey = () => pp.locator("#pg-guide").getAttribute("data-key");
  const away = async () => { for (const h of ["#/", "#/program/free"]) { await pp.evaluate(x => { location.hash = x; }, h); await pp.waitForTimeout(500); } };
  await pp.click("#pg-how");
  await pp.locator(".pg-dialog .pg-card").first().click();
  await pp.waitForTimeout(400);
  check("while a finished example is shown, it cannot be saved or renamed", !await pp.locator("#pg-projects").isVisible() && !await pp.locator("#pg-name").isVisible());
  const stageTop = async () => Math.round((await pp.locator("#pg-canvas").boundingBox()).y), high = await stageTop();
  await away();
  const back1 = await guideKey();
  await pp.locator("#pg-guide .pg-main-btn").click();
  await pp.waitForFunction(() => document.querySelector(".pg-ring")?.classList.contains("is-on"));
  const spot = await pp.evaluate(() => { const h = document.querySelector(".pg-hand").style; return [parseFloat(h.left), parseFloat(h.top)]; });
  await pp.touchscreen.tap(...spot);
  await pp.waitForTimeout(600);
  const back2 = await guideKey();
  await away();
  check("leaving in the middle of a lesson and coming back goes on from the same place", back1 === "show" && back2 === "add1" && (await guideKey()) === "add1" && await pp.locator("#pg-guide").isVisible(), [back1, back2, await guideKey()].join(" "));
  check("the stage stays at the same height through a lesson", (await stageTop()) === high, `${high} → ${await stageTop()}`);
  const inShelf = () => pp.evaluate(() => [document.querySelector(".blocklyFlyout .blocklyBlockCanvas").getAttribute("transform"), document.querySelectorAll("#pg-ws .blocklyDraggable:not(.blocklyFlyout *)").length]);
  // 横に はみ出す 数の ブロックが ある 種類で 見る
  await pp.locator("#pg-guide button").filter({ hasText: "やめる" }).click();
  await pp.locator(".blocklyToolboxCategory").nth(1).tap();
  await pp.waitForTimeout(300);
  const shelf = await pp.locator(".blocklyFlyout").boundingBox(), was = await inShelf();
  const finger = await pad.context.newCDPSession(pp);
  const touch = (type, points) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  await touch("touchStart", [{ x: shelf.x + shelf.width * 0.7, y: shelf.y + 40 }]);
  for (let i = 1; i <= 8; i += 1) await touch("touchMove", [{ x: shelf.x + shelf.width * (0.7 - 0.06 * i), y: shelf.y + 40 }]);
  await touch("touchEnd", []);
  await pp.waitForTimeout(300);
  const now2 = await inShelf();
  check("stroking the shelf sideways moves the shelf and takes no block out", now2[0] !== was[0] && now2[1] === was[1], JSON.stringify([was, now2]));
  await pad.context.close();

  // ちがう ブロックを 出して しまっても、つぎに 押す 所は 画面の 中に 出る（CI で ときどき 落ちた。2026-12-27）
  const low = await newPage(375, 553, { hasTouch: true, isMobile: true });
  await enter(low, "mid");
  stuck = await follow(low.page, 1, true, /^add[25]true$/);
  check("on a short phone screen, a lesson can still be finished after taking out wrong blocks", stuck === "", stuck);
  await low.context.close();

  // お手本を 全部 開いて 動かす（まちがいは pageerror で 落ちる）
  const make = await newPage(1280, 800);
  await enter(make, "high");
  const mp = make.page;
  await mp.locator("#pg-guide button").last().click().catch(() => {});
  const picture = () => mp.evaluate(() => document.querySelector("#pg-canvas").toDataURL());
  await mp.click("#pg-projects");
  const samples = mp.locator(".pg-dialog .pg-card").filter({ has: mp.locator(".pg-tag") });
  const many = await samples.count();
  await mp.keyboard.press("Escape");
  const still = [];
  for (let i = 0; i < many; i += 1) {
    await mp.click("#pg-projects");
    await samples.nth(i).click();
    await mp.waitForTimeout(150);
    const before = await picture();
    await mp.click("#pg-flag");
    const box = await mp.locator("#pg-canvas").boundingBox();
    let moved = false;
    for (let n = 0; n < 12 && !moved; n += 1) {
      // 楽器や 絵かきは 押して 動く
      await mp.mouse.move(box.x + box.width * (0.15 + 0.06 * n), box.y + box.height * 0.65);
      await mp.mouse.down();
      await mp.mouse.move(box.x + box.width * (0.19 + 0.06 * n), box.y + box.height * 0.6, { steps: 3 });
      await mp.waitForTimeout(90);
      moved = (await picture()) !== before;
      await mp.mouse.up();
    }
    if (!moved) still.push(await mp.locator("#pg-name").innerText());
    await mp.click("#pg-stop");
  }
  check("every example opens and moves", many >= 23 && still.length === 0, still.join(" / ") || `${many} 本`);

  // 自分で 作る: 新しい 作品 → 押して 出す → 動く → 読み込み直しても 残る
  await mp.click("#pg-projects");
  check("the makers of the borrowed art and parts are named on the page", (await mp.locator('.pg-dialog a[href="/THIRD-PARTY-NOTICES.txt"]').count()) === 1);
  await mp.locator(".pg-dialog .btn-main, .pg-dialog .pg-main-btn").first().click();
  await mp.waitForTimeout(300);
  const blocks = () => mp.evaluate(() => document.querySelector("#pg-ws .blocklySvg .blocklyBlockCanvas").querySelectorAll(".blocklyDraggable:not(.blocklyShadow)").length);
  const shelfBlock = text => mp.locator("#pg-ws .blocklyFlyout .blocklyDraggable").filter({ hasText: text }).first();
  await mp.locator(".blocklyToolboxCategory").nth(3).click();
  await mp.waitForTimeout(400);
  await shelfBlock("が押された").click({ position: { x: 14, y: 30 } });
  await mp.locator(".blocklyToolboxCategory").nth(0).click();
  await mp.waitForTimeout(400);
  await shelfBlock("歩").click({ position: { x: 8, y: 14 } });
  await mp.waitForTimeout(300);
  const twoOut = await mp.evaluate(() => document.querySelector("#pg-ws .blocklySvg .blocklyBlockCanvas").querySelectorAll(":scope > .blocklyDraggable").length);
  check("tapped blocks come out and join up", twoOut === 1 && (await blocks()) >= 2, `かたまり ${twoOut}`);
  const x = () => mp.locator(".pg-prop:not(.is-name) input").first().inputValue();
  const from = await x();
  await mp.click("#pg-flag");
  await mp.waitForTimeout(300);
  check("start runs them", Number(await x()) === Number(from) + 10, `${from} → ${await x()}`);
  await mp.waitForTimeout(900);
  await mp.reload({ waitUntil: "domcontentloaded" });
  await mp.waitForSelector("#view-program .blocklySvg", { timeout: 30000 });
  await mp.waitForTimeout(500);
  check("the work is still there after reloading", (await blocks()) >= 2, `${await blocks()} 個`);

  // 絵を 描いて 足す
  const cast = await mp.locator("#pg-sprites .pg-thumb").count();
  await mp.locator(".pg-add").first().click();
  await mp.locator(".pg-pick-draw").click();
  const paper = await mp.locator("dialog[open] canvas").first().boundingBox();
  await mp.mouse.move(paper.x + paper.width * 0.3, paper.y + paper.height * 0.3);
  await mp.mouse.down();
  await mp.mouse.move(paper.x + paper.width * 0.6, paper.y + paper.height * 0.6, { steps: 6 });
  await mp.mouse.up();
  await mp.screenshot({ path: `${shots}/program-paint.png` });
  await mp.locator("dialog[open] .pg-main-btn, dialog[open] .btn-main").last().click();
  await mp.waitForTimeout(500);
  check("a picture you draw becomes a character", (await mp.locator("#pg-sprites .pg-thumb").count()) === cast + 1);

  // ファイルに 出して、それを 開く
  await mp.click("#pg-projects");
  const [file] = await Promise.all([mp.waitForEvent("download"), mp.locator("dialog[open]").getByText("ファイルに").first().click()]);
  const path = await file.path();
  if (!(await mp.locator("dialog[open]").count())) await mp.click("#pg-projects");
  await mp.locator("dialog[open] input[type=file]").setInputFiles({ name: "a.json", mimeType: "application/json", buffer: readFileSync(path) });
  await mp.waitForTimeout(700);
  check("a project saved to a file opens again", (await mp.locator("#pg-sprites .pg-thumb").count()) === cast + 1 && (await blocks()) >= 0
    && (await mp.locator("dialog[open]").count()) === 0);

  // 外から 来た ファイルが こわれて いても、いまの 作品は そのまま
  await mp.click("#pg-projects");
  await mp.locator("dialog[open] input[type=file]").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from("{\"x\":1") });
  await mp.waitForTimeout(400);
  await mp.keyboard.press("Escape");
  await mp.keyboard.press("Escape");
  check("a broken file changes nothing", (await mp.locator("#pg-sprites .pg-thumb").count()) === cast + 1);

  // 独立レビューで 見つかった こわれかた（2026-12-27）を くり返さない
  await mp.click("#pg-projects");
  await mp.locator("dialog[open] .pg-row button").nth(1).click();
  await mp.waitForTimeout(300);
  await mp.locator(".pg-prop.is-name input").fill("たろう");
  await mp.keyboard.press("Tab");
  await mp.waitForTimeout(150);
  check("in a copy of a project, renaming a character changes that copy", (await mp.locator("#pg-sprites").innerText()).includes("たろう"));
  while ((await mp.locator("#pg-sprites .pg-thumb").count()) > 2) {
    const n = await mp.locator("#pg-sprites .pg-thumb").count();
    await mp.locator("#pg-sprites .pg-thumb").first().click();
    await mp.locator(".pg-prop-btns .btn-danger").click();
    await mp.locator("dialog[open] .btn-danger").click();
    await mp.waitForFunction(k => document.querySelectorAll("#pg-sprites .pg-thumb").length < k, n, { timeout: 5000 });
  }
  check("even the last character can be deleted", (await mp.locator("#pg-sprites .pg-thumb").count()) === 2);
  await mp.click("#pg-projects");
  await mp.evaluate(() => { location.hash = "#/"; });
  await mp.waitForTimeout(400);
  check("leaving the page closes its window", (await mp.locator("dialog").count()) === 0);
  await mp.evaluate(() => { location.hash = "#/program/free"; });
  await mp.waitForSelector("#view-program .blocklySvg", { timeout: 30000 });
  await mp.waitForTimeout(300);
  await mp.click("#pg-projects");
  await mp.locator(".pg-dialog .pg-card").filter({ hasText: "九九" }).first().click();
  await mp.click("#pg-flag");
  await mp.waitForSelector("#pg-ask:not(.is-hidden)", { timeout: 10000 });
  await mp.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await mp.waitForTimeout(500);
  check("the box for an answer stays when the colours change", await mp.locator("#pg-ask").isVisible());
  await mp.click("#pg-stop");
  await mp.evaluate(() => { document.documentElement.dataset.theme = "light"; });
  await mp.waitForTimeout(400);

  const bad = [...await contrastSweep(mp)];
  await mp.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  bad.push(...await contrastSweep(mp));
  check("the programming page is readable in light and dark", bad.length === 0, JSON.stringify(bad.slice(0, 4)));
  await make.context.close();

  // 指で 押す ところの 大きさ（スマホ。ブロック・舞台・窓）
  // 数を 直す 窓は スマホの ときだけ 出るので、スマホと 名のる
  const small = await newPage(320, 640, { hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
  await enter(small, "low");
  const tiny = () => small.page.evaluate(() => [...document.querySelectorAll("#view-program button, dialog[open] button, dialog[open] input:not([type=file]), #view-program input:not([type=file]), #view-program .blocklyToolboxCategory")]
    .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden")
    .map(e => { const r = (e.type === "checkbox" && e.closest("label") || e).getBoundingClientRect(); return { r, n: e.id || e.className || e.textContent.slice(0, 10) }; })
    .filter(({ r }) => Math.min(r.width, r.height) < 43.5).map(({ r, n }) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`));
  await small.page.locator(".blocklyToolboxCategory").first().tap();
  await small.page.waitForTimeout(400);
  check("the shelf stays open, even after pressing the same kind twice",
    await small.page.evaluate(() => { const e = document.querySelector(".blocklyFlyout"); return getComputedStyle(e).display !== "none" && e.querySelectorAll(".blocklyDraggable").length > 0; }));
  await small.page.locator(".blocklyFlyout .blocklyDraggable").first().tap({ position: { x: 8, y: 12 } });
  await small.page.waitForTimeout(400);
  await small.page.locator(".blocklySvg .blocklyBlockCanvas .blocklyNumberField").first().tap();
  await small.page.locator("dialog[open] input").fill("１２０");
  await small.page.locator("dialog[open] button[type=submit]").click();
  await small.page.waitForTimeout(300);
  check("a number typed in full-width digits is taken",
    await small.page.evaluate(() => document.querySelector(".blocklySvg .blocklyBlockCanvas").textContent.includes("120")));
  const little = [...await tiny()];
  await small.page.click("#pg-morebtn");
  little.push(...await tiny());
  await small.page.click("#pg-morebtn");
  for (const id of ["#pg-how", "#pg-level", "#pg-projects"]) {
    await small.page.click(id);
    await small.page.waitForTimeout(200);
    little.push(...await tiny());
    await small.page.keyboard.press("Escape");
    await small.page.waitForTimeout(150);
  }
  check("everything to press on the programming page is at least 44px on a phone", little.length === 0, [...new Set(little)].slice(0, 5).join(" | "));
  await small.context.close();
}

await browser.close();

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
