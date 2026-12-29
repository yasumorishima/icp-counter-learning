/**
 * しかけ作り（マイクラ Switch版）の 中身。画面は craft.js、絵は craft-view.js、ことばは i18n-craft.js（cr_）。
 *
 * parts: 置く もの。s は 何番目の 手順で 置くか、at は [横, 奥, 高さ] の マス
 * steps: use = その 手順で 使う もの、keys = 光らせる ボタン、cmd = 打つ 命令、sky = 空の ようす、say = 画面に 出る ことば
 *
 * 手順は ゲームの しくみに 合わせて ある（2026-12-29 に Minecraft Wiki で 確かめた）:
 *  - ランプは 地面に 置いても、粉が まっすぐ 向かって いれば 点く（下に 石は いらない）。粉は 15 マスまで
 *  - ボタンを 付けた 石は、となりの 発射装置・コマンドブロックを 動かす
 *  - 発射口を 上に 向けるには、置く 所より 1 つ 高い 所から 見下ろして 置く（同じ 高さからだと 横を 向く ことが ある）。だから 石を 先に 置いて 乗る
 *  - 石を 先に 置くと、ボタンを 置く ときに 設定の 画面も 開きにくい
 *  - ものの 名前は 統合版の 日本語（ja_JP.lang）の とおり。さがす ことばに 使うので 言いかえない
 *  - コマンドで 出した 花火は 上がるだけで、模様が 出るとは 言えない。色の 模様は 発射装置に 色つきの 花火を 入れて 出す
 */
export const SETS = [
  { id: "prep", size: [3, 3], steps: [{ sky: "day" }, { keys: ["X"] }, { keys: ["ZL", "ZR"] }, { keys: ["L", "R", "B"] }] },
  {
    id: "door", size: [5, 3], act: "walk", items: [["door", 1], ["plate", 2]],
    parts: [{ k: "door", at: [2, 1, 0], s: 1 }, { k: "plate", at: [3, 1, 0], s: 2 }, { k: "plate", at: [1, 1, 0], s: 3 }],
    steps: [{ use: "door" }, { use: "plate" }, { use: "plate" }, { go: true }],
  },
  {
    id: "lamp", size: [5, 3], act: "lever", items: [["lamp", 1], ["dust", 3], ["lever", 1]],
    parts: [{ k: "lamp", at: [0, 1, 0], s: 1 }, { k: "dust", at: [1, 1, 0], s: 2 }, { k: "dust", at: [2, 1, 0], s: 2 }, { k: "dust", at: [3, 1, 0], s: 2 }, { k: "lever", at: [4, 1, 0], s: 3 }],
    steps: [{ use: "lamp" }, { use: "dust" }, { use: "lever" }, { go: true }],
  },
  {
    id: "fire", size: [4, 3], tall: true, act: "burst", items: [["stone", 1], ["shoot", 1], ["rocket", 1], ["button", 1]],
    parts: [{ k: "shoot", at: [1, 1, 0], s: 2 }, { k: "rocket", at: [1, 1, 1], s: 3, only: true }, { k: "stone", at: [2, 1, 0], s: 1 }, { k: "button", at: [2, 1, 1], s: 4 }],
    steps: [{ use: "stone" }, { use: "shoot" }, { use: "rocket" }, { use: "button" }, { go: true }],
  },
  {
    id: "word", size: [4, 3], cheat: true, act: "night",
    parts: [{ k: "tree", at: [1, 1, 0], s: 0 }],
    steps: [{ adult: true }, { keys: ["→"] }, { say: "cr_typed" }, { cmd: "cr_cmdSay", say: "cr_said" }, { cmd: "/time set night", sky: "night" }, { cmd: "/time set day", sky: "day" }],
  },
  {
    id: "block", size: [4, 3], tall: true, cheat: true, act: "rise", items: [["stone", 1], ["cmd", 1], ["button", 1]],
    parts: [{ k: "cmd", at: [1, 1, 0], s: 4 }, { k: "stone", at: [2, 1, 0], s: 3 }, { k: "button", at: [2, 1, 1], s: 6 }],
    steps: [{ adult: true }, { keys: ["→"], cmd: "/give @s command_block" }, { use: "stone" }, { use: "cmd" }, { cmd: "summon fireworks_rocket ~ ~1 ~", mark: "cmd" }, { use: "button" }, { go: true }],
  },
];

/** 持ち物の 画面で さがす ことばが ある もの（コマンドブロックは さがしても 出ないので 命令で もらう。石は かたい ブロックなら 何でも いい） */
export const FIND = ["door", "plate", "lamp", "dust", "lever", "shoot", "rocket", "button"];

/** はじめの「見る」の 画面が あるか（準備には ない） */
export const hasDemo = set => !!set.act;

/** 記録を 読む。こわれて いたら はじめから */
export function readSave(text) {
  let raw = null;
  try { raw = JSON.parse(text); } catch (error) { /* こわれた 記録 */ }
  const at = Number.isInteger(raw?.at) && SETS[raw.at] ? raw.at : 0;
  const steps = SETS.map((set, i) => {
    const n = raw?.steps?.[i];
    return Number.isInteger(n) && n >= 0 && n <= set.steps.length + 1 ? n : 0;
  });
  return { at, steps, done: SETS.map((_, i) => raw?.done?.[i] === true) };
}
