/**
 * ロボの 冒険で 使う ブロックの 一覧。上から 順に 見て、はじめに 合った 行を 使う（decide は 野球と 同じ もの）
 */
export const PROGRAMS = {
  run: {
    rows: [4, 5, 6, 7, 8],
    conds: [
      { id: "pit", lv: 0 },
      { id: "mob", lv: 0 },
      { id: "box", lv: 0 },
      { id: "low", lv: 1 },
      { id: "wide", lv: 2 },
      { id: "fly", lv: 2 },
      { id: "zap", lv: 3 },
      { id: "tall", lv: 3 }
    ],
    acts: [
      { id: "run", lv: 0 },
      { id: "jump", lv: 0 },
      { id: "beam", lv: 0 },
      { id: "slide", lv: 1 },
      { id: "big", lv: 2 },
      { id: "stop", lv: 3 }
    ]
  },
  fight: {
    rows: [3, 4, 5, 6, 7],
    conds: [
      { id: "guard", lv: 0 },
      { id: "rush", lv: 0 },
      { id: "open", lv: 0 },
      { id: "shot", lv: 1 },
      { id: "air", lv: 2 },
      { id: "charge", lv: 3 },
      { id: "smash", lv: 3 },
      { id: "full", lv: 4 }
    ],
    acts: [
      { id: "beam", lv: 0 },
      { id: "punch", lv: 0 },
      { id: "kick", lv: 0 },
      { id: "barrier", lv: 1 },
      { id: "load", lv: 4 }
    ]
  },
  /** 敵の 手順。読むだけ */
  foe: {
    conds: [
      { id: "n2" },
      { id: "n3" },
      { id: "n4" },
      { id: "half" },
      { id: "wasBeam" },
      { id: "wasPunch" },
      { id: "wasKick" },
      { id: "wasBarrier" }
    ],
    acts: [
      { id: "open" },
      { id: "guard" },
      { id: "rush" },
      { id: "shot" },
      { id: "air" },
      { id: "charge" },
      { id: "gair" }
    ]
  }
};
export const AND_LV = 4;
export const START = () => ({
  run: [{ if: ["pit"], do: "jump" }, { if: ["mob"], do: "beam" }, { do: "run" }],
  fight: [{ if: ["guard"], do: "punch" }, { do: "beam" }]
});
/** ブロックの ことばの キー（i18n-robo.js）。list = conds / acts */
export const wordKey = (prog, list, id) => "rb_" + list[0] + "_" + prog + "_" + id;
export const NOT_LAST = ["stop", "load"];
