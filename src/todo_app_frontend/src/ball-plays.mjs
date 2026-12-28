/**
 * 野球ロボットの 場面。守備 6・バッティング 6。順番 → くり返し → センサー の 順に むずかしく なる。
 * sets = 1 つの プログラムで できるように する 打球・投球（中身は ball-engine）
 * use = 棚の ブロック、par = 星 2 つに なる ブロックの 数、best = お手本、lead = 押す 所を 光らせる 場面、start = はじめから 入れて おく 形（前の 場面で 作った もの）
 */
const RUN = ["right", "left", "up", "down", "catch", "to1"];
const BAT = ["wait", "higher", "lower", "swing"];
const side = last => ["forever", [["if", "right", ["right"], [["if", "left", ["left"], last]]]]];

export const PLAYS = [
  { id: "front", group: "field", lead: true, use: ["down", "catch", "to1"], par: 4, best: ["down", "down", "catch", "to1"],
    sets: [{ at: [3, 2], ball: [3, 4], to: "1", time: 6 }] },
  { id: "side", group: "field", use: RUN, par: 5, best: ["right", "right", "down", "catch", "to1"],
    sets: [{ at: [2, 2], ball: [4, 3], to: "1", time: 7 }] },
  { id: "far", group: "field", use: [...RUN, "repeat"], par: 4, best: [["repeat", 5, ["left"]], "catch", "to1"],
    sets: [{ at: [6, 2], ball: [1, 2], to: "1", time: 9 }] },
  { id: "which", group: "field", lead: true, use: ["right", "left", "catch", "to1", "repeat", "forever", "if-right", "if-left"], par: 7,
    best: [side(["catch", "to1"])],
    sets: [{ at: [3, 2], ball: [5, 2], to: "1", time: 6 }, { at: [3, 2], ball: [0, 2], to: "1", time: 7 }, { at: [3, 2], ball: [4, 2], to: "1", time: 5 }] },
  { id: "home", group: "field", use: ["right", "left", "catch", "to1", "toH", "repeat", "forever", "if-right", "if-left", "if-home"], par: 9, start: [side(["catch"])],
    best: [side(["catch", ["if", "home", ["toH"], ["to1"]]])],
    sets: [{ at: [3, 2], ball: [6, 2], to: "1", time: 7 }, { at: [3, 2], ball: [1, 2], to: "H", time: 6 }, { at: [3, 2], ball: [5, 2], to: "H", time: 6 }] },
  { id: "every", group: "field", use: [...RUN, "repeat", "forever", "if-right", "if-left", "if-up", "if-down"], par: 11, start: [side([])],
    best: [["forever", [["if", "right", ["right"], [["if", "left", ["left"], [["if", "up", ["up"], [["if", "down", ["down"], ["catch", "to1"]]]]]]]]]]],
    sets: [{ at: [3, 2], ball: [5, 0], to: "1", time: 9 }, { at: [3, 2], ball: [1, 4], to: "1", time: 9 }, { at: [3, 2], ball: [4, 4], to: "1", time: 8 }] },

  { id: "timing", group: "bat", lead: true, use: ["wait", "swing"], par: 4, best: ["wait", "wait", "wait", "swing"], sets: [{ pitch: "2222" }] },
  { id: "high", group: "bat", use: BAT, par: 5, best: ["higher", "wait", "wait", "wait", "swing"], sets: [{ pitch: "11111" }] },
  { id: "slow", group: "bat", use: [...BAT, "repeat"], par: 3, best: [["repeat", 7, ["wait"]], "swing"], sets: [{ pitch: "22222222" }] },
  { id: "speed", group: "bat", lead: true, use: [...BAT, "repeat", "forever", "if-near"], par: 4,
    best: [["forever", [["if", "near", ["swing"], ["wait"]]]]], sets: [{ pitch: "2222" }, { pitch: "22222222" }, { pitch: "222222" }] },
  { id: "aim", group: "bat", use: [...BAT, "repeat", "forever", "if-near", "if-high", "if-low"], par: 8, start: [["forever", [["if", "near", ["swing"], []]]]],
    best: [["forever", [["if", "near", ["swing"], [["if", "high", ["higher"], [["if", "low", ["lower"], ["wait"]]]]]]]]],
    sets: [{ pitch: "11111" }, { pitch: "3333333" }, { pitch: "2222233" }] },
  { id: "eye", group: "bat", use: [...BAT, "repeat", "forever", "if-near", "if-high", "if-low", "if-out"], par: 10,
    start: [["forever", [["if", "near", [], [["if", "high", ["higher"], [["if", "low", ["lower"], ["wait"]]]]]]]]],
    best: [["forever", [["if", "near", [["if", "out", ["wait"], ["swing"]]], [["if", "high", ["higher"], [["if", "low", ["lower"], ["wait"]]]]]]]]],
    sets: [{ pitch: "1112222" }, { pitch: "111000" }, { pitch: "33333" }, { pitch: "2223344" }] },
];
