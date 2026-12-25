/**
 * 学習の 記録の 検算: 「何日 続いたか」と チャレンジの 期間を、日を またいで 見る。
 *
 *   node tests/records.test.mjs
 */
import { readFileSync } from "node:fs";

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};

// records.js は webpack 向けに 拡張子なしで 顔の 部品を 読む。計算には 使わないので 置きかえる
const source = readFileSync(new URL("../src/todo_app_frontend/src/records.js", import.meta.url), "utf8")
  .replace(/import \{ migrateFace \} from "\.\/faces";/, "const migrateFace = face => face;");
const records = await import("data:text/javascript," + encodeURIComponent(source));

const results = [];
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  — ${JSON.stringify(got)}（正しくは ${JSON.stringify(want)}）`}`);
};

const july = d => `2026-07-${String(d).padStart(2, "0")}`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => july(a + i));
const at = (d, h) => new Date(2026, 6, d, h);
const load = (days, challenge) =>
  records.importAll(JSON.stringify({ current: "a", profiles: [{ id: "a", name: "A", days, stars: 0, units: {}, challenge }] }));

// --- 何日 続いたか
load(range(1, 29));
check("きょう やった", records.streak(at(29, 20)), 29);
check("次の 日の 朝は きのうまでを 数える", records.streak(at(30, 8)), 29);
check("1 日 あいたら 0", records.streak(at(31, 8)), 0);
load([...range(1, 5), ...range(8, 9)]);
check("とぎれた 前は 数えない", records.streak(at(9, 20)), 2);
load([]);
check("まだ 1 日も やって いない", records.streak(at(1, 8)), 0);

// --- チャレンジ（7/1〜7/30）
const plan = { name: "x", from: july(1), to: july(30) };
const state = now => {
  const { total, done, passed, left, finished, complete } = records.challenge(now);
  return { total, done, passed, left, finished, complete };
};
load(range(1, 29), plan);
check("さいごの 日の 朝は まだ おわって いない", state(at(30, 8)),
  { total: 30, done: 29, passed: 30, left: 0, finished: false, complete: false });
check("さいごの 日の 夜も まだ", records.challenge(at(30, 23)).finished, false);
check("次の 日に おわる", records.challenge(at(31, 0)).finished, true);
check("はじめの 日は 1 日め", records.challenge(at(1, 21)).passed, 1);
load(range(1, 30), plan);
check("ぜんぶ やったら 達成", records.challenge(at(30, 20)).complete, true);

const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
