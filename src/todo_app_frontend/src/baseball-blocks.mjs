/**
 * ブロック野球の ブロックの 一覧と、上から 順に 見て 1 つ 選ぶ しくみ（画面なしで 動く）。
 * lv = 何チームに 勝つと 使えるか。ことばは i18n-baseball.js
 */

export const PROGRAMS = {
  bat: {
    rows: [3, 4, 5, 6, 6],
    conds: [
      { id: "mid", lv: 0 },
      { id: "in", lv: 0 },
      { id: "out", lv: 0 },
      { id: "ball", lv: 0 },
      { id: "s2", lv: 0 },
      { id: "high", lv: 1 },
      { id: "low", lv: 1 },
      { id: "straight", lv: 1 },
      { id: "curve", lv: 1 },
      { id: "runner", lv: 2 },
      { id: "first", lv: 2 },
      { id: "b3", lv: 2 },
      { id: "fork", lv: 3 }
    ],
    acts: [
      { id: "power", lv: 0 },
      { id: "meet", lv: 0 },
      { id: "pull", lv: 0 },
      { id: "push", lv: 0 },
      { id: "take", lv: 0 },
      { id: "wait", lv: 1 },
      { id: "bunt", lv: 2 }
    ]
  },
  run: {
    rows: [2, 3, 3, 4, 4],
    conds: [
      { id: "deep", lv: 0 },
      { id: "out2", lv: 0 },
      { id: "on1", lv: 1 },
      { id: "fast", lv: 1 },
      { id: "on2", lv: 2 }
    ],
    acts: [
      { id: "norm", lv: 0 },
      { id: "go", lv: 0 },
      { id: "stop", lv: 0 },
      { id: "steal", lv: 1 }
    ]
  },
  pitch: {
    rows: [3, 4, 5, 6, 6],
    conds: [
      { id: "s2", lv: 0 },
      { id: "first", lv: 0 },
      { id: "b3", lv: 0 },
      { id: "runner", lv: 1 },
      { id: "aS", lv: 1 },
      { id: "aC", lv: 1 },
      { id: "slug", lv: 2 }
    ],
    acts: [
      { id: "straight", lv: 0 },
      { id: "curve", lv: 1 },
      { id: "fork", lv: 3 }
    ],
    places: [
      { id: "mid", lv: 0 },
      { id: "out", lv: 0 },
      { id: "in", lv: 0 },
      { id: "low", lv: 0 },
      { id: "high", lv: 0 },
      { id: "ball", lv: 0 }
    ]
  },
  field: {
    rows: [2, 3, 3, 4, 4],
    conds: [
      { id: "on1", lv: 0 },
      { id: "on3", lv: 0 },
      { id: "out2", lv: 0 },
      { id: "slug", lv: 1 },
      { id: "fastb", lv: 2 }
    ],
    acts: [
      { id: "to1", lv: 0 },
      { id: "to2", lv: 0 },
      { id: "home", lv: 0 },
      { id: "fback", lv: 1 },
      { id: "fin", lv: 2 }
    ]
  }
};
export const START = () => ({
  bat: [{ if: ["ball"], do: "take" }, { if: ["mid"], do: "power" }, { do: "meet" }],
  run: [{ if: ["deep"], do: "go" }, { do: "norm" }],
  pitch: [{ if: ["s2"], do: "straight", to: "out" }, { do: "straight", to: "low" }],
  field: [{ if: ["on1"], do: "to2" }, { do: "to1" }]
});
export function decide(rows, facts, can = () => true) {
  const trace = [];
  for (let i = 0; i < rows.length; i++) {
    if (!can(rows[i])) {
      trace.push("skip");
      continue;
    }
    const yes = !rows[i].if || rows[i].if.every((id) => facts.has(id));
    trace.push(yes ? "yes" : "no");
    if (yes) return { row: i, act: rows[i], trace };
  }
  return { row: -1, act: null, trace };
}
/** 同時には 起きない 条件の 組。「と」で つないでも 1 度も 当たらないので、えらべなく する */
const APART = [["mid", "in", "out", "ball", "high", "low"], ["straight", "curve", "fork"], ["first", "s2"], ["first", "b3"], ["aS", "aC"]];
/** 「前が ○○」は 前の 打者への 球も 数えるので、「初球」と 両方 ありえる。
 * 走塁の「1塁にいる」「2塁にいる」は その 走者の いる 所。守備の「ランナー1塁」「ランナー3塁」は 両方 ありえる */
export const together = (prog, a, b) => a !== b && !APART.some(x => x.includes(a) && x.includes(b)) && !(prog === "run" && a.startsWith("on") && b.startsWith("on"));

/** ブロックの ことばの キー（i18n-baseball.js）。list = conds / acts / places */
export const wordKey = (prog, list, id) => "bb_" + { conds: "c", acts: "a", places: "p" }[list] + "_" + (list === "places" ? "" : prog + "_") + id;
