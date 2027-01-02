/**
 * 表示言語。いまは 英語と 日本語 の 2 つ。
 *
 * 辞書は 画面ごとに 別ファイルへ 分けてある（core / drill / drill-word / shogi / chess / sky / asobi / solid / program / clean / ball / craft）。
 * 新しい言語を 足すときは LANGS に 1 行、各辞書に 1 ブロック 足す。
 *
 * 使いかた:
 *   import { t } from "./i18n";
 *   el.textContent = t("c_pickTitle");
 *   el.textContent = t("dr_scoreOf", 10, 8);   // {0} {1} を 順に 置き換える
 *
 * 日本語の文には「算数《さんすう》」の形で読みが書いてある（ruby.js）。出し方で使い分ける:
 *   t()  読みを取った文。aria-label・canvas・<option> など、ルビの置けない所
 *   tm() 読みの付いたままの文。setRuby(el, tm(...)) で画面に出す
 *   th() <ruby> にした HTML。innerHTML に組み込むとき
 */

import { coreEn, coreJa } from "./i18n-core";
import { drillEn, drillJa } from "./i18n-drill";
import { drillWordEn, drillWordJa } from "./i18n-drill-word";
import { shogiEn, shogiJa } from "./i18n-shogi";
import { chessEn, chessJa } from "./i18n-chess";
import { skyEn, skyJa } from "./i18n-sky";
import { asobiEn, asobiJa } from "./i18n-asobi";
import { solidEn, solidJa } from "./i18n-solid";
import { programEn, programJa } from "./i18n-program";
import { cleanEn, cleanJa } from "./i18n-clean";
import { ballEn, ballJa } from "./i18n-ball";
import { craftEn, craftJa } from "./i18n-craft";
import { fitCounts, plain, rubyHtml } from "./ruby";
import { readPref, savePref } from "./prefs";

export const LANGS = [
  { code: "en", label: "English" },
  { code: "ja", label: "日本語" },
];

/** 右から左に書く言語。いまは 無い（増やしたときのために 残す） */
export const RTL = [];

const DICT = {
  en: { ...coreEn, ...drillEn, ...drillWordEn, ...shogiEn, ...chessEn, ...skyEn, ...asobiEn, ...solidEn, ...programEn, ...cleanEn, ...ballEn, ...craftEn },
  ja: { ...coreJa, ...drillJa, ...drillWordJa, ...shogiJa, ...chessJa, ...skyJa, ...asobiJa, ...solidJa, ...programJa, ...cleanJa, ...ballJa, ...craftJa },
};

export function detectLang() {
  const saved = readPref("lang");
  if (saved && DICT[saved]) return saved;
  const candidates =
    navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || "en"];
  for (const candidate of candidates) {
    const base = String(candidate).toLowerCase().split("-")[0];
    if (DICT[base]) return base;
  }
  return "en";
}

export function saveLang(code) {
  savePref("lang", code);
}

let current = "en";
const listeners = [];

export function currentLang() {
  return current;
}

/** 言語を変える。登録した人へ 知らせるので、描き直しは 受け取った側でする */
export function setLang(code) {
  current = DICT[code] ? code : "en";
  for (const fn of listeners) {
    try {
      fn(current);
    } catch (error) {
      console.error("言語の切り替えで失敗しました", error);
    }
  }
  return current;
}

/** 言語が変わったら 呼んでほしい関数を 登録する */
export function onLangChange(fn) {
  listeners.push(fn);
}

/**
 * 文言を引く。日本語に無いキーは 英語へ落とし、それも無ければ キーをそのまま返す
 * （出し忘れが 画面で すぐ 分かるように、空文字にはしない）。
 */
export function tm(key, ...args) {
  const dict = DICT[current] || DICT.en;
  const template = dict[key] !== undefined ? dict[key] : DICT.en[key];
  if (typeof template !== "string") return key;
  return fitCounts(template.replace(/\{(\d+)\}/g, (_, i) => (args[i] !== undefined ? args[i] : "")));
}

/** 読みを取った文 */
export function t(key, ...args) {
  return plain(tm(key, ...args));
}

/** <ruby> にした HTML。args は escape 済みのものだけ */
export function th(key, ...args) {
  return rubyHtml(tm(key, ...args));
}

/** 検算用。どの言語にも 同じキーが あるかを 見る */
export function dictKeys(code) {
  return Object.keys(DICT[code] || {});
}
