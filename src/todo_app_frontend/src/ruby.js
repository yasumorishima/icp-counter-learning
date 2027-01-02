/**
 * ふりがな（ルビ）。
 *
 * 辞書には「算数《さんすう》」の形で、漢字のすぐ後ろに読みを書く（青空文庫と同じ書き方）。
 * 《 》の前に続く漢字のまとまりが、その読みの付く字になる。
 * 漢字以外も含めるときは「｜2日《ふつか》」のように、始まりに ｜ を置く。
 *
 * 読みは辞書に書いてあるので、外のサービスには問い合わせない（圏外でも出る・待たない）。
 *
 * 読みは <rt> の中の字ではなく data-r に持たせ、style.css の rt::before で描く。
 * 字として入れると textContent が「算数さんすう」になり、読み上げが 2 回読み、
 * 写した文にも読みが混ざる。
 */

/**
 * 出す文は <ruby-text> 1 つに包む。flex や grid の箱に字を直に置くと、<ruby> が 1 つずつ別の並びになり、
 * 字の間が空いたり縦に積まれたりするため。<span> だと「.xx span」の見た目が当たってしまう。
 */
const BOX = "ruby-text";

const KANJI = "一-龥々〆";
const MARK = new RegExp("(?:｜([^｜《》]+)|([" + KANJI + "]+))《([^《》]*)》", "g");
// ｜ の付いたものは、もう直してある（組み立てた文を別の文に入れると、2 回通る）
const COUNTED = /(｜?)(\d+)(分|本|日|人|箱)《([^《》]*)》/g;

const DAYS = {
  2: "ふつか", 3: "みっか", 4: "よっか", 5: "いつか", 6: "むいか", 7: "なのか",
  8: "ようか", 9: "ここのか", 10: "とおか", 14: "じゅうよっか", 20: "はつか", 24: "にじゅうよっか",
};

/**
 * 数で読みが変わるもの（3分《ぷん》・5分《ふん》・2日《ふつか》・1人《ひとり》）を、入った数に合わせる。
 * 1日だけは意味で変わる。日付は辞書に《ついたち》と書き、日数は《にち》と書く。
 */
function fitCount(all, done, digits, unit, yomi) {
  if (done) return all;
  const n = Number(digits);
  const tail = n % 10;
  if (unit === "分") return digits + "分《" + ([0, 1, 3, 4, 6, 8].includes(tail) ? "ぷん" : "ふん") + "》";
  if (unit === "本") return digits + "本《" + (tail === 3 || n % 10000 === 1000 ? "ぼん" : n && n % 10000 === 0 ? "ほん" : [0, 1, 6, 8].includes(tail) ? "ぽん" : "ほん") + "》";
  if (unit === "箱") return digits + "箱《" + ([0, 3, 6, 8].includes(tail) ? "ぱこ" : "はこ") + "》";
  if (unit === "人") {
    if (n === 1) return "｜1人《ひとり》";
    if (n === 2) return "｜2人《ふたり》";
    return all;
  }
  if (n === 1) return "｜1日《" + (yomi === "ついたち" ? "ついたち" : "いちにち") + "》";
  if (DAYS[n]) return "｜" + n + "日《" + DAYS[n] + "》";
  return digits + "日《にち》";
}

/** 数を入れ終わった文の、数え方の読みを直す */
export function fitCounts(marked) {
  return String(marked).replace(COUNTED, fitCount);
}

/** 読みを取った、漢字だけの文。読み上げの名前・canvas・<option> など、ルビの置けない所に使う */
export function plain(marked) {
  return String(marked).replace(MARK, (_, wide, kanji) => wide || kanji);
}

/**
 * ことばの切れ目（文節の頭）。<ruby> が間に入ると、ブラウザの auto-phrase は「動か／したい」のように途中で折る。
 * かなの後ろに漢字・カタカナ・数字が来る所と、句読点の後ろを切れ目とみる。「お手本」「引き分け」「取り出す」の中では切らない。
 */
const PHRASE = /(?<=[ぁ-ん])(?<![おご])(?<!》[いきしちみりけれめびぎ])(?=[｜一-龥々〆ァ-ヴA-Za-z0-9✕])|(?<=を)(?=[ぁ-ん])|(?<=[、。！？：　])(?![、。！？：　」）])/;
// 文節のまとまり。中で折らないのは style.css で決めた画面だけ（ほかでは何も変わらない）
const UNIT = "ruby-unit";
// これより長い文節は、せまい画面に入らないことがあるので、折ってよい
const LONGEST = 12;

/** 文を、まとまり [字, 中で折らないか] に分ける。タグの混ざった文は、タグをまたがないように分けない */
function units(text) {
  const parts = text.includes("<") ? [text] : text.split(PHRASE);
  return parts.map(part => [part, parts.length > 1 && part.includes("《") && plain(part).length <= LONGEST]);
}

/** <ruby> にした HTML。わたす文は、辞書の文か、escape 済みのものだけにする */
export function rubyHtml(marked) {
  const text = String(marked);
  if (text.search(MARK) < 0) return text;
  return "<" + BOX + ">" + units(text).map(([part, whole]) => {
    const html = part.replace(MARK, (_, wide, kanji, yomi) =>
      "<ruby>" + (wide || kanji) + '<rt aria-hidden="true" data-r="' + yomi + '"></rt></ruby>');
    return whole ? "<" + UNIT + ">" + html + "</" + UNIT + ">" : html;
  }).join("<wbr>") + "</" + BOX + ">";
}

/** el の中身を、ルビ付きの文にする（textContent の代わり） */
export function setRuby(el, marked) {
  const text = String(marked);
  if (text.search(MARK) < 0) {
    el.textContent = text;
    return;
  }
  const box = document.createElement(BOX);
  units(text).forEach(([part, whole], n) => {
    if (n) box.append(document.createElement("wbr"));
    const to = whole ? document.createElement(UNIT) : box;
    let at = 0;
    for (const m of part.matchAll(MARK)) {
      if (m.index > at) to.append(part.slice(at, m.index));
      const ruby = document.createElement("ruby");
      const rt = document.createElement("rt");
      rt.setAttribute("aria-hidden", "true");
      rt.dataset.r = m[3];
      ruby.append(m[1] || m[2], rt);
      to.append(ruby);
      at = m.index + m[0].length;
    }
    if (at < part.length) to.append(part.slice(at));
    if (whole) box.append(to);
  });
  el.replaceChildren(box);
}
