/**
 * 出荷する ファイルに WBC など 野球の ものが 戻って いないかを 見る。
 *
 * 🔴 なぜ 要るか（2026-11-28）
 * 持ち主の 方針で、野球の ものは このサイトに 置かない（野球は GitHub Pages の 別サイト）。
 * 一度 消したのに `#/wbc` の 転送が 残って いた ことが ある。
 * e2e は トップ画面の リンクしか 数えない ので、**ソースを 直接 見る** この 検査を 別に 置く。
 * 文章の 決まり（CLAUDE.md）は 読み落とされる ことが ある。検査なら 戻した 時点で 落ちる。
 *
 * ⚠️ この 検査を 通す ために 語を 減らしたり ファイルを 外したり しない。
 * 野球の ものを 置く ことに なったら、先に 持ち主に 聞く。
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/todo_app_frontend/src", "src/todo_app_frontend/assets", "src/todo_app_backend"];
const LOOK = [".js", ".mjs", ".ts", ".html", ".css", ".json", ".webmanifest", ".mo", ".svg"];

/** 野球の サイトや 話題を 指す 語（大文字・小文字は 区別しない） */
const WORDS = [
  /\bwbc\b/i,
  /wbc-scouting/i,
  /yasumorishima\.github\.io/i,
  /baseball/i,
  /\b(npb|mlb)\b/i,
  /野球|やきゅう|ホームラン|打率/,
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (LOOK.some(e => name.endsWith(e))) out.push(p);
  }
  return out;
}

/** 見張りが 本当に 見つけられるかを 先に 確かめる（語の 書きまちがいで 素通りに ならないように） */
const MUST_CATCH = [
  'if (hash === "#/wbc")',
  "https://yasumorishima.github.io/wbc-scouting/",
  "WBC スカウティング",
  "やきゅう",
];
for (const s of MUST_CATCH) {
  if (!WORDS.some(w => w.test(s))) {
    console.error(`FAIL  見張りが「${s}」を 見つけられない`);
    process.exit(1);
  }
}

const bad = [];
let looked = 0;
for (const root of ROOTS) {
  for (const file of walk(root)) {
    looked += 1;
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (WORDS.some(w => w.test(line))) bad.push(`${file}:${i + 1}  ${line.trim().slice(0, 80)}`);
    });
  }
}

console.log(`${looked} 本の ファイルを 見た`);
if (looked < 20) {
  console.error(`FAIL  見た ファイルが ${looked} 本しか ない＝掃けて いない`);
  process.exit(1);
}
if (bad.length) {
  console.error("FAIL  野球の ものが のこって いる（このサイトには 置かない）:");
  bad.slice(0, 12).forEach(b => console.error("  " + b));
  process.exit(1);
}
console.log("PASS  WBC など 野球の ものは 無い");
