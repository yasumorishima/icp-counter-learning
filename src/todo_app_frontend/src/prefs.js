/**
 * 端末に のこす 画面の 設定（ことば・明るさ・ふりがな）。
 *
 * サイトの 名前が 変わる 前は、別の 名前の キーで 保存して いた。
 * 前から 使って いる 人の 設定が 消えない ように、見つけたら 今の 名前へ 引きつぐ。
 */
const PREFIX = "site.";

/** 保存できない 環境では null */
export function readPref(name) {
  try {
    const now = localStorage.getItem(PREFIX + name);
    if (now !== null) return now;
    const old = Object.keys(localStorage).find(key => new RegExp("^[a-z]+\\." + name + "$").test(key));
    if (!old) return null;
    const value = localStorage.getItem(old);
    localStorage.setItem(PREFIX + name, value);
    localStorage.removeItem(old);
    return value;
  } catch (error) {
    return null;
  }
}

/** 保存できなくても、その場の 切り替えは 効く */
export function savePref(name, value) {
  try {
    localStorage.setItem(PREFIX + name, value);
  } catch (error) {
    /* 何も しない */
  }
}
