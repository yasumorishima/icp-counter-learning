/**
 * しかけ作り（マイクラ Switch版）の 中身。画面は craft.js、絵は craft-view.js、ことばは i18n-craft.js（cr_）。
 *
 * parts: 置く もの。s は 何番目の 手順で 置くか、at は [横, 奥, 高さ] の マス
 *        n = 名前（動きの 中で 光らせる）、side = 前の 面・右の 面に 付ける、dir = リピーターの 向き、only = その 手順だけ 見せる、
 *        until = その 手順で 取りのぞく、on = 前に 置いた ものの 上に のせる、flat = 地面の 中（水）
 * rest: 止まって いる ときの ようす（restAt の 手順から）。flip: 押すたびに 入れかわる ようす。film: 押すと 進む [長さ, ようす] の ならび（[0, 1] は 0 から 1 へ 動く）
 * steps: use = その 手順で 使う もの、keys = 光らせる ボタン、cmd = 打つ 命令、sky = 空の ようす、say = 画面に 出る ことば、who = 置く 人が 立つ 所
 *
 * 手順は ゲームの しくみに 合わせて ある（2026-12-29 に Minecraft Wiki で 確かめた）:
 *  - ランプは 地面に 置いても、粉が まっすぐ 向かって いれば 点く（下に 石は いらない）。粉は 15 マスまで
 *  - ボタンを 付けた 石は、となりの 発射装置・コマンドブロックを 動かす
 *  - 発射口を 上に 向けるには、置く 所より 1 つ 高い 所から 見下ろして 置く（同じ 高さからだと 横を 向く ことが ある）。だから 石を 先に 置いて 乗る
 *  - 石を 先に 置くと、ボタンを 置く ときに 設定の 画面も 開きにくい
 *  - ものの 名前は 統合版の 日本語（ja_JP.lang）の とおり。さがす ことばに 使うので 言いかえない
 *  - 日照センサーは さわると 反対に なり、暗く なると 力を 出す。となりの ランプに じかに 伝わる
 *  - 音符ブロック・ランプ・石は 力を 通す。リピーターから 受けた 力を、すぐ 後ろの リピーターへ わたせる（粉 だと 音符ブロックの 先へ は 行かない）
 *  - レッドストーントーチは、付いて いる 石に 力が 来ると 消える。すぐ 上と まわりへ 力を 出す（付いて いる 石へは 出さない）
 *  - ピストンの 板は、置いた 人の ほうを 向く。同じ 高さで はなれて 置くと 横、上から 見下ろして 置くと 上を 向く
 *  - ホッパーの 口は、置く ときに 見た 面を 向く。チェストや かまどは さわると 開いて しまうので、先に 石へ 向けて 置いてから 石を 入れかえる（しのび足が いらない）
 *  - パワードレールは、とまって いる トロッコを、すぐ 後ろの かたい ブロックと 反対へ 走らせる
 *  - サトウキビに 骨粉を 使うと 一気に 3 段に なるのは 統合版だけ。ピストンに 押された 段から 上が 落ちる
 *  つながりは tests/craft.test.mjs の 小さな 計算（この きまりだけで 書いた もの）が、動く ところまで 確かめる
 *  - ふつうの ピストンは、押した ものを 引きもどさない。何度も 動く しかけは 粘着ピストンに する
 *  - 命令の ~ は 足もとの 高さ。目じるしの 石の 上に 立って 打つので、~-2 が 地面の 高さ（家の 床）
 *  - 音符ブロックは さわるたびに 音が 上がる。となりに 置く ものを 先に 置き、音を 合わせるのは 最後
 *  - チェーンの コマンドブロックは はじめから「常時実行」。前の ブロックが 矢印の 先に 向いて いると、遅延の 分だけ 待って 実行し、次へ わたす。遅延 20 で 1 秒
 *    矢印は 置いた 人の ほうを 向くので、同じ ほうを 見た まま 下がりながら 置くと つながる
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
    id: "word", size: [4, 3], cheat: true, act: "night", more: "/weather rain",
    parts: [{ k: "tree", at: [1, 1, 0], s: 0 }],
    steps: [{ adult: true }, { keys: ["→"] }, { say: "cr_typed" }, { cmd: "cr_cmdSay", say: "cr_said" }, { cmd: "/time set night", sky: "night" }, { cmd: "/time set day", sky: "day" }],
  },
  {
    id: "block", size: [4, 3], tall: true, cheat: true, act: "rise", more: "time set night", items: [["stone", 1], ["cmd", 1], ["button", 1]],
    parts: [{ k: "cmd", at: [1, 1, 0], s: 4 }, { k: "stone", at: [2, 1, 0], s: 3 }, { k: "button", at: [2, 1, 1], s: 6 }],
    steps: [{ adult: true }, { keys: ["→"], cmd: "/give @s command_block" }, { use: "stone" }, { use: "cmd" }, { cmd: "summon fireworks_rocket ~ ~1 ~", mark: "cmd" }, { use: "button" }, { go: true }],
  },
  // ---- ここから 2026-12-29 に 足した しかけ（記録が 番号で のこるので、途中に はさまず 後ろに 足す）----
  {
    id: "night", size: [4, 3], act: "flip", sky: true, flip: { night: true, lit: ["l"] }, items: [["lamp", 1], ["sensor", 1]],
    parts: [{ k: "lamp", at: [1, 1, 0], s: 1, n: "l" }, { k: "sensor", at: [2, 1, 0], s: 2 }],
    steps: [{ use: "lamp" }, { use: "sensor" }, { mark: "sensor" }, { go: true }],
  },
  {
    id: "target", size: [6, 3], act: "film", items: [["note", 1], ["target", 1], ["ball", 1]],
    film: [[10, { ball: [4.6, 2.9] }], [16, { lit: ["t", "n"], ring: [523] }]],
    parts: [{ k: "note", at: [1, 1, 0], s: 1, n: "n" }, { k: "target", at: [2, 1, 0], s: 2, n: "t" }, { k: "ball", at: [4, 1, 0], s: 3, only: true }],
    steps: [{ use: "note" }, { use: "target" }, { use: "ball" }, { go: true }],
  },
  {
    id: "trap", size: [4, 3], act: "flip", flip: { lit: ["l", "c"] }, items: [["lamp", 1], ["trap", 1]],
    parts: [{ k: "lamp", at: [1, 1, 0], s: 1, n: "l" }, { k: "trap", at: [2, 1, 0], s: 2, n: "c" }],
    steps: [{ use: "lamp" }, { use: "trap" }, { go: true }],
  },
  {
    id: "jump", size: [4, 3], top: [3, 5.6], act: "film", rest: { who: 1, hop: 2 }, restAt: 5, items: [["stone", 1], ["sticky", 1], ["slime", 1], ["button", 1]],
    film: [[5, { who: 1, hop: 2, lit: ["b"] }], [8, { who: 1, hop: [3, 4.3], ext: 1, lit: ["b"] }], [9, { who: 1, hop: [4.3, 2] }]],
    parts: [{ k: "stone", at: [2, 1, 0], s: 1 }, { k: "sticky", at: [1, 1, 0], s: 2, dir: "up" }, { k: "slime", at: [1, 1, 1], s: 3 }, { k: "button", at: [1, 2, 0], s: 4, n: "b" }],
    steps: [{ use: "stone" }, { use: "sticky" }, { use: "slime" }, { use: "button" }, { go: true }],
  },
  {
    id: "train", size: [7, 3], act: "film", items: [["stone", 1], ["gold", 1], ["rail", 5], ["cart", 1], ["button", 1]],
    film: [[6, { lit: ["b", "g"] }], [26, { lit: ["b", "g"], go: [0, 4.6] }], [14, { go: 4.6 }]],
    parts: [{ k: "stone", at: [0, 1, 0], s: 1 }, { k: "gold", at: [1, 1, 0], s: 2, n: "g" }, ...[2, 3, 4, 5, 6].map(x => ({ k: "rail", at: [x, 1, 0], s: 3 })), { k: "cart", at: [1, 1, 0], s: 4, on: true }, { k: "button", at: [1, 2, 0], s: 5, n: "b" }],
    steps: [{ use: "stone" }, { use: "gold" }, { use: "rail" }, { use: "cart" }, { use: "button" }, { go: true }],
  },
  {
    id: "hide", size: [5, 3], act: "film", rest: { ext: 1, lit: ["v"] }, restAt: 5, items: [["stone", 3], ["sticky", 2], ["lever", 1]],
    film: [[5, { ext: 1 }], [6, { ext: [1, 0] }], [24, { ext: 0, pass: [2.4, -0.4] }], [6, { ext: [0, 1], lit: ["v"] }]],
    parts: [{ k: "stone", at: [0, 1, 0], s: 1 }, { k: "sticky", at: [1, 1, 0], s: 2, dir: "x" }, { k: "sticky", at: [1, 1, 1], s: 2, dir: "x" }, { k: "stone", at: [2, 1, 0], s: 3, moves: true }, { k: "stone", at: [2, 1, 1], s: 3, moves: true }, { k: "lever", at: [0, 1, 1], s: 4, n: "v" }],
    steps: [{ use: "stone" }, { use: "sticky" }, { use: "stone" }, { use: "lever", clear: true }, { go: true }],
  },
  {
    id: "chime", size: [4, 3], act: "film", items: [["note", 1], ["button", 1]],
    film: [[18, { lit: ["b", "n"], ring: [659] }]],
    parts: [{ k: "note", at: [1, 1, 0], s: 1, n: "n" }, { k: "button", at: [2, 1, 0], s: 2, n: "b" }],
    steps: [{ use: "note" }, { use: "button" }, { mark: "note" }, { go: true }],
  },
  {
    id: "song", size: [7, 3], act: "film", items: [["note", 3], ["rep", 3], ["button", 1]],
    film: [[7, { lit: ["b"] }], [7, { lit: ["b", "r1", "n1"], ring: [523] }], [7, { lit: ["r1", "r2", "n2"], ring: [587] }], [10, { lit: ["r2", "r3", "n3"], ring: [659] }]],
    parts: [2, 4, 6].map((x, i) => ({ k: "note", at: [x, 1, 0], s: 1, n: "n" + (i + 1) })).concat([1, 3, 5].map((x, i) => ({ k: "rep", at: [x, 1, 0], s: 2, dir: "x", n: "r" + (i + 1) })), { k: "button", at: [0, 1, 0], s: 4, n: "b" }),
    steps: [{ use: "note" }, { use: "rep" }, { mark: "rep" }, { use: "button" }, { mark: "note" }, { go: true }],
  },
  {
    id: "not", size: [5, 3], act: "flip", rest: { lit: ["t", "l"] }, flip: { lit: ["v"] }, items: [["stone", 1], ["torch", 1], ["lamp", 1], ["lever", 1]],
    parts: [{ k: "stone", at: [1, 1, 0], s: 1 }, { k: "torch", at: [2, 1, 0], s: 2, side: "x", n: "t" }, { k: "lamp", at: [3, 1, 0], s: 3, n: "l" }, { k: "lever", at: [1, 1, 1], s: 4, n: "v" }],
    steps: [{ use: "stone" }, { use: "torch" }, { use: "lamp" }, { use: "lever" }, { go: true }],
  },
  {
    id: "flow", size: [7, 3], act: "film", items: [["lamp", 3], ["rep", 3], ["lever", 1]],
    film: [[8, { lit: ["v"] }], [8, { lit: ["v", "r1", "l1"] }], [8, { lit: ["v", "r1", "l1", "r2", "l2"] }], [26, { lit: ["v", "r1", "l1", "r2", "l2", "r3", "l3"] }]],
    parts: [2, 4, 6].map((x, i) => ({ k: "lamp", at: [x, 1, 0], s: 1, n: "l" + (i + 1) })).concat([1, 3, 5].map((x, i) => ({ k: "rep", at: [x, 1, 0], s: 2, dir: "x", n: "r" + (i + 1) })), { k: "lever", at: [0, 1, 0], s: 4, n: "v" }),
    steps: [{ use: "lamp" }, { use: "rep" }, { mark: "rep" }, { use: "lever" }, { go: true }],
  },
  {
    id: "both", size: [5, 4], act: "film", rest: { lit: ["t1", "t2", "d"] }, items: [["stone", 3], ["torch", 3], ["dust", 1], ["lamp", 1], ["lever", 2]],
    film: [[16, { lit: ["v1", "t2", "d"] }], [30, { lit: ["v1", "v2", "t3", "l"] }]],
    parts: [...[1, 2, 3].map(x => ({ k: "stone", at: [x, 1, 0], s: 1 })), { k: "torch", at: [1, 1, 1], s: 2, n: "t1" }, { k: "torch", at: [3, 1, 1], s: 2, n: "t2" }, { k: "dust", at: [2, 1, 1], s: 3, n: "d" },
      { k: "torch", at: [2, 2, 0], s: 4, side: "y", n: "t3" }, { k: "lamp", at: [2, 3, 0], s: 5, n: "l" }, { k: "lever", at: [1, 2, 0], s: 6, side: "y", n: "v1" }, { k: "lever", at: [3, 2, 0], s: 6, side: "y", n: "v2" }],
    steps: [{ use: "stone" }, { use: "torch" }, { use: "dust" }, { use: "torch" }, { use: "lamp" }, { use: "lever" }, { go: true }],
  },
  {
    id: "loop", size: [5, 4], act: "film", items: [["stone", 1], ["torch", 1], ["lamp", 1], ["rep", 2], ["dust", 2], ["lever", 1]],
    rest: { lit: ["v"] }, restAt: 2,
    film: [0, 1, 2].flatMap(() => [[15, { lit: ["t", "l", "r1"] }], [15, { lit: ["r2", "d"] }]]),
    parts: [{ k: "stone", at: [1, 1, 0], s: 1 }, { k: "lever", at: [1, 1, 1], s: 2, n: "v" }, { k: "torch", at: [2, 1, 0], s: 3, side: "x", n: "t" }, { k: "lamp", at: [3, 1, 0], s: 4, n: "l" },
      { k: "rep", at: [2, 2, 0], s: 5, dir: "y", n: "r1" }, { k: "dust", at: [2, 3, 0], s: 6, n: "d" }, { k: "dust", at: [1, 3, 0], s: 6, n: "d" }, { k: "rep", at: [1, 2, 0], s: 7, dir: "-y", n: "r2" }],
    steps: [{ use: "stone" }, { use: "lever" }, { use: "torch" }, { use: "lamp" }, { use: "rep" }, { use: "dust" }, { use: "rep" }, { mark: "rep" }, { go: true }],
  },
  {
    id: "keep", size: [4, 3], act: "film", items: [["stone", 1], ["hopper", 1], ["chest", 1]],
    film: [[10, { drop: [2.4, 1] }], [8, {}], [20, { lit: ["c"] }]],
    parts: [{ k: "stone", at: [1, 1, 0], s: 1, until: 3 }, { k: "hopper", at: [2, 1, 0], s: 2, dir: "-x" }, { k: "chest", at: [1, 1, 0], s: 3, n: "c" }],
    steps: [{ use: "stone" }, { use: "hopper" }, { use: "chest" }, { mark: "hopper" }, { go: true }],
  },
  {
    id: "cook", size: [4, 3], act: "film", items: [["stone", 1], ["hopper", 1], ["oven", 1], ["coal", 1], ["meat", 1]],
    film: [[10, { drop: [3.4, 2] }], [30, { lit: ["f"] }]],
    parts: [{ k: "stone", at: [1, 1, 0], s: 1, until: 3 }, { k: "hopper", at: [1, 1, 1], s: 2, dir: "down" }, { k: "oven", at: [1, 1, 0], s: 3, n: "f" }, { k: "coal", at: [2, 1, 0], s: 4, only: true }, { k: "meat", at: [1, 1, 2], s: 5, only: true }],
    steps: [{ use: "stone" }, { use: "hopper" }, { use: "oven" }, { use: "coal" }, { use: "meat" }, { go: true }],
  },
  {
    id: "farm", size: [5, 3], act: "film", rest: { grow: 3 }, restAt: 7, items: [["stone", 1], ["piston", 1], ["button", 1], ["water", 1], ["cane", 1], ["bone", 1]],
    film: [[4, { grow: 3, lit: ["b"] }], [5, { grow: 1, ext: [0, 1], lit: ["b"], fall: [1, 0.4] }], [6, { grow: 1, ext: 1, lit: ["b"], fall: [0.4, 0] }], [20, { grow: 1, fall: 0 }]],
    parts: [{ k: "stone", at: [1, 1, 0], s: 1 }, { k: "piston", at: [1, 1, 1], s: 2, dir: "x", n: "p" }, { k: "button", at: [1, 2, 0], s: 3, side: "y", n: "b" }, { k: "water", at: [3, 1, 0], s: 4, flat: true }, { k: "cane", at: [2, 1, 0], s: 5 }, { k: "bone", at: [2, 2, 0], s: 6, only: true }],
    steps: [{ use: "stone" }, { use: "piston" }, { use: "button" }, { use: "water" }, { use: "cane" }, { use: "bone", now: { grow: 3 } }, { go: true }],
  },
  {
    id: "house", size: [5, 4], top: [3.1, 3.1], cheat: true, act: "flip", flip: { house: true }, items: [["stone", 1]], more: "/fill ~2 ~-2 ~2 ~8 ~3 ~8 glass hollow",
    parts: [{ k: "stone", at: [0, 3, 0], s: 2 }],
    steps: [{ adult: true }, { use: "stone" }, { cmd: "/fill ~2 ~-2 ~2 ~8 ~3 ~8 oak_planks hollow", now: { house: true } }, { now: { house: true, gate: true } }, { cmd: "/fill ~2 ~-1 ~2 ~8 ~3 ~8 air", now: { floor: true } }],
  },
  {
    id: "leap", size: [4, 3], top: [4.8, 4.8], cheat: true, act: "film", rest: { who: 1.5 }, more: "/effect @s speed 30 5",
    film: [[12, { who: 1.5, hop: [0, 3.2] }], [12, { who: 1.5, hop: [3.2, 0] }]],
    parts: [{ k: "tree", at: [0, 0, 0], s: 0 }],
    steps: [{ adult: true }, { cmd: "/effect @s jump_boost 30 5" }, { now: { who: 1.5, hop: 2.6 } }, { cmd: "/effect @s clear" }],
  },
  {
    id: "sheep", size: [4, 3], cheat: true, act: "film", rest: { hue: 0 }, restAt: 2, more: "/summon sheep Dinnerbone",
    film: [[64, { hue: [0, 7.99] }]],
    steps: [{ adult: true }, { cmd: "/summon sheep jeb_", now: { hue: 0 } }, { now: { hue: 3 } }],
  },
  {
    id: "bloom", size: [6, 3], cheat: true, act: "film", rest: { who: 5 }, restAt: 7, items: [["cmd", 1]],
    film: [[40, { who: [5, 0], bloom: true }], [16, { who: 0, bloom: true }]],
    parts: [{ k: "cmd", at: [0, 0, 0], s: 4 }],
    steps: [{ adult: true }, { cmd: "/gamerule commandblockoutput false" }, { cmd: "/give @s repeating_command_block" }, { use: "cmd" }, { cmd: "execute at @a run setblock ~ ~ ~ poppy keep", mark: "cmd" }, { mark: "cmd" }, { go: true }, { mark: "cmd", now: { who: 1, bloom: true } }],
  },
  {
    // 絵の 1 こまは 60ms。17 こま ＝ 1 秒（ティックの遅延 20）
    id: "year", size: [7, 3], top: [2.9, 4.6], cheat: true, dark: true, act: "film", up: [4, 1], more: "title @a title 5", items: [["cmd", 1], ["chain", 4], ["stone", 1], ["button", 1]],
    film: [[17, { lit: ["b", "c1"], say: "3" }], [17, { lit: ["c2"], say: "2" }], [17, { lit: ["c3"], say: "1" }], [26, { lit: ["c4", "c5"], say: "cr_yearSay", up: [0, 1] }], [22, { say: "cr_yearSay" }]],
    parts: [{ k: "cmd", at: [0, 1, 0], s: 4, n: "c1", dir: "x" }, ...[1, 2, 3, 4].map(x => ({ k: "chain", at: [x, 1, 0], s: 5, n: "c" + (x + 1), dir: "x", wait: x < 4 ? 20 : 0 })), { k: "stone", at: [0, 2, 0], s: 11 }, { k: "button", at: [0, 2, 1], s: 12, n: "b" }],
    steps: [{ adult: true }, { cmd: "/give @s command_block" }, { cmd: "/give @s chain_command_block 4" }, { use: "cmd", who: 3 }, { use: "chain", who: 6 },
      { cmd: "title @a title 3", mark: "c1" }, { cmd: "title @a title 2", mark: "c2" }, { cmd: "title @a title 1", mark: "c3" }, { cmd: "cr_yearCmd", mark: "c4" }, { cmd: "summon fireworks_rocket ~ ~2 ~", mark: "c5" },
      { use: "stone" }, { use: "button" }, { go: true }],
  },
];

/** 選ぶ ときの まとまり。「次の しかけへ」も この 順に すすむ */
export const GROUPS = [
  { id: "base", sets: ["prep", "door", "lamp", "fire"] },
  { id: "sense", sets: ["night", "target", "trap"] },
  { id: "move", sets: ["jump", "train", "hide"] },
  { id: "sound", sets: ["chime", "song"] },
  { id: "logic", sets: ["not", "flow", "both", "loop"] },
  { id: "auto", sets: ["keep", "cook", "farm"] },
  { id: "order", sets: ["word", "house", "leap", "sheep"] },
  { id: "cmd", sets: ["block", "year", "bloom"] },
].map(g => ({ id: g.id, sets: g.sets.map(id => SETS.findIndex(s => s.id === id)) }));
export const ORDER = GROUPS.flatMap(g => g.sets);

/** 持ち物の 画面で さがす ことばが ある もの（コマンドブロックは さがしても 出ないので 命令で もらう。石は かたい ブロックなら 何でも いい） */
export const FIND = ["door", "plate", "lamp", "dust", "lever", "shoot", "rocket", "button", "sensor", "note", "target", "ball", "trap", "piston", "slime", "gold", "rail", "cart", "sticky", "rep", "torch", "hopper", "chest", "oven", "coal", "meat", "water", "cane", "bone"];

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
