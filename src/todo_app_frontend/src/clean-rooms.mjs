/**
 * 掃除ロボットの 部屋。順番 → くり返し → センサー の 順に、新しい 考え方を 1 つずつ 出す。
 *
 * rooms = 部屋の 図（1 つの プログラムで 全部を きれいに する）。. = ごみ、^ > v < = ロボットの 始まりと 向き、
 *         T テーブル・S ソファ・B 箱・P 植木・C クッション（となりどうしの T と S は つながった 1 つの 家具に なる）
 * use   = 棚に 出す ブロック、par = 星 2 つに なる ブロックの 数、best = お手本（かならず きれいに なる ことを 検算で 見る）
 * lead  = 新しい ブロックが はじめて 出る 部屋。つぎに 押す 所を 光らせる
 */
const MOVE = ["fwd", "right", "left"];
const LOOP = [...MOVE, "repeat"];
const AUTO = [...MOVE, "repeat", "forever"];

export const ROOMS = [
  { id: "line", group: "order", lead: true, use: ["fwd"], par: 3, best: ["fwd", "fwd", "fwd"],
    rooms: [["P  T", ">...", "B  C"]] },
  { id: "corner", group: "order", use: MOVE, par: 5, best: ["fwd", "fwd", "right", "fwd", "fwd"],
    rooms: [[">..P", "TT. ", "TT.C"]] },
  { id: "around", group: "order", use: MOVE, par: 10,
    best: ["fwd", "left", "fwd", "fwd", "right", "fwd", "fwd", "right", "fwd", "fwd"],
    rooms: [["P...", "C.T.", ">.B."]] },
  { id: "hall", group: "loop", lead: true, use: LOOP, par: 2, best: [["repeat", 6, ["fwd"]]],
    rooms: [["P SS  C", ">......", "  B  P "]] },
  { id: "square", group: "loop", use: LOOP, par: 5, best: [["repeat", 4, ["fwd", "fwd", "fwd", "right"]]],
    rooms: [[">...", ".SS.", ".SS.", "...."]] },
  { id: "stairs", group: "loop", use: LOOP, par: 5, best: [["repeat", 4, ["fwd", "right", "fwd", "left"]]],
    rooms: [[">. P ", "B..  ", " C.. ", "TT ..", "TT B."]] },
  { id: "whole", group: "loop", use: LOOP, par: 11,
    best: [["repeat", 2, [["repeat", 4, ["fwd"]], "right", "fwd", "right", ["repeat", 4, ["fwd"]], "left", "fwd", "left"]]],
    rooms: [[">....", ".....", ".....", "....."]] },
  { id: "wall", group: "sensor", lead: true, use: [...AUTO, "if-wall"], par: 4,
    best: [["forever", [["if", "wall", ["right"], ["fwd"]]]]],
    rooms: [[">.....", ".TTTT.", ".TTTT.", "......"]] },
  { id: "any", group: "sensor", use: [...AUTO, "if-wall"], par: 4,
    best: [["forever", [["if", "wall", ["right"], ["fwd"]]]]],
    rooms: [[">...P", " SS.C", "....B"], [">....", "BSSP.", "...C.", ".TTT.", "....."]] },
  { id: "winding", group: "sensor", use: [...AUTO, "if-wall", "if-right", "if-left"], par: 6,
    best: [["forever", [["if", "wall", [["if", "right", ["right"], ["left"]]], ["fwd"]]]]],
    rooms: [[">..P...", "PB.C.B.", "TT...P.", "TTPBC .", "TT   P."]] },
  { id: "maze", group: "sensor", use: [...AUTO, "if-wall", "if-right", "if-left"], par: 7,
    best: [["forever", [["if", "right", ["right", "fwd"], [["if", "wall", ["left"], ["fwd"]]]]]]],
    rooms: [["C.P.B", ">....", "B.C.P", "P.B..", "..PB."]] },
  { id: "house", group: "sensor", use: [...AUTO, "if-wall", "if-right", "if-left"], par: 7,
    best: [["forever", [["if", "right", ["right", "fwd"], [["if", "wall", ["left"], ["fwd"]]]]]]],
    rooms: [[">..C.", "P.B..", "B.P.C", "C...B"], ["B.P.C", "C.B.P", "^...B", "P.C..", "B.PB."], [".SS.P", "...>B", ".C.P.", "P....", "B.CP."]] },
];
