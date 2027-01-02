/**
 * ふりがなの検算。日本語の辞書の漢字に、1 つ残らず読みが書いてあるかを見る。
 *
 * 読みぬけは画面では「ルビの無い漢字」になるだけで、書いた大人は気づかない。
 * 読めない子だけが困るので、ここで落とす。
 */
import assert from "node:assert/strict";
import { fitCounts, plain, rubyHtml } from "../src/todo_app_frontend/src/ruby.js";
import { coreJa } from "../src/todo_app_frontend/src/i18n-core.js";
import { drillJa } from "../src/todo_app_frontend/src/i18n-drill.js";
import { drillWordJa } from "../src/todo_app_frontend/src/i18n-drill-word.js";
import { shogiJa } from "../src/todo_app_frontend/src/i18n-shogi.js";
import { chessJa } from "../src/todo_app_frontend/src/i18n-chess.js";
import { skyJa } from "../src/todo_app_frontend/src/i18n-sky.js";
import { asobiJa } from "../src/todo_app_frontend/src/i18n-asobi.js";
import { solidJa } from "../src/todo_app_frontend/src/i18n-solid.js";
import { programJa } from "../src/todo_app_frontend/src/i18n-program.js";
import { ballJa } from "../src/todo_app_frontend/src/i18n-ball.js";
import { craftJa } from "../src/todo_app_frontend/src/i18n-craft.js";
import { cleanJa } from "../src/todo_app_frontend/src/i18n-clean.js";

const JA = { ...coreJa, ...drillJa, ...drillWordJa, ...shogiJa, ...chessJa, ...skyJa, ...asobiJa, ...solidJa, ...programJa, ...ballJa, ...craftJa, ...cleanJa };
const bad = [];
let marks = 0;

for (const [key, text] of Object.entries(JA)) {
  const rest = text.replace(/(?:｜[^｜《》]+|[一-龥々]+)《[ぁ-ん]+》/g, () => { marks += 1; return ""; });
  if (/[一-龥々]/.test(rest)) bad.push(key + ": 読みの無い漢字がある  " + rest);
  if (/[《》｜]/.test(rest)) bad.push(key + ": 読みの書き方がちがう  " + rest);
  // 分かち書きに戻っていないか（かなと漢字の間の半角空白）。曜日の並びだけは、空白で区切った一覧
  if (key !== "dr_weekdays" && /[ぁ-ん、。] [ぁ-ん一-龥]/.test(plain(text))) bad.push(key + ": ことばの間に空白がある  " + plain(text));
}

assert.equal(plain("算数《さんすう》のお話《はなし》"), "算数のお話");
assert.equal(rubyHtml("算数《さんすう》"),
  '<ruby-text><ruby>算数<rt aria-hidden="true" data-r="さんすう"></rt></ruby></ruby-text>');
assert.equal(rubyHtml("ドリル"), "ドリル");
// ことばの切れ目（将棋とチェスの説明が「動か／したい駒」で折れていた）
const cut = text => rubyHtml(text).split("<wbr>").map(part => [...part.matchAll(/(?:^|>)([^<>]+)/g)].map(m => m[1]).join("")).join("|");
assert.equal(cut("動《うご》かしたい駒《こま》を押《お》してね。"), "動かしたい|駒を|押してね。");
assert.equal(cut("あと1回《かい》で引《ひ》き分《わ》けです"), "あと|1回で|引き分けです");
assert.equal(cut("お互《たが》いにお手本《てほん》を見《み》る"), "お互いにお手本を|見る");

// 数で読みが変わるもの
const reads = (text, want) => assert.equal(fitCounts(text), want);
for (const [n, yomi] of [[1, "ぷん"], [2, "ふん"], [3, "ぷん"], [4, "ぷん"], [5, "ふん"], [6, "ぷん"], [7, "ふん"], [8, "ぷん"], [9, "ふん"], [10, "ぷん"], [15, "ふん"], [30, "ぷん"]]) {
  reads(n + "分《ふん》", n + "分《" + yomi + "》");
}
for (const [n, yomi] of [[1, "ぽん"], [2, "ほん"], [3, "ぼん"], [4, "ほん"], [5, "ほん"], [6, "ぽん"], [7, "ほん"], [8, "ぽん"], [9, "ほん"], [10, "ぽん"]]) {
  reads(n + "本《ほん》", n + "本《" + yomi + "》");
}
reads("1日《にち》", "｜1日《いちにち》");
reads("1日《ついたち》", "｜1日《ついたち》");
reads("2日《にち》", "｜2日《ふつか》");
reads("20日《ついたち》", "｜20日《はつか》");
reads("12日《ついたち》", "12日《にち》");
reads("30日《にち》", "30日《にち》");
reads("1人《にん》", "｜1人《ひとり》");
reads("2人《にん》", "｜2人《ふたり》");
reads("5人《にん》", "5人《にん》");
for (const [n, yomi] of [[100, "ぽん"], [1000, "ぼん"], [10000, "ほん"]]) reads(n + "本《ほん》", n + "本《" + yomi + "》");
for (const [n, yomi] of [[2, "はこ"], [3, "ぱこ"], [4, "はこ"], [5, "はこ"], [6, "ぱこ"], [7, "はこ"], [8, "ぱこ"], [9, "はこ"], [10, "ぱこ"]]) {
  reads(n + "箱《はこ》", n + "箱《" + yomi + "》");
}
assert.equal(plain(fitCounts("2日《にち》間《かん》")), "2日間");
// 組み立てた文を別の文に入れると 2 回通る。2 回目で形が変わらないこと
for (const text of ["1日《ついたち》", "2日《にち》", "20日《にち》", "1人《にん》", "2人《にん》", "3分《ふん》", "6箱《はこ》"]) {
  const once = fitCounts(text);
  assert.equal(fitCounts(once), once);
}

if (bad.length) {
  bad.forEach(line => console.log("FAIL  " + line));
  process.exit(1);
}
console.log("ok    " + Object.keys(JA).length + " 文 / 読み " + marks + " 個");
